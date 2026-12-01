import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import '../../pages/admin/businessCard/businessCardPrint.css';

/** Off-screen print layout: front and/or back PNGs at 3.5 x 2 in. Prints once images are decoded. */
export default function BusinessCardPrintSheet({ images, onDone }) {
  useEffect(() => {
    let cancelled = false;
    // Print only after every image has loaded, otherwise pages come out blank.
    Promise.all(
      images.map((src) => {
        const img = new Image();
        img.src = src;
        return img.decode().catch(() => {});
      }),
    ).then(() => {
      if (!cancelled) {
        setTimeout(() => !cancelled && window.print(), 150);
      }
    });
    window.addEventListener('afterprint', onDone);
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', onDone);
    };
  }, [images, onDone]);

  return createPortal(
    <div className="bc-print-root" aria-hidden="true">
      {images.map((src, i) => (
        <div key={i} className="bc-print-page">
          <img src={src} alt="" />
        </div>
      ))}
    </div>,
    document.body,
  );
}
