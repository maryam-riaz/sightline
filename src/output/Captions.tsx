/**
 * Large, high-contrast captions of everything the app says.
 * For low-vision and hard-of-hearing users, and for observers during the study/demo.
 * Owner: Member 3.
 *
 * Size comes from settings.captionSize. aria-hidden: the app speaks for itself
 * (DECISIONS.md, self-voicing).
 */
import { useCaptionPages } from './useCaptionPages';
import type { Settings } from '../settings/settings';

export function Captions({
  text,
  note,
  status,
  paged = false,
  size = 'large',
}: {
  text: string;
  note?: string;
  status: string;
  paged?: boolean;
  size?: Settings['captionSize'];
}) {
  const { ref, overflow, action: pageAction, advance } = useCaptionPages(text);
  return (
    <div className={`captions captions--${size} ${paged ? 'captions--live' : ''}`}>
      <div className="captions__status" aria-hidden="true">
        {status}
      </div>
      <span ref={ref} className="captions__text" aria-hidden="true">
        {text}
      </span>
      {paged && overflow && (
        <button
          className="caption-next"
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={advance}
        >
          {pageAction}
        </button>
      )}
      {note && (
        <p aria-hidden="true" className="captions__note">
          {note}
        </p>
      )}
    </div>
  );
}
