import { useCallback, useRef, useState } from 'react';

/** Tooltip state positioned relative to the chart root (px), set from an SVG hit target. */
export default function useTooltip() {
  const rootRef = useRef(null);
  const [tip, setTip] = useState(null);

  const show = useCallback((event, content) => {
    const box = rootRef.current?.getBoundingClientRect();
    if (!box) {
      return;
    }
    setTip({ x: event.clientX - box.left, y: event.clientY - box.top - 10, content });
  }, []);
  const hide = useCallback(() => setTip(null), []);

  return { rootRef, tip, show, hide };
}
