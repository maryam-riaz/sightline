/**
 * Large, high-contrast captions of everything the app says.
 * For low-vision and hard-of-hearing users, and for observers during the study/demo.
 * Owner: Member 3.
 *
 * Size comes from settings.captionSize. aria-hidden: the app speaks for itself
 * (DECISIONS.md, self-voicing).
 */
import type { Settings } from '../settings/settings';

export function Captions({
  text,
  note,
  status,
  size = 'large',
}: {
  text: string;
  note?: string;
  status: string;
  size?: Settings['captionSize'];
}) {
  return (
    <div className={`captions captions--${size}`} aria-hidden="true">
      <div className="captions__status">{status}</div>
      <div className="captions__text">{text}</div>
      {note && <p className="captions__note">{note}</p>}
    </div>
  );
}
