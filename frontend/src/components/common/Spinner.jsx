import { LoaderCircle } from 'lucide-react';

export default function Spinner({ fullPage = false, label = 'Loading' }) {
  const spinner = (
    <span className="d-inline-flex align-items-center gap-2 text-primary" role="status">
      <LoaderCircle size={fullPage ? 32 : 22} className="spin" aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </span>
  );
  if (!fullPage) {
    return spinner;
  }
  return <div className="d-flex justify-content-center align-items-center vh-100">{spinner}</div>;
}

/**
 * Loading block centered on both axes of its container.
 * `page` fills the admin content area (use when the whole page is loading); default suits cards, tables and dialogs.
 */
export function LoadingBlock({ page = false }) {
  return (
    <div className={`loading-block${page ? ' loading-block-page' : ''}`}>
      <Spinner />
    </div>
  );
}
