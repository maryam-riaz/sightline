import { useEffect, useRef } from 'react';

/**
 * Shown while the microphone is on. A popover, so it also appears above an open full-screen mode.
 * Touching anywhere cancels, and that touch does nothing else.
 */
export function ListeningBanner({ hint, cancel }: { hint: string; cancel: () => void }) {
  const banner = useRef<HTMLDivElement>(null);
  const cancelRef = useRef(cancel);
  useEffect(() => {
    cancelRef.current = cancel;
  });
  useEffect(() => {
    banner.current?.showPopover?.();
    const stop = (event: PointerEvent) => {
      event.stopPropagation();
      const swallow = (e: MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
      };
      document.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', swallow, { capture: true }), 700);
      cancelRef.current();
    };
    document.addEventListener('pointerdown', stop, { capture: true });
    return () => document.removeEventListener('pointerdown', stop, { capture: true });
  }, []);
  return (
    <div ref={banner} popover="manual" className="listening" role="status">
      <strong>Listening</strong>
      <span>{hint} Touch anywhere to cancel.</span>
    </div>
  );
}
