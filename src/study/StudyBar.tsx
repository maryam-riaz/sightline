/**
 * Operator bar for user-study sessions. Owner: Member 3.
 *
 * Only visible when a session was started with ?study=P03&cond=short (studyLog.ts).
 * It is for the OPERATOR, not the participant (who is blindfolded): taps on it never reach
 * the gesture surface, and it is aria-hidden like the debug panel.
 *
 *   P03 · short · find-object 0:42 | short detailed | Find ▶ Read ▶ | ✓ ✗ | End & export
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Detail } from '../../shared/schemas';
import {
  clearStudySession,
  endStudySession,
  endTask,
  exportStudyData,
  getStudySession,
  setCondition,
  startTask,
  subscribeStudy,
  type TaskId,
} from './studyLog';

const TASKS: { id: TaskId; label: string }[] = [
  { id: 'find-object', label: 'Find ▶' },
  { id: 'read-label', label: 'Read ▶' },
];

function mmss(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** `onCondition`: the app also switches its description length (App.tsx). */
export function StudyBar({ onCondition }: { onCondition: (c: Detail) => void }) {
  const session = useSyncExternalStore(subscribeStudy, getStudySession);
  const [now, setNow] = useState(() => Date.now());
  const running = session?.taskStartedAt;

  // Tick once a second while a task runs, for the operator's timer.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  if (!session) return null;

  if (session.ended) {
    return (
      <div className="study-bar" aria-hidden="true" onPointerDown={(e) => e.stopPropagation()}>
        <b>{session.participantId} ended</b>
        <span>{session.exported ? 'saved ✓' : 'not saved'}</span>
        <button onClick={exportStudyData}>Export again</button>
        <button onClick={clearStudySession}>Close</button>
      </div>
    );
  }

  const changeCondition = (c: Detail) => {
    setCondition(c);
    onCondition(c);
  };

  return (
    <div className="study-bar" aria-hidden="true" onPointerDown={(e) => e.stopPropagation()}>
      <b>
        {session.participantId} · {session.condition}
        {session.taskId && running ? ` · ${session.taskId} ${mmss(now - running)}` : ''}
      </b>
      <span className="study-bar__group">
        {(['short', 'detailed'] as const).map((c) => (
          <button
            key={c}
            className={session.condition === c ? 'is-on' : undefined}
            onClick={() => changeCondition(c)}
          >
            {c}
          </button>
        ))}
      </span>
      <span className="study-bar__group">
        {TASKS.map((t) => (
          <button
            key={t.id}
            className={session.taskId === t.id ? 'is-on' : undefined}
            onClick={() => startTask(t.id)}
          >
            {t.label}
          </button>
        ))}
      </span>
      <span className="study-bar__group">
        <button disabled={!session.taskId} onClick={() => endTask(true)}>
          ✓
        </button>
        <button disabled={!session.taskId} onClick={() => endTask(false)}>
          ✗
        </button>
      </span>
      <button onClick={endStudySession}>End &amp; export</button>
    </div>
  );
}
