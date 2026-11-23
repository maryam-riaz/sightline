/**
 * On-screen debug overlay. Open the app with ?debug=1 (it remembers; ?debug=0 turns it off).
 * Shows the latest log events so you can debug on a phone without dev tools.
 * Owner: Member 2.
 */
import { useEffect, useState } from 'react';
import { exportLogs, getLogs, subscribe, clearLogs, type LogEntry } from './logger';

const SHOW = 30;

export function DebugPanel() {
  const [entries, setEntries] = useState<LogEntry[]>(() => getLogs().slice(-SHOW));

  useEffect(() => subscribe(() => setEntries(getLogs().slice(-SHOW))), []);

  const lastApi = [...entries].reverse().find((e) => e.event === 'api.response');

  return (
    <div className="debug-panel" aria-hidden="true" onPointerDown={(e) => e.stopPropagation()}>
      <div className="debug-panel__bar">
        <strong>debug</strong>
        <span>v{__APP_VERSION__}</span>
        {lastApi && <span>last api: {String(lastApi.data?.clientMs ?? '?')} ms</span>}
        <button onClick={() => exportLogs()}>export</button>
        <button
          onClick={() => {
            clearLogs();
            setEntries([]);
          }}
        >
          clear
        </button>
      </div>
      <ol className="debug-panel__list">
        {entries
          .slice()
          .reverse()
          .map((e, i) => (
            <li key={i} className={`lvl-${e.level}`}>
              <time>{e.t.slice(11, 19)}</time> <b>{e.event}</b>{' '}
              {e.data ? JSON.stringify(e.data) : ''}
            </li>
          ))}
      </ol>
    </div>
  );
}
