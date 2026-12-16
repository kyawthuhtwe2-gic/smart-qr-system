import { useEffect, useMemo, useState } from 'react';
import { Package, SearchX, Star } from 'lucide-react';
import { matchesSearch } from '../../utils/format';
import { menuThemeProps } from '../../utils/menuTheme';
import MenuHeader from './MenuHeader';
import MenuSearch from './MenuSearch';
import CategoryNav from './CategoryNav';
import ItemCard from './ItemCard';
import '../../styles/publicMenu.css';

/**
 * Customer menu body in the saved design. Used by the public page and by the admin
 * Customize preview (`preview` disables scroll tracking so it stays inside its frame).
 */
export default function MenuView({ shop, table, categories, theme, preview = false }) {
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState(null);
  const { className, style } = menuThemeProps(theme);
  const design = theme?.design || 'grid';

  const searching = search.trim() !== '';

  const visibleCategories = useMemo(
    () =>
      categories
        .map((category) => ({ ...category, items: category.items.filter((item) => matchesSearch(item, search)) }))
        .filter((category) => category.items.length > 0),
    [categories, search],
  );

  const featured = useMemo(() => categories.flatMap((c) => c.items).filter((item) => item.is_featured), [categories]);

  // Highlight the category currently at the top while scrolling.
  useEffect(() => {
    if (preview || searching || visibleCategories.length === 0) {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((entry) => entry.isIntersecting);
        if (hit) {
          setActiveId(Number(hit.target.dataset.categoryId));
        }
      },
      { rootMargin: '-120px 0px -70% 0px' },
    );
    document.querySelectorAll('[data-category-id]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [visibleCategories, searching, preview]);

  const scrollToCategory = (id) => {
    setActiveId(id);
    if (!preview) {
      document.getElementById(`category-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    // Preview: items are sample data, nothing to jump to.
  };

  return (
    <div className={`pm-root ${className}`} style={style}>
    <div className="pm-page">
      <MenuHeader shop={shop} />

      <div className="pm-sticky">
        <MenuSearch value={search} onChange={setSearch} />
        {!searching && categories.length > 0 && <CategoryNav categories={categories} activeId={activeId ?? categories[0].id} onSelect={scrollToCategory} />}
      </div>

      <main className="pm-main">
        {!searching && featured.length > 0 && (
          <section className="pm-section" aria-labelledby="featured-title">
            <h2 id="featured-title" className="pm-section-title">
              <Star size={20} className="text-warning" aria-hidden="true" />
              Recommended
            </h2>
            <div className="pm-grid">
              {featured.map((item) => (
                <ItemCard key={`featured-${item.id}`} item={item} currency={shop.currency} design={design} />
              ))}
            </div>
          </section>
        )}

        {visibleCategories.map((category) => (
          <section key={category.id} id={preview ? undefined : `category-${category.id}`} data-category-id={category.id} className="pm-section" aria-labelledby={`category-title-${category.id}`}>
            <h2 id={`category-title-${category.id}`} className="pm-section-title">
              {category.name}
            </h2>
            <div className="pm-grid">
              {category.items.map((item) => (
                <ItemCard key={item.id} item={item} currency={shop.currency} design={design} />
              ))}
            </div>
          </section>
        ))}

        {visibleCategories.length === 0 && (
          <div className="text-center text-secondary py-5">
            {searching ? <SearchX size={36} className="mb-2" aria-hidden="true" /> : <Package size={36} className="mb-2" aria-hidden="true" />}
            <p className="mb-0">{searching ? `No items match "${search.trim()}".` : 'Items are being updated. Please check back soon.'}</p>
          </div>
        )}
      </main>
    </div>
    </div>
  );
}
