import { createPortal } from 'react-dom';
import { setAudioMode } from './output/audioSession';
import { tapWord } from './settings/settings';
/**
 * App shell: wires gestures → state → capture → API → speech/cues/captions.
 * Shared integration point (built together in Phase 1). Each member wires their own feature's actions;
 * changes here are reviewed by all three.
 *
 * Everything this file calls is behind an interface owned by one track, so each
 * track can replace its stub without touching this file.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { AppAction } from '../shared/events';
import type { Detail, Mode } from '../shared/schemas';
import { describeImage, DescribeError } from './ai/client';
import { formatError, formatImageIssue, formatResponse, isImageAdvice } from './ai/format';
import { checkFrame } from './ai/imageCheck';
import {
  CameraError,
  captureFrame,
  ensureCamera,
  startCamera,
  toCameraError,
} from './input/camera';
import { Appliance } from './features/appliance/Appliance';
import { Clothing } from './features/clothing/Clothing';
import { Labels } from './features/labels/Labels';
import { Compare } from './features/compare/Compare';
import { FeatureDialog } from './features/FeatureDialog';
import { Find } from './features/find/Find';
import { ModesMenu } from './features/ModesMenu';
import { Shopping } from './features/shopping/Shopping';
import { ListeningBanner } from './features/ListeningBanner';
import type { FeatureId } from './features/types';
import { useAppGestures } from './input/gestures';
import { bindVoice, currentPad } from './input/padCommands';
import {
  listen,
  parseCommand,
  parseName,
  VOICE_NOTICE,
  VOICE_PROBLEMS,
  VOICE_UNSUPPORTED,
  voiceSupported,
  type ListenResult,
  type VoiceCommand,
} from './input/voiceCommands';
import { voiceNoticeHeard } from './input/voiceNotice';
import {
  BUSY_MESSAGE,
  DETAIL_LABELS,
  initialState,
  isBusy,
  MODE_LABELS,
  reducer,
  stepMode,
} from './input/modes';
import { DebugPanel } from './lib/DebugPanel';
import { newId } from './lib/ids';
import { exportLogs, isDebugMode, log } from './lib/logger';
import { Captions } from './output/Captions';
import { bindCueSetting, playCue, startThinking, stopThinking, unlockAudio } from './output/cues';
import { bindHapticsSetting, vibrate } from './output/haptics';
import { createSay } from './output/say';
import {
  getLastSpoken,
  watchSpeechBlocked,
  restoreSpeechAfterMic,
  speechSupported,
  stopSpeaking,
  unlockSpeech,
} from './output/speech';
import { BYSTANDER_NOTICE, TAP_TO_START, tutorialStatus } from './settings/onboarding';
import { SettingsScreen } from './settings/SettingsScreen';
import { useSettingsMenu } from './settings/useSettingsMenu';
import { useTutorial } from './settings/useTutorial';
import { StudyBar } from './study/StudyBar';
import { getStudySession, isStudyActive, logStudy } from './study/studyLog';

export default function App() {
  // Live settings: a change in the settings screen applies immediately (Member 3).
  const settingsMenu = useSettingsMenu();
  const { settings, currentSettings } = settingsMenu;
  const tutorial = useTutorial();
  // Offer an audible start on every fresh launch, preserving the study flow.
  const [state, dispatch] = useReducer(reducer, {
    ...initialState,
    // In a user study the condition (short/detailed) decides, not the setting (Member 3, studyLog.ts).
    detail: (isStudyActive() && getStudySession()?.condition) || settings.defaultDetail,
    ...(isStudyActive() && settings.onboarded
      ? {}
      : { screen: 'tutorial' as const, lastMessage: TAP_TO_START }),
  });
  // The full-screen mode that is open, if any (src/features/). Describe and Read stay on the main screen.
  const [feature, setFeature] = useState<FeatureId | null>(null);
  // Set when a voice command opens Find with an object. `visit` restarts a mode that is opened again.
  const [findTarget, setFindTarget] = useState('');
  const [visit, setVisit] = useState(0);
  const [listening, setListening] = useState<'command' | 'name' | null>(null);
  const listener = useRef<{ cancel: () => void } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const unlocked = useRef(false);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Sound cues and vibration follow the live settings (Member 2, cues.ts / haptics.ts). A getter, not
  // a value: a change made in settings applies to the very next cue or vibration.
  useEffect(() => {
    bindCueSetting(() => currentSettings().soundCues);
    bindHapticsSetting(() => currentSettings().haptics);
  }, [currentSettings]);

  useEffect(() => {
    // Speech isn't allowed before the first tap, so a camera problem is captioned now
    // and spoken on the first double-tap (capture() retries the camera and speaks the error).
    if (videoRef.current)
      startCamera(videoRef.current).catch((e) =>
        dispatch({ type: 'MESSAGE', message: toCameraError(e).spoken }),
      );
  }, []);

  // Caption + speech + status (Member 2, src/output/say.ts). currentSettings(): a rate just changed in
  // settings is used for this very sentence. Speech never clears 'capturing'/'thinking' (isBusy() must
  // keep blocking a second capture), and only the newest message sets the status back to idle.
  const say = useMemo(
    () => createSay(dispatch, () => currentSettings().speechRate),
    [currentSettings],
  );

  const capture = useCallback(async () => {
    const s = stateRef.current;
    if (!videoRef.current) return;
    if (isBusy(s)) {
      // Never silent: say that the last capture is still running. It carries on (Member 2).
      log.info('action', { type: 'CAPTURE', ignored: 'busy', status: s.status });
      vibrate('tick');
      void say(BUSY_MESSAGE);
      return;
    }
    const requestId = newId('r');
    const t0 = performance.now();
    log.info('capture.start', { requestId, mode: s.mode, detail: s.detail });
    logStudy('capture', { requestId, mode: s.mode, detail: s.detail });

    stopSpeaking();
    playCue('capture');
    vibrate('capture');
    dispatch({ type: 'STATUS', status: 'capturing' });

    try {
      // Starts the camera if it isn't running yet (e.g. permission granted after the first prompt).
      await ensureCamera(videoRef.current);
      // Error prevention: catch obviously bad photos on the phone, before any upload.
      const pre = checkFrame(videoRef.current);
      if (pre.issue) {
        log.info('capture.done', {
          requestId,
          preCheck: pre.issue,
          brightness: pre.brightness,
          sharpness: pre.sharpness,
        });
        logStudy('error', { requestId, code: `precheck_${pre.issue}` });
        playCue('error');
        vibrate('error');
        dispatch({ type: 'STATUS', status: 'error' });
        await say(formatImageIssue(pre.issue));
        return;
      }
      const image = await captureFrame(videoRef.current);
      dispatch({ type: 'STATUS', status: 'thinking' });
      startThinking();
      const res = await describeImage({ image, mode: s.mode, detail: s.detail, requestId });
      stopThinking();
      const text = formatResponse(res, s.detail);
      // A photo problem the AI found sounds like one the phone found: error cue, then the advice.
      // A description that only adds a caution is still an answer: success cue (Member 2).
      const outcome = isImageAdvice(text) ? 'error' : 'success';
      playCue(outcome);
      vibrate(outcome);
      // The capture is over, so the answer may now show as 'speaking' (say → SPEECH_START).
      dispatch({ type: 'STATUS', status: 'idle' });
      logStudy('response.spoken', {
        requestId,
        ms: Math.round(performance.now() - t0),
        words: text.split(' ').length,
      });
      await say(text);
    } catch (err) {
      stopThinking();
      playCue('error');
      vibrate('error');
      if (err instanceof CameraError) {
        log.error('camera.error', { requestId, code: err.code });
        logStudy('error', { requestId, code: `camera_${err.code}` });
        dispatch({ type: 'STATUS', status: 'error' });
        await say(err.spoken);
        return;
      }
      const code = err instanceof DescribeError ? err.code : 'INTERNAL';
      log.error('app.error', { requestId, code, message: (err as Error).message });
      logStudy('error', { requestId, code });
      dispatch({ type: 'STATUS', status: 'error' });
      await say(formatError(code));
    }
  }, [say]);

  const onAction = useCallback(
    (a: AppAction) => {
      // Browsers only allow audio/speech after a user gesture: unlock on the first one.
      if (!unlocked.current) {
        unlockSpeech();
        unlockAudio();
        unlocked.current = true;
      }
      log.info('action', { type: a.type });
      const s = stateRef.current;

      switch (a.type) {
        case 'CAPTURE':
          void capture();
          break;
        case 'NEXT_MODE':
        case 'PREV_MODE': {
          const menu = a.type === 'NEXT_MODE' ? s.mode === 'read' : s.mode === 'describe';
          if (menu && !isStudyActive()) {
            if (isBusy(s)) void say(BUSY_MESSAGE);
            else setFeature('menu');
            break;
          }
          dispatch({ type: a.type });
          playCue('modeChange');
          vibrate('modeChange');
          const next = stepMode(s.mode, a.type === 'NEXT_MODE' ? 1 : -1);
          log.info('mode.change', { from: s.mode, to: next });
          const hint =
            next === 'read' ? ' Swipe right for All modes.' : ' Swipe left for All modes.';
          void say(MODE_LABELS[next] + (isStudyActive() ? '' : '.' + hint));
          break;
        }
        case 'TOGGLE_DETAIL': {
          // User study: the condition is set by the operator only (StudyBar), never by the participant.
          if (isStudyActive()) {
            void say('Description length is fixed for this session.');
            break;
          }
          dispatch({ type: 'TOGGLE_DETAIL' });
          // In the words of the current mode: "Short reading. Key facts only." in Read (Member 2).
          void say(DETAIL_LABELS[s.mode][s.detail === 'short' ? 'detailed' : 'short']);
          break;
        }
        case 'REPEAT_LAST':
          // screen: on the settings screen long-press repeats the option, not a description.
          logStudy('repeat', { screen: s.screen });
          void say(getLastSpoken() || s.lastMessage);
          break;
        case 'STOP_SPEAKING':
          stopSpeaking();
          break;
        case 'OPEN_SETTINGS':
          dispatch({ type: 'SCREEN', screen: 'settings' });
          playCue('settings');
          void say(settingsMenu.open());
          break;
        case 'CLOSE_SETTINGS':
          dispatch({ type: 'SCREEN', screen: 'main' });
          playCue('settings');
          void say(`Settings closed. ${MODE_LABELS[s.mode]}`);
          break;
        case 'SETTINGS_NEXT':
        case 'SETTINGS_PREV':
          vibrate('tick');
          void say(settingsMenu.move(a.type === 'SETTINGS_NEXT' ? 1 : -1));
          break;
        case 'SETTINGS_CHANGE': {
          const r = settingsMenu.change();
          if (r.kind === 'action') {
            // Replay tutorial (Member 3, onboarding.ts).
            dispatch({ type: 'SCREEN', screen: 'tutorial' });
            playCue('settings');
            void say(`${r.message} ${tutorial.start(currentSettings()).message}`);
            break;
          }
          // A new default length also applies to the current detail level (not during a study).
          if (r.settings.defaultDetail !== r.previous.defaultDetail && !isStudyActive())
            dispatch({ type: 'SET_DETAIL', detail: r.settings.defaultDetail });
          vibrate('tick');
          void say(r.message);
          break;
        }
        case 'TUTORIAL_INPUT': {
          // Practice only: the tutorial checks the gesture; nothing real happens (Member 3).
          const r = tutorial.input(a.gesture, currentSettings());
          if (r.event === 'next') {
            playCue('success');
            vibrate('success');
          } else if (r.event === 'retry') {
            playCue('error');
            vibrate('error');
          } else if (r.event === 'finish' || r.event === 'skip') {
            settingsMenu.setOnboarded(true);
            dispatch({ type: 'SCREEN', screen: 'main' });
          }
          const finished = r.event === 'finish' || r.event === 'skip';
          void say(
            r.message +
              (finished && !isStudyActive() ? ' Swipe left from Describe for All modes.' : ''),
          );
          break;
        }
        case 'EXPORT_LOGS':
          exportLogs();
          break;
      }
    },
    [capture, currentSettings, say, settingsMenu, tutorial],
  );

  const bind = useAppGestures(onAction, {
    screen: state.screen,
    singleTapMode: settings.singleTapMode,
    longPressMs: settings.longPressMs,
  });
  const debug = isDebugMode();
  // Without speech, captions are the only output left: shown even if turned off (Member 2).
  const [blocked, setBlocked] = useState(false);
  useEffect(() => watchSpeechBlocked(setBlocked), []);
  const noSpeech = !speechSupported() || blocked;

  // Operator switched the study condition: the app's description length follows it.
  const onStudyCondition = useCallback(
    (detail: Detail) => {
      dispatch({ type: 'SET_DETAIL', detail });
      void say(DETAIL_LABELS[stateRef.current.mode][detail]);
    },
    [say],
  );

  const available = state.screen === 'main' && !isBusy(state) && !isStudyActive();
  const closeFeature = () => {
    setFeature(null);
    void say(MODE_LABELS[state.mode]);
  };
  const openFeature = (id: FeatureId, target = '') => {
    if (id === 'shopping' && feature === 'shopping') return void say('Shopping is already open.');
    setFindTarget(target);
    setVisit((n) => n + 1);
    setFeature(id);
  };
  const chooseMode = (mode: Mode) => {
    setFeature(null);
    if (mode !== state.mode) {
      dispatch({ type: 'NEXT_MODE' }); // two modes: next is the other one
      log.info('mode.change', { from: state.mode, to: mode });
    }
    playCue('modeChange');
    void say(MODE_LABELS[mode]);
  };
  const runCommand = (command: VoiceCommand) => {
    const pad = currentPad();
    switch (command.type) {
      case 'find':
        return openFeature('find', command.target);
      case 'open':
        return openFeature(command.feature);
      case 'mode':
        return chooseMode(command.mode);
      case 'settings':
        setFeature(null);
        return onAction({ type: 'OPEN_SETTINGS' });
      case 'repeat':
        return onAction({ type: 'REPEAT_LAST' });
      case 'photo':
        if (!pad) return onAction({ type: 'CAPTURE' });
        if (!pad.photo) return void say('There is nothing to photograph on this screen.');
        return pad.photo();
      case 'cancel':
        return pad ? pad.back() : void say('Nothing to cancel.');
    }
  };
  /** One microphone session for the whole app. What was said is never logged. */
  const openMic = <T,>(
    kind: 'command' | 'name',
    parse: (spoken: string) => T | null,
    done: (result: ListenResult<T>) => void,
  ) => {
    stopSpeaking();
    playCue('settings');
    vibrate('tick');
    setListening(kind);
    const session = listen(parse, (result) => {
      if (listener.current !== session) return;
      listener.current = null;
      setListening(null);
      unlockAudio();
      restoreSpeechAfterMic();
      log.info('action', { type: 'VOICE', for: kind, result: result.kind });
      done(result);
    });
    listener.current = session;
    return session.cancel;
  };
  const startVoice = () => {
    if (listener.current || isStudyActive()) return;
    if (!voiceSupported()) return void say(VOICE_UNSUPPORTED);
    if (!voiceNoticeHeard()) return void say(`${VOICE_NOTICE} Choose voice again to start.`);
    openMic('command', parseCommand, (result) => {
      // The command runs against the screen as it is now, not as it was when listening began.
      if (result.kind === 'heard') runCommandRef.current(result.value);
      else void say(VOICE_PROBLEMS[result.kind]);
    });
  };
  const startName = (done: (result: ListenResult<string>) => void) => {
    if (listener.current) return () => {};
    return openMic('name', parseName, done);
  };
  const runCommandRef = useRef(runCommand);
  useEffect(() => {
    runCommandRef.current = runCommand;
    return bindVoice({ command: startVoice, name: startName });
  });
  useEffect(
    () => () => {
      const active = listener.current;
      listener.current = null;
      active?.cancel();
    },
    [],
  );
  const featureProps = { videoRef, say, settings, close: closeFeature };

  const waiting = state.screen === 'tutorial' && tutorial.state.phase === 'waiting';
  function begin(tutorialRequested: boolean) {
    setAudioMode('playback');
    unlockAudio();
    unlocked.current = true;
    if (tutorialRequested) {
      void say(tutorial.start(currentSettings()).message);
    } else {
      dispatch({ type: 'SCREEN', screen: 'main' });
      void say(
        'Welcome to Sightline. Describe mode. ' +
          tapWord(currentSettings()) +
          ' to describe. Swipe left for All modes.',
      );
    }
  }
  const isTutorialIntro =
    state.screen === 'tutorial' && tutorial.state.phase === 'running' && tutorial.state.step === 0;
  const hasBystanderNotice = isTutorialIntro && state.lastMessage.includes(BYSTANDER_NOTICE);
  const captionText = hasBystanderNotice
    ? state.lastMessage.replace(` ${BYSTANDER_NOTICE}`, '')
    : state.lastMessage;

  return (
    <div className={`app ${settings.highContrast ? 'theme-contrast' : ''}`}>
      <video ref={videoRef} className="camera" playsInline muted autoPlay aria-hidden="true" />
      {waiting ? (
        <div className="launch">
          <button
            className="launch-main"
            type="button"
            data-spoken-start
            onClick={() => begin(true)}
          >
            <span>Sightline</span>
            <strong>Tap to start the spoken tutorial</strong>
            <span>Swipe down during the tutorial to skip it.</span>
          </button>
          {settings.onboarded && (
            <button
              className="launch-direct"
              type="button"
              data-spoken-start
              onClick={() => begin(false)}
            >
              Start Describe with speech
            </button>
          )}
        </div>
      ) : (
        <div
          className={isTutorialIntro ? 'surface surface--tutorial-intro' : 'surface'}
          {...bind()}
          data-testid="surface"
        >
          {state.screen === 'settings' ? (
            <SettingsScreen settings={settings} index={settingsMenu.index} />
          ) : (
            (state.screen === 'tutorial' || settings.captions || noSpeech) && (
              <Captions
                paged={state.screen === 'main' && !isStudyActive()}
                size={settings.captionSize}
                text={captionText}
                note={hasBystanderNotice ? BYSTANDER_NOTICE : undefined}
                status={
                  (state.screen === 'tutorial'
                    ? tutorialStatus(tutorial.state)
                    : `${MODE_LABELS[state.mode]} · ${state.detail} · ${state.status}`) +
                  (noSpeech ? ' · no speech' : '')
                }
              />
            )
          )}
        </div>
      )}
      <Shopping
        guided={feature === 'shopping'}
        longPressMs={settings.longPressMs}
        compare={() => openFeature('compare')}
        videoRef={videoRef}
        large={settings.captionSize === 'xlarge'}
        say={say}
        onClose={() => {
          // Closed because a voice command opened another mode or settings: that one is talking now.
          if (state.screen === 'main' && (feature === null || feature === 'shopping'))
            closeFeature();
        }}
      />
      {available && (
        <nav aria-label="Camera controls" className="mode-bar">
          <button
            type="button"
            className="shop-open"
            aria-haspopup="dialog"
            onClick={() => {
              unlockSpeech();
              unlockAudio();
              unlocked.current = true;
              openFeature('menu');
            }}
          >
            All modes
          </button>
          <button
            type="button"
            className="shop-open"
            onClick={() => {
              unlockSpeech();
              unlockAudio();
              unlocked.current = true;
              startVoice();
            }}
          >
            Voice
          </button>
        </nav>
      )}
      {feature && feature !== 'shopping' && (
        <FeatureDialog
          key={visit}
          label={feature === 'menu' ? 'Modes' : feature}
          large={settings.captionSize === 'xlarge'}
          onClose={closeFeature}
        >
          {feature === 'menu' && (
            <ModesMenu
              say={say}
              settings={settings}
              open={openFeature}
              setMode={chooseMode}
              close={closeFeature}
            />
          )}
          {feature === 'appliance' && <Appliance {...featureProps} />}
          {feature === 'clothing' && <Clothing {...featureProps} />}
          {feature === 'labels' && <Labels {...featureProps} />}
          {feature === 'find' && <Find {...featureProps} initialTarget={findTarget} />}
          {feature === 'compare' && (
            <Compare
              videoRef={videoRef}
              say={say}
              longPressMs={settings.longPressMs}
              close={closeFeature}
            />
          )}
        </FeatureDialog>
      )}
      {listening && (
        <ListeningBanner
          hint={listening === 'name' ? 'Say the name.' : 'Say a command.'}
          cancel={() => listener.current?.cancel()}
        />
      )}
      {blocked && !listening && (
        <SpeechRecovery
          retry={() => {
            setAudioMode('playback');
            unlockAudio();
            void say(getLastSpoken() || state.lastMessage);
          }}
        />
      )}
      <StudyBar onCondition={onStudyCondition} />
      {debug && <DebugPanel />}
      <noscript>Sightline needs JavaScript.</noscript>
    </div>
  );
}

// A direct action can re-authorize speech if the browser blocks the automatic reply.
function SpeechRecovery({ retry }: { retry: () => void }) {
  // Native modal dialogs make controls outside the dialog inert.
  const host = document.querySelector('dialog[open]') ?? document.body;
  return createPortal(
    <button type="button" className="speech-retry" data-spoken-start onClick={retry}>
      Tap to restore speech and repeat
    </button>,
    host,
  );
}
