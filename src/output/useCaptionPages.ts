import { useLayoutEffect, useRef, useState } from 'react';

// Gesture surfaces disable native scrolling. Keep one line of overlap so long results
// remain readable without taking over the viewfinder or shrinking the user's text.
export function useCaptionPages(message: string) {
  const ref = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [last, setLast] = useState(false);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    function measure() {
      if (!node) return;
      node.scrollTop = 0;
      setLast(false);
      setOverflow(node.scrollHeight > node.clientHeight + 1);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [message]);
  function advance() {
    const node = ref.current;
    if (!node) return;
    const line = parseFloat(getComputedStyle(node).lineHeight);
    const step = Math.max(line, node.clientHeight - line);
    node.scrollTop = last ? 0 : node.scrollTop + step;
    setLast(node.scrollTop + node.clientHeight >= node.scrollHeight - 1);
  }
  return { ref, overflow, advance, action: last ? 'Start of text' : 'More text' };
}
