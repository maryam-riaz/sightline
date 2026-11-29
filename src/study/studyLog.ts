/**
 * User-study logging. SEPARATE from debug logs. This is the data for the report.
 * Owner: Member 3 (study design). Export format agreed with Member 1 (analysis): study/README.md.
 *
 * How a session runs (study/session-script.md):
 *   1. The operator opens the app on the participant's phone with a hidden link:
 *        https://<app>/?study=P03&cond=short      (cond = the first condition, counterbalancing.md)
 *   2. A small operator bar appears at the top (StudyBar.tsx): condition, tasks, ✓/✗, end & export.
 *   3. Everything is saved in localStorage after every event, so a reload or a crash loses nothing.
 *   4. "End & export" downloads P03.json → save it in study/data/ (git-ignored).
 *
 * Why not the dev page: a session lives in the page that started it, so buttons on /dev.html
 * could never record what happens in the app tab the participant is using.
 *
 * The session logic is a factory (createStudyStore) with injected storage, download and clock,
 * so it is unit-tested without a browser (studyLog.test.ts).
 */
import { DetailSchema, type Detail } from '../../shared/schemas';
import type { StudyEventName } from '../../shared/events';
import { downloadJson, getSessionId } from '../lib/logger';

/** Bump when the exported JSON changes shape (the analysis script checks it). */
export const STUDY_FORMAT = 'sightline-study-v1';

/** The two study tasks (DECISIONS.md → Evaluation). */
export type TaskId = 'find-object' | 'read-label';

export interface StudyEvent {
  /** ms since epoch (precise timing for task durations). */
  t: number;
  event: StudyEventName;
  participantId: string;
  /** The condition active when the event happened. */
  condition: Detail;
  /** The task running when the event happened, if any. */
  taskId?: TaskId;
  data?: Record<string, unknown>;
}

/** What is saved in localStorage and exported as P03.json. Immutable: every change makes a new object. */
export interface StudySession {
  format: typeof STUDY_FORMAT;
  participantId: string;
  appVersion: string;
  /** Debug-log session id, to match this file with an exported debug log. */
  logSessionId: string;
  startedAt: number;
  condition: Detail;
  taskId?: TaskId;
  taskStartedAt?: number;
  /** "End & export" was pressed: nothing more is recorded. */
  ended: boolean;
  /** The file has been downloaded at least once. */
  exported: boolean;
  events: StudyEvent[];
}

// ---------- Pure helpers ----------

/** "?study=P03&cond=short" → { participantId: 'P03', condition: 'short' }. null if absent or invalid. */
export function parseStudyParams(
  search: string,
): { participantId: string; condition: Detail } | null {
  const params = new URLSearchParams(search);
  const participantId = params.get('study')?.trim().toUpperCase() ?? '';
  if (!/^P\d{2}$/.test(participantId)) return null;
  const cond = DetailSchema.safeParse(params.get('cond') ?? 'short');
  if (!cond.success) return null;
  return { participantId, condition: cond.data };
}

/** The session with one more event (the condition and task are filled in from the session). */
export function addEvent(
  s: StudySession,
  event: StudyEventName,
  t: number,
  data?: Record<string, unknown>,
): StudySession {
  const e: StudyEvent = { t, event, participantId: s.participantId, condition: s.condition };
  if (s.taskId) e.taskId = s.taskId;
  if (data) e.data = data;
  return { ...s, events: [...s.events, e] };
}

// ---------- The store ----------

export interface StudyStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StudyDeps {
  storage: StudyStorage | null;
  download: (filename: string, payload: unknown) => void;
  now: () => number;
  appVersion: string;
  logSessionId: string;
}

export const STORAGE_KEY = 'sightline.study';

export function createStudyStore(deps: StudyDeps) {
  let session: StudySession | null = load();
  const listeners = new Set<() => void>();

  function load(): StudySession | null {
    try {
      const raw = deps.storage?.getItem(STORAGE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as StudySession;
      return s.format === STUDY_FORMAT ? s : null;
    } catch {
      return null;
    }
  }

  function set(next: StudySession | null) {
    session = next;
    try {
      if (next) deps.storage?.setItem(STORAGE_KEY, JSON.stringify(next));
      else deps.storage?.removeItem(STORAGE_KEY);
    } catch {
      /* storage full or blocked: keep going in memory; export still works */
    }
    listeners.forEach((l) => l());
  }

  const active = () => (session && !session.ended ? session : null);

  /** Record an event. Safe to call anytime; does nothing outside an active session. */
  function log(event: StudyEventName, data?: Record<string, unknown>) {
    const s = active();
    if (s) set(addEvent(s, event, deps.now(), data));
  }

  /** Download the session as P03.json (also works after "end", to export again). */
  function exportData() {
    if (!session) return;
    const { participantId } = session;
    // Mark as exported first, so the downloaded file says so too.
    set({ ...session, exported: true });
    deps.download(`${participantId}.json`, session);
  }

  /** Start a new session. A previous one is ended and downloaded first if it never was. */
  function start(participantId: string, condition: Detail) {
    if (session && !session.ended) end();
    else if (session && !session.exported) exportData();
    const t = deps.now();
    const fresh: StudySession = {
      format: STUDY_FORMAT,
      participantId,
      appVersion: deps.appVersion,
      logSessionId: deps.logSessionId,
      startedAt: t,
      condition,
      ended: false,
      exported: false,
      events: [],
    };
    set(addEvent(fresh, 'session.start', t, { condition }));
  }

  /**
   * Start or resume from the URL (?study=P03&cond=short). The same participant again (e.g. after
   * a reload) resumes the saved session instead of starting over. Returns the session, if any.
   */
  function startFromSearch(search: string): StudySession | null {
    const p = parseStudyParams(search);
    if (!p) return session;
    if (session?.participantId === p.participantId) return session;
    start(p.participantId, p.condition);
    return session;
  }

  function setCondition(condition: Detail) {
    const s = active();
    if (!s || s.condition === condition) return;
    if (s.taskId) endTask(null, 'condition changed');
    set(addEvent({ ...session!, condition }, 'condition.start', deps.now()));
  }

  /** Task timer starts. A task still running is closed first (success: null). */
  function startTask(taskId: TaskId) {
    if (!active()) return;
    if (session!.taskId) endTask(null, 'next task started');
    const t = deps.now();
    set(addEvent({ ...session!, taskId, taskStartedAt: t }, 'task.start', t));
  }

  /** Task timer stops. success: true ✓ / false ✗ / null = abandoned. `ms` is the task time. */
  function endTask(success: boolean | null, reason?: string) {
    const s = active();
    if (!s?.taskId) return;
    const t = deps.now();
    const ms = t - (s.taskStartedAt ?? t);
    const withEnd = addEvent(s, 'task.end', t, reason ? { success, ms, reason } : { success, ms });
    set({ ...withEnd, taskId: undefined, taskStartedAt: undefined });
  }

  /** "End & export": closes the running task, records session.end, downloads the file. */
  function end() {
    const s = active();
    if (!s) return;
    if (s.taskId) endTask(null, 'session ended');
    log('session.end', { events: session!.events.length });
    set({ ...session!, ended: true });
    exportData();
  }

  /** Forget the saved session (after it has been exported). */
  function clear() {
    set(null);
  }

  return {
    get: () => session,
    isActive: () => active() !== null,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    log,
    start,
    startFromSearch,
    setCondition,
    startTask,
    endTask,
    end,
    exportData,
    clear,
  };
}

// ---------- The app's store ----------

function browserStorage(): StudyStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // some private modes throw on access
  }
}

const store = createStudyStore({
  storage: browserStorage(),
  download: downloadJson,
  now: () => Date.now(),
  appVersion: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev',
  logSessionId: getSessionId(),
});

export const logStudy = store.log;
export const startStudySession = store.start;
export const setCondition = store.setCondition;
export const startTask = store.startTask;
export const endTask = (success: boolean) => store.endTask(success);
export const endStudySession = store.end;
export const exportStudyData = store.exportData;
export const clearStudySession = store.clear;
export const getStudySession = store.get;
export const isStudyActive = store.isActive;
export const subscribeStudy = store.subscribe;

/** Called once at app start (main.tsx): ?study=P03&cond=short starts or resumes a session. */
export function startStudyFromUrl(): StudySession | null {
  if (typeof window === 'undefined') return null;
  return store.startFromSearch(window.location.search);
}
