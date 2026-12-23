import { useAppGestures } from '../../input/gestures';
import type { Say } from '../../output/say';

interface Props {
  title: string;
  label: string;
  message: string;
  say: Say;
  longPressMs: number;
  /** Only for screens whose instructions follow the setting: here a double tap would act twice. */
  singleTapMode?: boolean;
  move?: (step: 1 | -1) => void;
  select: () => void;
  back: () => void;
  review?: () => void;
}

// One touch surface, including the text. Native activation supports keyboards and
// assistive technology. Pointer clicks are handled only by the recognizer.
export function GesturePad({
  title,
  label,
  message,
  say,
  longPressMs,
  singleTapMode = false,
  move,
  select,
  back,
  review,
}: Props) {
  const bind = useAppGestures(
    (action) => {
      switch (action.type) {
        case 'NEXT_MODE':
          move?.(1);
          break;
        case 'PREV_MODE':
          move?.(-1);
          break;
        case 'CAPTURE':
          select();
          break;
        case 'STOP_SPEAKING':
          back();
          break;
        case 'REPEAT_LAST':
          void say(message);
          break;
        case 'OPEN_SETTINGS':
          review?.();
          break;
      }
    },
    { screen: 'main', singleTapMode, longPressMs },
  );

  return (
    <button
      type="button"
      className="shop-pad"
      {...bind()}
      autoFocus
      aria-label={label}
      aria-describedby="shop-instructions"
      onClick={(event) => {
        if (event.detail === 0) select();
      }}
      onKeyDown={(event) => {
        switch (event.key) {
          case 'ArrowRight':
            move?.(1);
            break;
          case 'ArrowLeft':
            move?.(-1);
            break;
          case 'ArrowDown':
            back();
            break;
          case 'ArrowUp':
            review?.();
            break;
          default:
            return;
        }
        event.preventDefault();
      }}
    >
      <span>{title}</span>
      <strong>{label}</strong>
      <span id="shop-instructions" aria-live="polite">
        {message}
      </span>
    </button>
  );
}
