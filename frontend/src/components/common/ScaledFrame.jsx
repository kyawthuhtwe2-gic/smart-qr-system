import { useLayoutEffect, useRef, useState } from 'react';
import '../../styles/customize.css';

export const VIEWPORTS = [
  // Mobile = iPhone 14/15 logical size (19.5:9). Tablet = iPad portrait (4:3). Desktop = 16:10 laptop.
  // maxScale caps on-screen size so each device fits the screen (mobile ~254x549, tablet ~461x614).
  { value: 'mobile', label: 'Mobile', width: 390, height: 844, maxScale: 0.65 },
  { value: 'tablet', label: 'Tablet', width: 768, height: 1024, maxScale: 0.6 },
  { value: 'desktop', label: 'Desktop', width: 1100, height: 700, maxScale: 1 },
];

/** Fixed-size device frame (real screen ratio), scaled down to fit its container (never up). Content scrolls inside. */
export default function ScaledFrame({ width, height, maxScale = 1, device, children }) {
  const wrapRef = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const measure = () => {
      const available = wrapRef.current ? wrapRef.current.clientWidth : width;
      const next = Math.min(maxScale, available / width);
      setScale((prev) => (Math.abs(prev - next) < 0.005 ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrapRef.current);
    return () => observer.disconnect();
  }, [width, maxScale]);

  return (
    <div ref={wrapRef} className="cz-scale-wrap">
      <div className="cz-scale-box" style={{ width: width * scale, height: height * scale }}>
        <div className={`cz-frame cz-frame--${device}`} style={{ width, height, '--cz-h': `${height}px`, transform: `scale(${scale})` }}>
          {children}
        </div>
      </div>
    </div>
  );
}
