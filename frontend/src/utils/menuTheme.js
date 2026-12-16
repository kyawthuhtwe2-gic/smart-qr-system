export const DESIGNS = [
  { value: 'grid', label: 'Modern Grid', text: 'Responsive card grid with image, name, price and description.' },
  { value: 'list', label: 'List View', text: 'Vertical list with small images and compact details.' },
  { value: 'table', label: 'Table Format', text: 'Clean item, description and price columns for easy scanning.' },
  { value: 'gallery', label: 'Image Gallery', text: 'Image-only cards with item details on hover or in a popup.' },
  { value: 'showcase', label: 'Modern Showcase', text: 'Large images, bold typography and stylish cards.' },
  { value: 'editorial', label: 'Editorial', text: 'Magazine-style featured items with large imagery and split layouts.' },
];

export const FONTS = [
  { value: 'system', label: 'System (clean)', stack: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif" },
  { value: 'serif', label: 'Serif (classic)', stack: "Georgia, 'Times New Roman', serif" },
  { value: 'rounded', label: 'Rounded (friendly)', stack: "ui-rounded, 'Nunito', 'Trebuchet MS', 'Segoe UI', sans-serif" },
  { value: 'mono', label: 'Mono (technical)', stack: "ui-monospace, 'Cascadia Code', Consolas, monospace" },
];

export const CARD_STYLES = [
  { value: 'flat', label: 'Flat' },
  { value: 'bordered', label: 'Bordered' },
  { value: 'elevated', label: 'Elevated (shadow)' },
];

export const DEFAULT_THEME = {
  design: 'grid',
  primary_color: '#4f46e5',
  background_color: '#f8fafc',
  font: 'system',
  card_style: 'elevated',
};

function parseHex(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) {
    return null;
  }
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]) {
  const channel = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * Class names + CSS variables for the customer menu root element.
 * Custom colors only apply in light mode (see publicMenu.css), so the dark toggle stays readable.
 */
export function menuThemeProps(theme) {
  const t = { ...DEFAULT_THEME, ...(theme || {}) };
  const primary = parseHex(t.primary_color) || parseHex(DEFAULT_THEME.primary_color);
  const background = parseHex(t.background_color) || parseHex(DEFAULT_THEME.background_color);
  const darkBackground = luminance(background) < 0.4;
  const font = FONTS.find((f) => f.value === t.font) || FONTS[0];

  return {
    className: `pm-design-${t.design} pm-card-${t.card_style} pm-custom${darkBackground ? ' pm-custom-dark' : ''}`,
    style: {
      '--pm-font': font.stack,
      '--pm-primary': t.primary_color,
      '--pm-primary-rgb': primary.join(', '),
      '--pm-on-primary': luminance(primary) > 0.45 ? '#0f172a' : '#ffffff',
      '--pm-bg': t.background_color,
    },
  };
}

const THEME_EVENT = 'menu-theme-updated';

/** Tell other open previews (Settings > Profile) that the menu theme was saved. */
export const notifyMenuThemeUpdated = (theme) => window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));

/** Subscribe to saved-theme changes. Returns the unsubscribe function. */
export const onMenuThemeUpdated = (handler) => {
  const listener = (event) => handler(event.detail);
  window.addEventListener(THEME_EVENT, listener);
  return () => window.removeEventListener(THEME_EVENT, listener);
};
