import { useEffect, useState } from 'react';

/**
 * Logo image with a safe fallback: if `src` is empty or fails to load, renders `fallback` instead
 * of a broken-image icon. Retries when `src` changes (for example after a new upload).
 */
export default function LogoImage({ src, alt = '', className, fallback = null }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return fallback;
  }
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}
