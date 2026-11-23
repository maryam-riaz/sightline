/**
 * Large, high-contrast captions of everything the app says.
 * For low-vision and hard-of-hearing users, and for observers during the study/demo.
 * Owner: Member 3.
 *
 * TODO (Member 3):
 *  [ ] font size from settings.captionSize
 *  [ ] keep it aria-hidden (the app speaks for itself; see DECISIONS.md, self-voicing)
 */
export function Captions({ text, status }: { text: string; status: string }) {
  return (
    <div className="captions" aria-hidden="true">
      <div className="captions__status">{status}</div>
      <div className="captions__text">{text}</div>
    </div>
  );
}
