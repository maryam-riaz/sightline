/**
 * User-study logging. SEPARATE from debug logs. This is the data for the report.
 * Owner: Member 3 (study coordination).
 *
 * Flow during a session (operator uses the dev page or ?study=P03&cond=short):
 *   startStudySession('P03', 'short') → task.start/task.end around each task →
 *   endStudySession() → exportStudyData() downloads P03.json into study/data/
 *
 * TODO (Member 3):
 *  [ ] operator controls to start/end sessions and tasks (dev page or hidden URL params)
 *  [ ] App.tsx already calls logStudy('capture' | 'response.spoken' | 'repeat' | 'error')
 *  [ ] analysis script reads these JSON files (study/analysis/)
 */
import type { Detail } from '../../shared/schemas';
import type { StudyEventName } from '../../shared/events';
import { downloadJson } from '../lib/logger';

export interface StudyEvent {
  t: number; // ms since epoch (precise timing for task durations)
  event: StudyEventName;
  participantId: string;
  condition: Detail;
  taskId?: string;
  data?: Record<string, unknown>;
}

interface Session {
  participantId: string;
  condition: Detail;
  taskId?: string;
  events: StudyEvent[];
}

let session: Session | null = null;

export function startStudySession(participantId: string, condition: Detail) {
  session = { participantId, condition, events: [] };
  logStudy('session.start');
}

export function setCondition(condition: Detail) {
  if (session) session.condition = condition;
}

export function startTask(taskId: string) {
  if (!session) return;
  session.taskId = taskId;
  logStudy('task.start');
}

export function endTask(success: boolean) {
  logStudy('task.end', { success });
  if (session) session.taskId = undefined;
}

/** Safe to call anytime; does nothing outside a study session. */
export function logStudy(event: StudyEventName, data?: Record<string, unknown>) {
  if (!session) return;
  session.events.push({
    t: Date.now(),
    event,
    participantId: session.participantId,
    condition: session.condition,
    taskId: session.taskId,
    data,
  });
}

export function endStudySession() {
  logStudy('session.end');
}

export function exportStudyData() {
  if (!session) return;
  downloadJson(`${session.participantId}.json`, session);
}

export function isStudyActive() {
  return session !== null;
}
