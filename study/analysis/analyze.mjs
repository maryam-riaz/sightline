import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { renderCharts } from './charts.mjs';

const FORMAT = 'sightline-study-v1';
const CONDITIONS = ['short', 'detailed'];
const TASKS = ['find-object', 'read-label'];
const PARTICIPANT_ID = /^P\d{2}$/;
const EXPORT_NAME = /^P\d{2}(?: \(\d+\))?\.json$/;
const EVENT_TYPES = [
  'session.start',
  'session.end',
  'condition.start',
  'task.start',
  'task.end',
  'capture',
  'response.spoken',
  'error',
  'repeat',
  'gesture',
];

function requireValid(valid, message) {
  if (!valid) throw new Error(message);
}

function indexBy(records, keyOf, label) {
  const index = new Map();
  for (const record of records) {
    const key = keyOf(record);
    requireValid(!index.has(key), `Duplicate ${label} (${key}). Keep one record for each.`);
    index.set(key, record);
  }
  return index;
}

function isDuration(value) {
  return Number.isFinite(value) && value >= 0;
}

function isPilot(participantId) {
  return Number(participantId.slice(1)) >= 90;
}

function validateSession(session, filename) {
  requireValid(
    session?.format === FORMAT &&
      typeof session.participantId === 'string' &&
      PARTICIPANT_ID.test(session.participantId) &&
      typeof session.ended === 'boolean' &&
      Array.isArray(session.events),
    `${filename}: expected a ${FORMAT} session.`,
  );
  requireValid(
    filename.startsWith(session.participantId),
    `${filename}: file name and participant ID disagree.`,
  );
  return session;
}

function validateSus(row) {
  requireValid(
    typeof row?.participantId === 'string' &&
      PARTICIPANT_ID.test(row.participantId) &&
      CONDITIONS.includes(row.condition) &&
      Array.isArray(row.answers) &&
      row.answers.length === 10 &&
      row.answers.every(
        (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 5),
      ),
    'Each SUS row needs a participantId, a short or detailed condition, and ten answers (1–5 or null).',
  );
}

function scoreSus(answers) {
  if (!answers || answers.includes(null)) return null;
  const total = answers.reduce(
    (sum, answer, index) => sum + (index % 2 === 0 ? answer - 1 : 5 - answer),
    0,
  );
  return total * 2.5;
}

function readAttempts(session, issues) {
  const { participantId, events } = session;
  const attempts = [];
  const captures = new Map();
  let active;

  if (!session.ended || !events.some((event) => event?.event === 'session.end')) {
    issues.push(`${participantId}: session was not closed with End & export.`);
  }

  for (const [index, entry] of events.entries()) {
    const label = `${participantId}, event ${index + 1}`;
    requireValid(
      entry?.participantId === participantId &&
        CONDITIONS.includes(entry.condition) &&
        EVENT_TYPES.includes(entry.event) &&
        isDuration(entry.t) &&
        (entry.taskId === undefined || TASKS.includes(entry.taskId)),
      `${label}: invalid ${FORMAT} event.`,
    );
    const { event, condition, taskId, data } = entry;

    if (event === 'task.start') {
      requireValid(TASKS.includes(taskId), `${label}: task.start is missing its task ID.`);
      active = {
        participantId,
        condition,
        taskId,
        status: 'incomplete',
        durationMs: null,
        gestureErrors: 0,
        appErrors: 0,
        repeats: 0,
        answerReadyMs: [],
      };
      attempts.push(active);
      continue;
    }
    if (event === 'condition.start' || event === 'session.end') {
      active = undefined;
      continue;
    }

    const task = active?.condition === condition && active?.taskId === taskId ? active : undefined;
    if (event === 'task.end') {
      if (!task) {
        issues.push(`${label}: task.end has no matching active task.start.`);
        continue;
      }
      if ([true, false, null].includes(data?.success) && isDuration(data?.ms)) {
        task.status = data.success === null ? 'abandoned' : data.success ? 'success' : 'failure';
        task.durationMs = data.ms;
      } else {
        issues.push(`${label}: task.end is missing a valid result or duration.`);
      }
      active = undefined;
      continue;
    }

    const requestId = data?.requestId;
    if (event === 'capture' && task && typeof requestId === 'string' && requestId.length > 0) {
      requireValid(!captures.has(requestId), `${label}: duplicate capture request ID.`);
      captures.set(requestId, { task, finished: false });
    } else if (event === 'response.spoken' || event === 'error') {
      const capture = captures.get(requestId);
      if (capture && capture.task === task && !capture.finished) {
        capture.finished = true;
        if (event === 'error') task.appErrors += 1;
        else if (isDuration(data?.ms)) task.answerReadyMs.push(data.ms);
        else issues.push(`${label}: invalid time to answer ready.`);
      } else if (task || capture) {
        issues.push(`${label}: ${event} has no matching unfinished capture in this task.`);
      }
    } else if (task && event === 'repeat' && data?.screen === 'main') {
      task.repeats += 1;
    } else if (
      task &&
      event === 'gesture' &&
      data?.screen !== 'tutorial' &&
      (data?.kind === 'unrecognised' || data?.action === null)
    ) {
      task.gestureErrors += 1;
    }
  }
  return attempts;
}

function makeTaskResults(participantId, attempts, issues) {
  return CONDITIONS.flatMap((condition) =>
    TASKS.map((taskId) => {
      const matching = attempts.filter(
        (row) => row.condition === condition && row.taskId === taskId,
      );
      const completed = matching.filter(
        ({ status }) => status === 'success' || status === 'failure',
      );
      const scored = completed.length === 1 ? completed[0] : undefined;
      const label = `${participantId} / ${condition} / ${taskId}`;
      if (matching.length === 0) issues.push(`${label}: missing task.`);
      if (matching.some(({ status }) => status === 'incomplete'))
        issues.push(`${label}: incomplete attempt.`);
      if (matching.some(({ status }) => status === 'abandoned'))
        issues.push(`${label}: abandoned attempt.`);
      if (completed.length > 1)
        issues.push(`${label}: multiple completed attempts; excluded from outcome summaries.`);
      return {
        participantId,
        condition,
        taskId,
        status:
          completed.length > 1
            ? 'ambiguous'
            : (scored?.status ?? matching.at(-1)?.status ?? 'missing'),
        durationMs: scored?.durationMs ?? null,
        attempts: matching,
      };
    }),
  );
}

function mean(values) {
  return values.length === 0
    ? null
    : values.reduce((total, value) => total + value, 0) / values.length;
}

function summarize(tasks) {
  const successful = tasks.filter(({ status }) => status === 'success');
  const scoredCount = successful.length + tasks.filter(({ status }) => status === 'failure').length;
  const attempts = tasks.flatMap((row) => row.attempts);
  const answerTimes = attempts.flatMap((row) => row.answerReadyMs);
  return {
    expectedTasks: tasks.length,
    scoredTasks: scoredCount,
    successfulTasks: successful.length,
    successRate: scoredCount === 0 ? null : successful.length / scoredCount,
    meanSuccessfulTaskMs: mean(successful.map((row) => row.durationMs)),
    gestureErrors: attempts.reduce((count, row) => count + row.gestureErrors, 0),
    appErrors: attempts.reduce((count, row) => count + row.appErrors, 0),
    repeats: attempts.reduce((count, row) => count + row.repeats, 0),
    answersReady: answerTimes.length,
    meanAnswerReadyMs: mean(answerTimes),
  };
}

function analyze(sessions, susRows, pilot) {
  for (const row of susRows) validateSus(row);
  const included = (row) => isPilot(row.participantId) === pilot;
  const cohort = indexBy(sessions.filter(included), (session) => session.participantId, 'session');
  const scores = indexBy(
    susRows.filter(included),
    (row) => `${row.participantId}/${row.condition}`,
    'SUS row',
  );
  const participants = [...cohort.keys()].sort();
  const expected = pilot ? ['P91', 'P92'] : ['P01', 'P02', 'P03', 'P04', 'P05', 'P06'];
  const issues = expected
    .filter((id) => !cohort.has(id))
    .map((id) => `${id}: missing session export.`);
  const tasks = [];
  const sus = [];

  for (const participantId of participants) {
    tasks.push(
      ...makeTaskResults(participantId, readAttempts(cohort.get(participantId), issues), issues),
    );
    for (const condition of CONDITIONS) {
      const row = scores.get(`${participantId}/${condition}`);
      const score = scoreSus(row?.answers);
      if (score === null)
        issues.push(`${participantId} / ${condition}: ${row ? 'incomplete' : 'missing'} SUS.`);
      sus.push({ participantId, condition, score });
    }
  }
  for (const { participantId, condition } of scores.values()) {
    if (!cohort.has(participantId))
      issues.push(`${participantId} / ${condition}: SUS has no session export.`);
  }

  const reports = CONDITIONS.map((condition) => {
    const rows = tasks.filter((row) => row.condition === condition);
    const susScores = sus
      .filter((row) => row.condition === condition && row.score !== null)
      .map((row) => row.score);
    return {
      condition,
      ...summarize(rows),
      byTask: TASKS.map((taskId) => ({
        taskId,
        ...summarize(rows.filter((row) => row.taskId === taskId)),
      })),
      susCount: susScores.length,
      meanSus: mean(susScores),
    };
  });

  return {
    cohort: pilot ? 'pilot' : 'study',
    participants,
    conditions: reports,
    tasks,
    sus,
    issues,
  };
}

async function readJson(path, optional = false) {
  try {
    return JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
  } catch (error) {
    if (optional && error.code === 'ENOENT') return [];
    throw new Error(`${path}: ${error.message}`, { cause: error });
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { pilot: { type: 'boolean' }, help: { type: 'boolean' } },
    allowPositionals: true,
  });
  if (values.help) {
    console.log(
      'Usage: node study/analysis/analyze.mjs [data-dir] [sus-json] [output-dir] [--pilot]',
    );
    return;
  }
  requireValid(positionals.length <= 3, 'Expected at most three paths. Use --help for usage.');
  const [
    dataDir = 'study/data',
    susPath = join(dataDir, 'sus.json'),
    outputDir = join(dataDir, values.pilot ? 'pilot-analysis' : 'analysis'),
  ] = positionals;
  const filenames = (await readdir(dataDir)).filter((name) => EXPORT_NAME.test(name)).sort();
  const sessions = await Promise.all(
    filenames.map(async (name) => validateSession(await readJson(join(dataDir, name)), name)),
  );
  const susRows = await readJson(susPath, positionals.length < 2);
  requireValid(
    Array.isArray(susRows),
    'The SUS JSON file must contain an array of paper-sheet rows.',
  );
  const report = analyze(sessions, susRows, Boolean(values.pilot));
  requireValid(
    report.participants.length > 0,
    `No ${report.cohort} participant exports found in ${dataDir}.`,
  );

  await mkdir(outputDir, { recursive: true });
  const files = { 'summary.json': JSON.stringify(report, null, 2) + '\n', ...renderCharts(report) };
  await Promise.all(
    Object.entries(files).map(([name, content]) => writeFile(join(outputDir, name), content)),
  );
  console.log(
    `Analyzed ${report.participants.length} ${report.cohort} participant(s). Reports: ${outputDir}`,
  );
  for (const issue of report.issues) console.warn(issue);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
