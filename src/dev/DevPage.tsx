/**
 * /dev.html: a test bench. Every track can try its functions here in isolation,
 * on a laptop or a phone, without going through gestures.
 * Add buttons for anything you build. Not part of the user-facing app.
 */
import { useMemo, useReducer, useRef, useState } from 'react';
import type { CueName, HapticName } from '../../shared/events';
import { mockDescribeResponse } from '../../shared/mock';
import type { DescribeResponse, Detail, Mode } from '../../shared/schemas';
import { describeImage } from '../ai/client';
import { formatError, formatResponse, isImageAdvice } from '../ai/format';
import { checkFrame } from '../ai/imageCheck';
import { CameraError, captureFrame, ensureCamera, startCamera, stopCamera } from '../input/camera';
import { BUSY_MESSAGE, initialState, reducer, type StateEvent } from '../input/modes';
import { DebugPanel } from '../lib/DebugPanel';
import { newId } from '../lib/ids';
import { exportLogs, log } from '../lib/logger';
import { sendTestError } from '../lib/sentry';
import { cueInfo, playCue, startThinking, stopThinking } from '../output/cues';
import { hapticsSupported, vibrate } from '../output/haptics';
import { createSay, type Say } from '../output/say';
import { DEFAULT_RATE, speak, speechInfo, stopSpeaking } from '../output/speech';
import { TUTORIAL_SCRIPT } from '../settings/onboarding';

const CUES: CueName[] = ['capture', 'thinking', 'success', 'error', 'modeChange', 'settings'];
const API_CASES: [Mode, Detail][] = [
  ['describe', 'short'],
  ['describe', 'detailed'],
  ['read', 'short'],
];
const HAPTICS: HapticName[] = ['capture', 'success', 'error', 'modeChange', 'tick'];
const SAMPLE =
  "A desk in a small room. A laptop, ahead, close. A water bottle at 2 o'clock, close.";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const LONG_SCREEN_TEXT =
  'If the critical section is empty and some processes want to enter, the decision about who enters next must not be postponed indefinitely. Imagine a washroom is empty, but students are standing outside arguing about who should go first, so nobody goes in. That is a failure of progress, even though no one is inside. A correct solution lets one of the waiting students in without delay.';
/**
 * Fake Read replies (changes to the mock reply), one per wording case in format.read.ts.
 * Short unless the case says detailed: Short is capped at 40 words, whatever the reply contains.
 */
const READ_CASES: [string, Partial<DescribeResponse>, Detail?][] = [
  ['label: what it is on', {}],
  [
    'short, the model ignored the 40-word limit (cut by the app)',
    { summary: 'a laptop screen', text: LONG_SCREEN_TEXT },
  ],
  [
    'unreadable word, AI claims it is sure (hedged anyway)',
    { confidence: 'high', text: 'Expiry: EXP-21 ... 27' },
  ],
  [
    'short, more text left out',
    {
      summary: 'a medicine box',
      text: 'Paracetamol 500 mg. 16 tablets. Take 2 tablets every 4 to 6 hours. Do not take more than 8 tablets in 24 hours. [more]',
    },
  ],
  [
    'detailed, a whole page',
    {
      summary: 'a printed page',
      text: 'Banana bread. Heat the oven to 180 degrees. Mash three ripe bananas with a fork. Mix in 75 grams of melted butter, 150 grams of sugar and one beaten egg. Fold in 190 grams of flour and one teaspoon of baking soda. Bake for one hour, until a skewer comes out clean. Leave to cool before slicing.',
    },
    'detailed',
  ],
  [
    'detailed, one printed line per line (pauses between lines)',
    { summary: 'a noodle packet', text: 'FULL MEAL Rs. 99\nSINCE 1838\nKnorr\nChatt Patta' },
    'detailed',
  ],
  ['several gaps in a row (one pause)', { confidence: 'low', text: 'Add ... ... ... water' }],
  ['unsure', { summary: 'a door sign', confidence: 'low', text: 'Meeting room 2' }],
  ['cut off', { confidence: 'low', text: 'Best before 12 Mar [cut off]' }],
  ['dark, some text read', { imageIssue: 'too_dark', confidence: 'low', text: 'Honey Oat Crunch' }],
  ['blurry, some text read', { imageIssue: 'blurry', text: 'Net weight 500 grams' }],
  ['no text (error cue)', { summary: 'a white wall', text: null, imageIssue: 'no_text_found' }],
  ['odd marker spellings', { confidence: 'low', text: 'Honey Oat Crunch [Cut-off] [more text]' }],
];
/** What the app would say for a server reply (the mock reply, changed by `change`). */
const replyText = (mode: Mode, change: Partial<DescribeResponse>, detail: Detail = 'short') =>
  formatResponse({ ...mockDescribeResponse('dev', mode, detail), ...change }, detail);

/**
 * One capture as App.tsx runs it, without camera or API: status, cues, vibration and speech.
 * `reply` is what the server answered (spoken), or `failed` for an error such as a timeout.
 */
async function simulateCapture(
  app: { say: Say; dispatch: (ev: StateEvent) => void },
  reply: string,
  { failed = false, doubleTapWhileWaiting = false } = {},
) {
  app.dispatch({ type: 'STATUS', status: 'capturing' });
  playCue('capture');
  vibrate('capture');
  app.dispatch({ type: 'STATUS', status: 'thinking' });
  startThinking();
  if (doubleTapWhileWaiting) {
    await wait(1200);
    // App.tsx capture() when it is busy: a tick and a short message; the capture carries on.
    vibrate('tick');
    void app.say(BUSY_MESSAGE);
    await wait(2500);
  } else {
    await wait(2000);
  }
  stopThinking();
  const cue = failed || isImageAdvice(reply) ? 'error' : 'success';
  playCue(cue);
  vibrate(cue);
  app.dispatch({ type: 'STATUS', status: failed ? 'error' : 'idle' });
  await app.say(reply);
  return { cue, spoken: reply };
}

export function DevPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [out, setOut] = useState('');
  const [pid, setPid] = useState('P01');
  const [shot, setShot] = useState('');
  // The app's own state machine and say(), so the status line below behaves exactly as in the app.
  const [app, dispatch] = useReducer(reducer, initialState);
  const say = useMemo(() => createSay(dispatch, () => DEFAULT_RATE), []);
  const sim = { say, dispatch };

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
        <h2>Speech, cues &amp; haptics (Member 2)</h2>
        <button onClick={() => run('speak', () => speak("Chair at 2 o'clock, close."))}>
          speak sample
        </button>
        <button onClick={() => run('speak long', () => speak(TUTORIAL_SCRIPT.join(' ')))}>
          speak tutorial
        </button>
        <button onClick={() => run('stop', stopSpeaking)}>stop speaking</button>
        <button
          onClick={() =>
            run('interrupt', async () => {
              void speak(TUTORIAL_SCRIPT.join(' '));
              await wait(2000);
              await speak(formatError('NETWORK'));
            })
          }
        >
          long, then interrupt with an error
        </button>
        <button
          onClick={() =>
            run('queue', async () => {
              await Promise.all([
                speak('First message.'),
                speak('Second message, queued after the first.', { interrupt: false }),
              ]);
            })
          }
        >
          queue two
        </button>
        <button onClick={() => run('rate 0.8', () => speak(SAMPLE, { rate: 0.8 }))}>
          rate 0.8
        </button>
        <button onClick={() => run('rate 1.6', () => speak(SAMPLE, { rate: 1.6 }))}>
          rate 1.6
        </button>
        <br />
        <p>
          App status line (real reducer and say()): <strong>{app.status}</strong> · caption: “
          {app.lastMessage}”
        </p>
        <button onClick={() => run('flow success', () => simulateCapture(sim, SAMPLE))}>
          flow: capture → thinking → success
        </button>
        <button
          onClick={() =>
            run('flow error', () => simulateCapture(sim, formatError('TIMEOUT'), { failed: true }))
          }
        >
          flow: capture → thinking → error
        </button>
        <button
          onClick={() =>
            run('flow busy', () => simulateCapture(sim, SAMPLE, { doubleTapWhileWaiting: true }))
          }
        >
          flow: double-tap while waiting (status stays thinking)
        </button>
        <button
          onClick={() =>
            run('flow too dark', () =>
              simulateCapture(sim, replyText('describe', { imageIssue: 'too_dark', objects: [] })),
            )
          }
        >
          flow: server says too dark (error cue)
        </button>
        <button
          onClick={() =>
            run('flow no text', () =>
              simulateCapture(sim, replyText('read', { text: null, imageIssue: 'no_text_found' })),
            )
          }
        >
          flow: server finds no text (error cue)
        </button>
        <button
          onClick={() =>
            run('flow dark but described', () =>
              simulateCapture(sim, replyText('describe', { imageIssue: 'too_dark' })),
            )
          }
        >
          flow: dark but described (success cue + caution)
        </button>
        <button
          onClick={() =>
            run('status interrupt', async () => {
              void say(TUTORIAL_SCRIPT.join(' '));
              await wait(2000);
              await say('Read mode');
            })
          }
        >
          interrupt: status stays speaking
        </button>
        <a className="dev__link" href="/?nospeech=1&debug=1">
          open app without speech (captions forced on)
        </a>
        <button
          onClick={() =>
            run('audio status', () => ({
              speech: speechInfo(),
              sound: cueInfo(),
              vibration: hapticsSupported() ? 'supported' : 'not supported (iOS / desktop)',
            }))
          }
        >
          audio status
        </button>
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
        <h2>Read mode (Member 2): fake replies</h2>
        <p>
          A capture with a made-up Read reply: the cue, vibration and words the app would use (no
          camera, no API). The status line above follows it.
        </p>
        {READ_CASES.map(([label, change, detail]) => (
          <button
            key={label}
            onClick={() =>
              run(`read: ${label}`, () => simulateCapture(sim, replyText('read', change, detail)))
            }
          >
            read: {label}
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
        <h2>API (Member 1) · formatting (Members 1 &amp; 2) · image check (Member 1)</h2>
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
        <p>
          Sessions run in the app itself (this page can't record the app tab). Open this link on the
          participant&apos;s phone; the operator bar appears at the top:
        </p>
        <input value={pid} onChange={(e) => setPid(e.target.value.toUpperCase())} size={6} />
        {(['short', 'detailed'] as const).map((cond) => (
          <a
            key={cond}
            className="dev__link"
            href={`/?study=${encodeURIComponent(pid)}&cond=${cond}`}
          >
            open app: {pid}, {cond} first
          </a>
        ))}
        <p>
          <small>
            Participant ids are P01–P99; first condition from study/counterbalancing.md.
          </small>
        </p>
      </section>

      <section>
        <h2>Logs &amp; crash reports (Member 2)</h2>
        <button onClick={() => run('export logs', exportLogs)}>export debug logs</button>
        <button onClick={() => run('sentry test error', sendTestError)}>
          send Sentry test error
        </button>
        <p>
          <small>
            Without VITE_SENTRY_DSN in .env.local nothing is sent and the result says so. With it,
            the test error appears in Sentry → Issues.
          </small>
        </p>
      </section>

      <pre className="dev__out">{out}</pre>
      <DebugPanel />
    </main>
  );
}
