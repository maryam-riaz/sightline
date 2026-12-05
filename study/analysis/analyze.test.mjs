import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./analyze.mjs', import.meta.url));

function session(participantId, first = 'short') {
  const startedAt = 1_796_000_000_000;
  let time = startedAt;
  let condition = first;
  let taskId;
  let taskStart;
  const events = [];
  const log = (event, data) => {
    events.push({ t: time, event, participantId, condition, taskId, data });
    time += 10;
  };
  log('session.start', { condition });
  return {
    log,
    switchTo(next) {
      condition = next;
      log('condition.start');
    },
    start(task) {
      taskId = task;
      taskStart = time;
      log('task.start');
    },
    end(success, ms) {
      time = taskStart + ms;
      log('task.end', { success, ms });
      taskId = undefined;
    },
    export(ended = true) {
      if (ended) log('session.end', { events: events.length });
      return {
        format: 'sightline-study-v1',
        participantId,
        appVersion: 'synthetic',
        logSessionId: 'fixture',
        startedAt,
        condition,
        ended,
        exported: true,
        events,
      };
    },
  };
}

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'sightline-analysis-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const save = (name, value) => writeFile(join(directory, name), JSON.stringify(value));

  return {
    save,
    run(...flags) {
      return spawnSync(process.execPath, [script, directory, ...flags], { encoding: 'utf8' });
    },
    read(name, output = 'analysis') {
      return readFile(join(directory, output, name), 'utf8');
    },
  };
}

test('reports both condition orders, scores SUS and writes paired charts', async (t) => {
  const files = await fixture(t);
  const p01 = session('P01');
  p01.log('capture', { requestId: 'warm-up' });
  p01.log('response.spoken', { requestId: 'warm-up', ms: 9000 });
  p01.start('find-object');
  p01.log('capture', { requestId: 'one' });
  p01.log('response.spoken', { requestId: 'one', ms: 2200 });
  p01.log('capture', { requestId: 'two' });
  p01.log('error', { requestId: 'two', code: 'TIMEOUT' });
  p01.log('gesture', { kind: 'unrecognised', action: null, screen: 'tutorial' });
  p01.log('gesture', { kind: 'unrecognised', action: null, screen: 'main' });
  p01.log('gesture', { kind: 'tap', action: 'CAPTURE', screen: 'main' });
  p01.log('repeat', { screen: 'main' });
  p01.log('repeat', { screen: 'settings' });
  p01.end(true, 5000);
  p01.start('read-label');
  p01.end(false, 180000);
  p01.switchTo('detailed');
  p01.start('find-object');
  p01.end(true, 8000);
  p01.start('read-label');
  p01.end(true, 9000);
  await files.save('P01.json', p01.export());

  const p02 = session('P02', 'detailed');
  p02.start('find-object');
  p02.end(true, 4000);
  p02.start('read-label');
  p02.end(true, 6000);
  p02.switchTo('short');
  p02.start('find-object');
  p02.end(true, 3000);
  p02.start('read-label');
  p02.end(true, 7000);
  await files.save('P02.json', p02.export());

  await files.save('P91.json', session('P91').export());
  await files.save('sus.json', [
    { participantId: 'P01', condition: 'short', answers: [4, 2, 5, 2, 4, 2, 5, 2, 4, 2] },
    { participantId: 'P01', condition: 'detailed', answers: Array(10).fill(3) },
    { participantId: 'P02', condition: 'detailed', answers: [4, 2, 5, 2, 4, 2, 5, 2, 4, 2] },
    { participantId: 'P02', condition: 'short', answers: [null, ...Array(9).fill(1)] },
    { participantId: 'P91', condition: 'short', answers: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1] },
  ]);

  const result = files.run();
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(await files.read('summary.json'));
  assert.deepEqual(report.participants, ['P01', 'P02']);
  const [short, detailed] = report.conditions;
  assert.equal(short.successRate, 0.75);
  assert.equal(short.meanSuccessfulTaskMs, 5000);
  assert.equal(short.byTask.find((row) => row.taskId === 'find-object').meanSuccessfulTaskMs, 4000);
  assert.equal(short.gestureErrors, 1);
  assert.equal(short.appErrors, 1);
  assert.equal(short.repeats, 1);
  assert.equal(short.meanAnswerReadyMs, 2200);
  assert.equal(short.meanSus, 80);
  assert.equal(short.susCount, 1);
  assert.equal(detailed.meanSus, 65);
  assert.equal(detailed.susCount, 2);
  assert.equal(report.tasks.find((row) => row.status === 'failure').durationMs, 180000);
  assert.ok(report.issues.includes('P02 / short: incomplete SUS.'));
  assert.match(await files.read('task-time.svg'), /Read a label/);
  assert.match(await files.read('sus-score.svg'), /P01, detailed: 50/);

  const pilotResult = files.run('--pilot');
  assert.equal(pilotResult.status, 0, pilotResult.stderr);
  const pilot = JSON.parse(await files.read('summary.json', 'pilot-analysis'));
  assert.deepEqual(pilot.participants, ['P91']);
  assert.equal(pilot.conditions[0].meanSus, 100);
  assert.match(await files.read('task-time.svg', 'pilot-analysis'), /No observations/);
});

test('flags incomplete and ambiguous outcomes and excludes cross-task responses', async (t) => {
  const files = await fixture(t);
  const p01 = session('P01');
  p01.start('find-object');
  p01.log('capture', { requestId: 'late' });
  p01.end(null, 300);
  p01.start('find-object');
  p01.log('response.spoken', { requestId: 'late', ms: 500 });
  p01.end(true, 4000);
  p01.start('find-object');
  p01.end(false, 6000);
  p01.start('read-label');
  await files.save('P01.json', p01.export(false));
  await files.save('sus.json', [
    { participantId: 'P06', condition: 'short', answers: Array(10).fill(3) },
  ]);

  const result = files.run();
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(await files.read('summary.json'));
  assert.deepEqual(
    report.tasks.map(({ status }) => status),
    ['ambiguous', 'incomplete', 'missing', 'missing'],
  );
  assert.equal(report.tasks[0].attempts[0].status, 'abandoned');
  assert.equal(report.conditions[0].scoredTasks, 0);
  assert.equal(report.conditions[0].successRate, null);
  assert.equal(report.conditions[0].meanAnswerReadyMs, null);
  assert.match(result.stderr, /End & export/);
  assert.match(result.stderr, /no matching unfinished capture/);
  assert.match(result.stderr, /P06 \/ short: SUS has no session export/);
});

test('reports duplicate inputs, invalid SUS and unsupported export versions', async (t) => {
  const files = await fixture(t);
  const export01 = session('P01').export();
  await files.save('P01.json', export01);
  assert.equal(files.run().status, 0);

  await files.save('sus.json', [
    { participantId: 'P01', condition: 'short', answers: Array(10).fill(6) },
  ]);
  assert.match(files.run().stderr, /ten answers/);
  const sheet = { participantId: 'P01', condition: 'short', answers: Array(10).fill(1) };
  await files.save('sus.json', [sheet, sheet]);
  assert.match(files.run().stderr, /Duplicate SUS row/);

  await files.save('P01 (1).json', export01);
  const duplicate = files.run();
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /Duplicate session/);
  await files.save('P01 (1).json', { ...export01, format: 'sightline-study-v2' });
  assert.match(files.run().stderr, /expected a sightline-study-v1 session/);
});
