import { forwardRef, memo, useMemo } from 'react';
import { Coins, MapPin, Phone, QrCode, Store } from 'lucide-react';
import { CARD, COLORS, DEFAULT_THEME, FONT, mix, svgToDataUri, wrapText } from '../../utils/businessCard';

const { navy, emerald, white, gray } = COLORS;
const B = CARD.bleed;
const SAFE = B + CARD.safe; // first safe coordinate from the canvas edge
const RIGHT = B + CARD.trimW - CARD.safe;
const BOTTOM = B + CARD.trimH - CARD.safe;

function Guides() {
  return (
    <g data-guide fill="none" strokeWidth="2" strokeDasharray="10 8">
      <rect x={B} y={B} width={CARD.trimW} height={CARD.trimH} stroke="#EF4444" />
      <rect x={SAFE} y={SAFE} width={CARD.trimW - CARD.safe * 2} height={CARD.trimH - CARD.safe * 2} stroke={emerald} />
    </g>
  );
}

function Logo({ id, cx, cy, r, logo, name, ring }) {
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <circle cx={cx} cy={cy} r={r - 8} />
        </clipPath>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={white} stroke={ring} strokeWidth="4" />
      {logo ? (
        <image href={logo} x={cx - r + 8} y={cy - r + 8} width={(r - 8) * 2} height={(r - 8) * 2} preserveAspectRatio="xMidYMid meet" clipPath={`url(#${id})`} />
      ) : (
        <text x={cx} y={cy + r * 0.3} textAnchor="middle" fontFamily={FONT} fontWeight="700" fontSize={r * 0.9} fill={navy}>
          {(name || '?').trim().charAt(0).toUpperCase()}
        </text>
      )}
    </g>
  );
}

function QrTile({ x, y, size, qrSvg }) {
  const qrHref = useMemo(() => (qrSvg ? svgToDataUri(qrSvg) : ''), [qrSvg]);
  return (
    <g>
      <rect x={x} y={y} width={size} height={size} rx="28" fill={white} />
      {qrSvg ? (
        <image href={qrHref} x={x + 22} y={y + 22} width={size - 44} height={size - 44} />
      ) : (
        <g>
          <rect x={x + 22} y={y + 22} width={size - 44} height={size - 44} rx="12" fill={gray} stroke="#CBD5E1" strokeWidth="3" strokeDasharray="12 8" />
          <text x={x + size / 2} y={y + size / 2 + 8} textAnchor="middle" fontFamily={FONT} fontSize="24" fill="#64748B">
            QR unavailable
          </text>
        </g>
      )}
    </g>
  );
}

/** Front face. Shop name is the focal point; the QR is the real table menu link. */
export const CardFront = memo(forwardRef(function CardFront({ shop, logo, qrSvg, guides, colors = DEFAULT_THEME.front }, ref) {
  const { bg, text } = colors;
  const nameLen = (shop.name || '').length;
  const nameSize = nameLen > 28 ? 48 : nameLen > 18 ? 56 : 66;
  const nameLines = wrapText(shop.name, Math.floor(600 / (nameSize * 0.56)), 2);
  const descLines = wrapText(shop.description, 38, 2);
  const tile = 330;
  const tileX = RIGHT - tile;
  const tileY = B + (CARD.trimH - tile) / 2 - 12;

  let y = SAFE + 130;
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${CARD.fullW} ${CARD.fullH}`} width="100%" role="img" aria-label="Business card front">
      <defs>
        <linearGradient id="bf-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={mix(bg, '#FFFFFF', 0.08)} />
          <stop offset="1" stopColor={bg} />
        </linearGradient>
        <radialGradient id="bf-glow" cx="0.85" cy="0.1" r="0.7">
          <stop offset="0" stopColor={emerald} stopOpacity="0.35" />
          <stop offset="1" stopColor={emerald} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={CARD.fullW} height={CARD.fullH} fill="url(#bf-bg)" />
      <rect width={CARD.fullW} height={CARD.fullH} fill="url(#bf-glow)" />
      <rect x="0" y={CARD.fullH - 14} width={CARD.fullW} height="14" fill={emerald} />

      <Logo id="bf-clip" cx={SAFE + 44} cy={SAFE + 44} r={44} logo={logo} name={shop.name} ring={emerald} />

      {nameLines.map((line, i) => (
        <text key={i} x={SAFE} y={(y += i === 0 ? 0 : nameSize * 1.1)} fontFamily={FONT} fontWeight="800" fontSize={nameSize} fill={text}>
          {line}
        </text>
      ))}
      {descLines.map((line, i) => (
        <text key={i} x={SAFE} y={(y += i === 0 ? 46 : 30)} fontFamily={FONT} fontSize="24" fill={text} fillOpacity="0.8">
          {line}
        </text>
      ))}

      <text x={SAFE} y={BOTTOM - 44} fontFamily={FONT} fontWeight="700" fontSize="34" fill={emerald} letterSpacing="1">
        Scan. Explore. Enjoy.
      </text>
      <g>
        <QrCode x={SAFE} y={BOTTOM - 28} size="26" color={text} strokeWidth="2" />
        <text x={SAFE + 36} y={BOTTOM - 7} fontFamily={FONT} fontSize="20" letterSpacing="3" fill={text} fillOpacity="0.65">
          SMART QR MENU
        </text>
      </g>

      <QrTile x={tileX} y={tileY} size={tile} qrSvg={qrSvg} />
      <text x={tileX + tile / 2} y={tileY + tile + 36} textAnchor="middle" fontFamily={FONT} fontWeight="600" fontSize="22" letterSpacing="2" fill={text} fillOpacity="0.65">
        SCAN FOR MENU
      </text>

      {guides && <Guides />}
    </svg>
  );
}));

/** Back face. Only fields that have a value are drawn. */
export const CardBack = memo(forwardRef(function CardBack({ shop, logo, guides, colors = DEFAULT_THEME.back }, ref) {
  const { bg, text } = colors;
  const descLines = wrapText(shop.description, 52, 2);
  const rows = [
    shop.address && { icon: MapPin, lines: wrapText(shop.address, 40, 2) },
    shop.phone && { icon: Phone, lines: [shop.phone] },
    shop.currency && { icon: Coins, lines: [`Currency: ${shop.currency}`] },
  ].filter(Boolean);
  const nameLines = wrapText(shop.name, 22, 1);

  let y = SAFE + 150;
  const descStart = y;
  y += descLines.length ? descLines.length * 30 + 20 : 0;
  const rowsTop = Math.max(y + 10, SAFE + 200);

  let ry = rowsTop;
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${CARD.fullW} ${CARD.fullH}`} width="100%" role="img" aria-label="Business card back">
      <rect width={CARD.fullW} height={CARD.fullH} fill={bg} />
      <rect width={B + 150} height={CARD.fullH} fill={text} />
      <rect x={B + 150} width="10" height={CARD.fullH} fill={emerald} />

      <Logo id="bb-clip" cx={B + 75} cy={B + CARD.trimH / 2 - 40} r={52} logo={logo} name={shop.name} ring={emerald} />
      <g transform={`translate(${B + 75} ${B + CARD.trimH / 2 + 60})`}>
        <QrCode x="-18" y="-18" size="36" color={emerald} strokeWidth="2" />
      </g>
      <text x={B + 75} y={B + CARD.trimH / 2 + 110} textAnchor="middle" fontFamily={FONT} fontSize="15" letterSpacing="2" fill={bg}>
        SMART QR
      </text>

      <g>
        <circle cx={B + 195 + 26} cy={SAFE + 40} r="26" fill={emerald} />
        <Store x={B + 195 + 13} y={SAFE + 27} size="26" color={white} strokeWidth="2.2" />
      </g>
      <text x={B + 195 + 70} y={SAFE + 52} fontFamily={FONT} fontWeight="800" fontSize="44" fill={text}>
        {nameLines[0]}
      </text>
      <text x={B + 195 + 70} y={SAFE + 92} fontFamily={FONT} fontWeight="600" fontSize="22" letterSpacing="2" fill={emerald}>
        SCAN. EXPLORE. ENJOY.
      </text>

      {descLines.map((line, i) => (
        <text key={i} x={B + 195} y={descStart + i * 30} fontFamily={FONT} fontSize="23" fill={text} fillOpacity="0.75">
          {line}
        </text>
      ))}

      {rows.map((row, i) => {
        const Icon = row.icon;
        const top = ry;
        ry += Math.max(1, row.lines.length) * 32 + 34;
        return (
          <g key={i}>
            <circle cx={B + 195 + 24} cy={top + 6} r="24" fill={text} />
            <Icon x={B + 195 + 12} y={top - 6} size="24" color={emerald} strokeWidth="2.2" />
            {row.lines.map((line, j) => (
              <text key={j} x={B + 195 + 64} y={top + 14 + j * 32} fontFamily={FONT} fontWeight="600" fontSize="28" fill={text}>
                {line}
              </text>
            ))}
          </g>
        );
      })}

      {guides && <Guides />}
    </svg>
  );
}));
