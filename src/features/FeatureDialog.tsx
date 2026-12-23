import { useEffect, useRef, type ReactNode } from 'react';
import './shopping/shopping.css';
import './features.css';

interface Props {
  label: string;
  large: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** Full-screen modal for a mode. The main screen's gestures are out of reach while it is open. */
export function FeatureDialog({ label, large, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={'shop shop-guided' + (large ? ' shop-large' : '')}
      aria-label={label}
      onClose={onClose}
    >
      {children}
    </dialog>
  );
}
