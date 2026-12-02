/** Print geometry at 300 DPI: 3.5 x 2 in trim + 0.125 in bleed on every side. */
export const CARD = {
  trimW: 1050,
  trimH: 600,
  bleed: 38, // 0.125 in * 300 DPI = 37.5
  get fullW() {
    return this.trimW + this.bleed * 2;
  },
  get fullH() {
    return this.trimH + this.bleed * 2;
  },
  safe: 38, // safe margin inside the trim line
};

export const COLORS = { navy: '#0F172A', emerald: '#10B981', white: '#FFFFFF', gray: '#F1F5F9', charcoal: '#3F3F41' };

/** Default card colors per face. Users can override bg + text. */
export const DEFAULT_THEME = {
  front: { bg: COLORS.charcoal, text: COLORS.white },
  back: { bg: COLORS.charcoal, text: COLORS.white },
};

/** Blend hex color `a` toward `b` by t (0..1). */
export function mix(a, b, t) {
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

/** Greedy word wrap by character count. Clamps to maxLines and adds an ellipsis when cut. */
export function wrapText(text, maxChars, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  let cut = false;
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
    if (lines.length === maxLines) {
      cut = true;
      break;
    }
  }
  if (!cut && current) {
    lines.push(current);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    cut = true;
  }
  if (cut && lines.length) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = `${last.slice(0, Math.max(1, maxChars - 1)).replace(/[\s,.;:-]+$/, '')}…`;
  }
  return lines;
}

export const svgToDataUri = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function blobToDataUri(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Fetch an image and return a data URI so the exported canvas is never tainted. */
export async function imageToDataUri(url) {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) {
    throw new Error(`Logo request failed (${res.status})`);
  }
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Rasterise a card <svg> element to a PNG blob at its full (bleed) size; optionally crop to trim. */
export async function svgElementToPng(svgEl, { withBleed = true } = {}) {
  const clone = svgEl.cloneNode(true);
  clone.querySelectorAll('[data-guide]').forEach((n) => n.remove());
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', CARD.fullW);
  clone.setAttribute('height', CARD.fullH);

  const markup = new XMLSerializer().serializeToString(clone);
  const img = new Image();
  img.decoding = 'sync';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error('Could not render the card image.'));
    img.src = svgToDataUri(markup);
  });

  const w = withBleed ? CARD.fullW : CARD.trimW;
  const h = withBleed ? CARD.fullH : CARD.trimH;
  const off = withBleed ? 0 : CARD.bleed;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(img, -off, -off, CARD.fullW, CARD.fullH);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))), 'image/png'),
  );
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function cardFilename(shopName, side) {
  const slug = String(shopName || '')
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'Business-Card'}-${side}.png`;
}
