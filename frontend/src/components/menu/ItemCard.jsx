import { memo, useState } from 'react';
import { Star, Package } from 'lucide-react';
import { formatPrice } from '../../utils/format';

function ItemCard({ item, currency, design = 'grid' }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = item.image_url && !imageFailed;
  const overlayPrice = design === 'showcase' || design === 'editorial';
  const price = formatPrice(item.price, currency);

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
