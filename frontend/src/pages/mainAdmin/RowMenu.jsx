import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ellipsis } from 'lucide-react';
import IconButton from '../../components/common/IconButton';

/** "More actions" icon button with a popup list. Rendered in a portal so table scroll containers never clip it. */
export default function RowMenu({ label, items }) {
  const [pos, setPos] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!pos) {
      return undefined;
    }
    const close = () => setPos(null);
    const onDown = (e) => {
      if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) {
        close();
      }
    };
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [pos]);

  const toggle = () => {
    if (pos) {
      setPos(null);
      return;
    }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setPos({ right: window.innerWidth - rect.right, ...(below < 260 ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) });
    }
  };

  return (
    <>
      <span ref={buttonRef} className="d-inline-flex">
        <IconButton icon={Ellipsis} label={label} variant="outline-secondary" aria-haspopup="menu" aria-expanded={Boolean(pos)} onClick={toggle} />
      </span>
      {pos &&
        createPortal(
          <div ref={menuRef} className="dropdown-menu show shadow" role="menu" style={{ position: 'fixed', zIndex: 1080, ...pos }}>
            {items.map(({ label: text, icon: Icon, onClick, danger, hidden }) =>
              hidden ? null : (
                <button
                  key={text}
                  type="button"
                  role="menuitem"
                  className={`dropdown-item d-flex align-items-center gap-2${danger ? ' text-danger' : ''}`}
                  onClick={() => {
                    setPos(null);
                    onClick();
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  {text}
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
