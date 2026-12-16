import { memo, useEffect, useState } from 'react';
import { Star, Package, X } from 'lucide-react';
import { formatPrice } from '../../utils/format';

function ItemCard({ item, currency, design = 'grid' }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const showImage = item.image_url && !imageFailed;
  const overlayPrice = design === 'showcase' || design === 'editorial';
  const price = formatPrice(item.price, currency);

  useEffect(() => {
    if (!detailsOpen) {
      return undefined;
    }
    const handleEscape = (event) => event.key === 'Escape' && setDetailsOpen(false);
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [detailsOpen]);

  if (design === 'gallery') {
    return (
      <>
        <article className="pm-card pm-gallery-card">
          <button type="button" className="pm-gallery-button" onClick={() => setDetailsOpen(true)} aria-label={`View ${item.name} details`}>
            <div className="pm-card-media">
              {showImage ? (
                <img src={item.image_url} alt={item.name} className="pm-card-img" loading="lazy" onError={() => setImageFailed(true)} />
              ) : (
                <div className="pm-card-img pm-card-img-empty" aria-hidden="true">
                  <Package size={32} />
                </div>
              )}
            </div>
            <span className="pm-gallery-hover">
              <strong>{item.name}</strong>
              <span>{price}</span>
            </span>
          </button>
        </article>

        {detailsOpen && (
          <div className="modal d-block pm-item-modal" role="dialog" aria-modal="true" aria-labelledby={`item-title-${item.id}`} onMouseDown={(event) => event.target === event.currentTarget && setDetailsOpen(false)}>
            <div className="modal-dialog modal-dialog-centered modal-lg">
              <div className="modal-content pm-item-modal-content">
                <button type="button" className="pm-item-modal-close" onClick={() => setDetailsOpen(false)} aria-label="Close item details">
                  <X size={20} aria-hidden="true" />
                </button>
                {showImage ? (
                  <img src={item.image_url} alt={item.name} className="pm-item-modal-image" />
                ) : (
                  <div className="pm-item-modal-image pm-item-modal-empty" aria-hidden="true"><Package size={52} /></div>
                )}
                <div className="pm-item-modal-body">
                  <div className="pm-item-modal-head">
                    <h2 id={`item-title-${item.id}`} className="pm-item-modal-title">{item.name}</h2>
                    <span className="pm-item-modal-price">{price}</span>
                  </div>
                  {item.is_featured && (
                    <span className="pm-featured">
                      <Star size={12} aria-hidden="true" />
                      Recommended
                    </span>
                  )}
                  {item.description && <p className="pm-item-modal-text">{item.description}</p>}
                </div>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <article className="pm-card">
      <div className="pm-card-media">
        {showImage ? (
          <img src={item.image_url} alt={item.name} className="pm-card-img" loading="lazy" onError={() => setImageFailed(true)} />
        ) : (
          <div className="pm-card-img pm-card-img-empty" aria-hidden="true">
            <Package size={28} />
          </div>
        )}
        {overlayPrice && <span className="pm-price pm-price-badge">{price}</span>}
      </div>
      <div className="pm-card-body">
        <div className="pm-card-head">
          <h3 className="pm-card-title">{item.name}</h3>
          {!overlayPrice && <span className="pm-price">{price}</span>}
        </div>
        {item.is_featured && (
          <span className="pm-featured">
            <Star size={12} aria-hidden="true" />
            Recommended
          </span>
        )}
        {item.description && <p className="pm-card-text">{item.description}</p>}
      </div>
    </article>
  );
}

export default memo(ItemCard);
