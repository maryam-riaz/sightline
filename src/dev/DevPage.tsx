/**
 * /dev.html: a test bench. Every track can try its functions here in isolation,
 * on a laptop or a phone, without going through gestures.
 * Add buttons for anything you build. Not part of the user-facing app.
 */
import { useRef, useState } from 'react';
import type { CueName, HapticName } from '../../shared/events';
import type { Detail, Mode } from '../../shared/schemas';
import { describeImage } from '../ai/client';
import { formatResponse } from '../ai/format';
import { checkFrame } from '../ai/imageCheck';
import { CameraError, captureFrame, ensureCamera, startCamera, stopCamera } from '../input/camera';
import { DebugPanel } from '../lib/DebugPanel';
import { newId } from '../lib/ids';
import { exportLogs, log } from '../lib/logger';
import { playCue, startThinking, stopThinking } from '../output/cues';
import { vibrate } from '../output/haptics';
import { speak, stopSpeaking } from '../output/speech';
import { TUTORIAL_SCRIPT } from '../settings/onboarding';
import {
  endStudySession,
  endTask,
  exportStudyData,
  startStudySession,
  startTask,
} from '../study/studyLog';

const CUES: CueName[] = ['capture', 'thinking', 'success', 'error', 'modeChange', 'settings'];
const API_CASES: [Mode, Detail][] = [
  ['describe', 'short'],
  ['describe', 'detailed'],
  ['read', 'short'],
];
const HAPTICS: HapticName[] = ['capture', 'success', 'error', 'modeChange', 'tick'];

export function DevPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [out, setOut] = useState('');
  const [pid, setPid] = useState('P01');
  const [shot, setShot] = useState('');

  const run = async (label: string, fn: () => unknown | Promise<unknown>) => {
    log.info('dev', { button: label });
    try {
      const r = await fn();
      setOut(`${label}: ${r === undefined ? 'ok' : JSON.stringify(r, null, 2)}`);
    } catch (e) {
      const spoken = e instanceof CameraError ? `\nApp would say: "${e.spoken}"` : '';
      setOut(`${label} FAILED: ${(e as Error).message}${spoken}`);
    }
  };

  const testApi = (mode: Mode, detail: Detail) =>
    run(`api ${mode}/${detail}`, async () => {
      await ensureCamera(videoRef.current!);
      const image = await captureFrame(videoRef.current!);
      setShot(image);
      const res = await describeImage({ image, mode, detail, requestId: newId('r') });
      return { spoken: formatResponse(res, detail), res };
    });

  return (
    <main className="dev">
      <h1>Sightline dev bench</h1>

      <section>
        <h2>Speech &amp; cues (Member 2) · haptics (Member 3)</h2>
        <button onClick={() => run('speak', () => speak("Chair at 2 o'clock, close."))}>
          speak sample
        </button>
        <button onClick={() => run('speak long', () => speak(TUTORIAL_SCRIPT.join(' ')))}>
          speak tutorial
        </button>
        <button onClick={() => run('stop', stopSpeaking)}>stop speaking</button>
        <br />
        {CUES.map((c) => (
          <button key={c} onClick={() => run(`cue ${c}`, () => playCue(c))}>
            cue: {c}
          </button>
        ))}
        <button onClick={() => run('thinking start', startThinking)}>thinking ▶</button>
        <button onClick={() => run('thinking stop', stopThinking)}>thinking ■</button>
        <br />
        {HAPTICS.map((h) => (
          <button key={h} onClick={() => run(`haptic ${h}`, () => vibrate(h))}>
            vibrate: {h}
          </button>
        ))}
      </section>

      <section>
        <h2>Camera (Member 3)</h2>
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          style={{ width: 240, background: '#333' }}
        />
        <br />
        <button onClick={() => run('camera', () => startCamera(videoRef.current!))}>
          start camera
        </button>
        <button onClick={() => run('camera stop', () => stopCamera())}>stop camera</button>
        <button
          onClick={() =>
            run('capture', async () => {
              await ensureCamera(videoRef.current!);
              const image = await captureFrame(videoRef.current!);
              setShot(image);
              return `${image.length} base64 chars (~${Math.round((image.length * 3) / 4 / 1024)} KB)`;
            })
          }
        >
          capture frame
        </button>
        {shot && (
          <div>
            <p>Last captured frame (what is sent to the API):</p>
            <img
              src={`data:image/jpeg;base64,${shot}`}
              alt="Last captured frame"
              style={{ maxWidth: 240, border: '1px solid #888' }}
            />
          </div>
        )}
      </section>

      <section>
        <h2>API (Member 1) · formatting (Members 1 &amp; 2) · image check (Member 3)</h2>
        <button onClick={() => run('image check', () => checkFrame(videoRef.current!))}>
          on-device image check
        </button>
        {API_CASES.map(([mode, detail]) => (
          <button key={mode + detail} onClick={() => testApi(mode, detail)}>
            {mode} / {detail}
          </button>
        ))}
      </section>

      <section>
        <h2>Study session, operator (Member 3)</h2>
        <input value={pid} onChange={(e) => setPid(e.target.value)} size={6} />
        <button onClick={() => run('session short', () => startStudySession(pid, 'short'))}>
          start (short)
        </button>
        <button onClick={() => run('session detailed', () => startStudySession(pid, 'detailed'))}>
          start (detailed)
        </button>
        <button onClick={() => run('task find', () => startTask('find-object'))}>
          task: find object
        </button>
        <button onClick={() => run('task read', () => startTask('read-label'))}>
          task: read label
        </button>
        <button onClick={() => run('task ok', () => endTask(true))}>task ✓</button>
        <button onClick={() => run('task fail', () => endTask(false))}>task ✗</button>
        <button onClick={() => run('end', endStudySession)}>end session</button>
        <button onClick={() => run('export study', exportStudyData)}>export study JSON</button>
      </section>

      <section>
        <h2>Logs</h2>
        <button onClick={() => run('export logs', exportLogs)}>export debug logs</button>
      </section>

      <pre className="dev__out">{out}</pre>
      <DebugPanel />
    </main>
  );
}
