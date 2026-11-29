import { describe, expect, it } from 'vitest';
import {
  addEvent,
  createStudyStore,
  parseStudyParams,
  STORAGE_KEY,
  STUDY_FORMAT,
  type StudySession,
  type StudyStorage,
} from './studyLog';

function memoryStorage(): StudyStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/** A store with fake storage, a fake clock and a list of downloaded files. */
function setup(storage = memoryStorage()) {
  let t = 1000;
  const downloads: { filename: string; payload: StudySession }[] = [];
  const store = createStudyStore({
    storage,
    download: (filename, payload) => downloads.push({ filename, payload: payload as StudySession }),
    now: () => t,
    appVersion: 'test',
    logSessionId: 's_test',
  });
  const tick = (ms: number) => (t += ms);
  const events = () => store.get()?.events.map((e) => e.event) ?? [];
  return { store, storage, downloads, tick, events };
}

describe('parseStudyParams', () => {
  it('reads participant and first condition', () => {
    expect(parseStudyParams('?study=P03&cond=detailed')).toEqual({
      participantId: 'P03',
      condition: 'detailed',
    });
  });

  it('defaults to short and accepts lower case ids', () => {
    expect(parseStudyParams('?study=p07')).toEqual({ participantId: 'P07', condition: 'short' });
  });

  it('ignores missing or invalid values', () => {
    expect(parseStudyParams('')).toBeNull();
    expect(parseStudyParams('?debug=1')).toBeNull();
    expect(parseStudyParams('?study=Maryam')).toBeNull(); // no names in study data
    expect(parseStudyParams('?study=P03&cond=long')).toBeNull();
  });
});

describe('addEvent', () => {
  it('fills in participant, condition and running task', () => {
    const s = {
      participantId: 'P01',
      condition: 'short',
      taskId: 'read-label',
      events: [],
    } as unknown as StudySession;
    expect(addEvent(s, 'capture', 5, { requestId: 'r1' }).events[0]).toEqual({
      t: 5,
      event: 'capture',
      participantId: 'P01',
      condition: 'short',
      taskId: 'read-label',
      data: { requestId: 'r1' },
    });
  });
});

describe('study store', () => {
  it('records nothing outside a session', () => {
    const { store, events } = setup();
    store.log('capture');
    expect(store.isActive()).toBe(false);
    expect(events()).toEqual([]);
  });

  it('starts from the URL and tags events with condition and task', () => {
    const { store, tick } = setup();
    store.startFromSearch('?study=P02&cond=detailed');
    store.startTask('find-object');
    tick(100);
    store.log('capture', { requestId: 'r1' });
    const s = store.get()!;
    expect(s).toMatchObject({ format: STUDY_FORMAT, participantId: 'P02', condition: 'detailed' });
    expect(s.events.at(-1)).toMatchObject({
      event: 'capture',
      condition: 'detailed',
      taskId: 'find-object',
    });
  });

  it('task.end records success and the task time', () => {
    const { store, tick } = setup();
    store.start('P01', 'short');
    store.startTask('read-label');
    tick(42_000);
    store.endTask(true);
    const s = store.get()!;
    expect(s.events.at(-1)).toMatchObject({
      event: 'task.end',
      taskId: 'read-label',
      data: { success: true, ms: 42_000 },
    });
    expect(s.taskId).toBeUndefined();
  });

  it('starting a new task (or changing condition) closes the running one as abandoned', () => {
    const { store, events } = setup();
    store.start('P01', 'short');
    store.startTask('find-object');
    store.startTask('read-label');
    store.setCondition('detailed');
    expect(events()).toEqual([
      'session.start',
      'task.start',
      'task.end',
      'task.start',
      'task.end',
      'condition.start',
    ]);
    const ends = store.get()!.events.filter((e) => e.event === 'task.end');
    expect(ends.map((e) => e.data?.success)).toEqual([null, null]);
    expect(store.get()!.events.at(-1)?.condition).toBe('detailed');
  });

  it('survives a reload: the same participant in the URL resumes the saved session', () => {
    const storage = memoryStorage();
    const first = setup(storage);
    first.store.startFromSearch('?study=P04&cond=short');
    first.store.startTask('find-object');
    first.store.log('capture');

    const second = setup(storage); // a new page load, same localStorage
    expect(second.store.startFromSearch('?study=P04&cond=short')?.events).toHaveLength(3);
    expect(second.store.get()?.taskId).toBe('find-object');
  });

  it('end: records session.end, downloads P03.json and stops recording', () => {
    const { store, downloads, events } = setup();
    store.start('P03', 'short');
    store.startTask('find-object');
    store.end();
    store.log('capture');
    expect(events().slice(-2)).toEqual(['task.end', 'session.end']);
    expect(downloads).toHaveLength(1);
    expect(downloads[0].filename).toBe('P03.json');
    expect(downloads[0].payload).toMatchObject({ ended: true, exported: true });
    expect(store.isActive()).toBe(false);
  });

  it('a new participant never loses the previous one: it is ended and downloaded first', () => {
    const { store, downloads } = setup();
    store.startFromSearch('?study=P01&cond=short');
    store.startFromSearch('?study=P02&cond=detailed');
    expect(downloads.map((d) => d.filename)).toEqual(['P01.json']);
    expect(store.get()?.participantId).toBe('P02');
  });

  it('clear forgets the saved session', () => {
    const { store, storage } = setup();
    store.start('P01', 'short');
    expect(storage.data.has(STORAGE_KEY)).toBe(true);
    store.clear();
    expect(store.get()).toBeNull();
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
  });

  it('notifies subscribers on every change', () => {
    const { store } = setup();
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.start('P01', 'short');
    store.log('capture');
    unsubscribe();
    store.log('capture');
    expect(calls).toBe(2);
  });
});
