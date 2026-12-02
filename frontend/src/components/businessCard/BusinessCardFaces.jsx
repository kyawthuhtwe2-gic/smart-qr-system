import { forwardRef, memo, useMemo } from 'react';
import { Coins, MapPin, Phone } from 'lucide-react';
import { CARD, COLORS, DEFAULT_THEME, FONT, svgToDataUri, wrapText } from '../../utils/businessCard';

const { white, gray } = COLORS;
const B = CARD.bleed;
const SAFE = B + CARD.safe; // first safe coordinate from the canvas edge
const RIGHT = B + CARD.trimW - CARD.safe;
const BOTTOM = B + CARD.trimH - CARD.safe;
const MID_Y = B + CARD.trimH / 2;

function Guides() {
  return (
    <g data-guide fill="none" strokeWidth="2" strokeDasharray="10 8">
      <rect x={B} y={B} width={CARD.trimW} height={CARD.trimH} stroke="#EF4444" />
      <rect x={SAFE} y={SAFE} width={CARD.trimW - CARD.safe * 2} height={CARD.trimH - CARD.safe * 2} stroke={COLORS.emerald} />
    </g>
  );
}

/** Where on the arc each contact icon sits, by how many rows exist (degrees from 3 o'clock). */
const ARC_ANGLES = { 1: [0], 2: [-18, 18], 3: [-32, 0, 32] };
const polar = (cx, cy, r, deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];

/** Front face. Light name strip on the left, dark panel with the real table QR and contact icons on the right. */
export const CardFront = memo(forwardRef(function CardFront({ shop, qrSvg, guides, colors = DEFAULT_THEME.front }, ref) {
  const { bg, text } = colors;
  const qrHref = useMemo(() => (qrSvg ? svgToDataUri(qrSvg) : ''), [qrSvg]);

  const stripW = B + 300;
  const nameLines = wrapText(shop.name, 14, 2);
  const descLines = wrapText(shop.description, 26, 1);
  const lineGap = 66;
  const blockH = (nameLines.length - 1) * lineGap + (descLines.length ? 54 : 0);
  const firstY = -blockH / 2 + 18;

  const cx = stripW + 215;
  const r = 170;
  const arcR = r + 48;
  const rows = [
    shop.phone && { icon: Phone, lines: [shop.phone] },
    shop.currency && { icon: Coins, lines: [`Currency: ${shop.currency}`] },
    shop.address && { icon: MapPin, lines: wrapText(shop.address, 24, 2) },
  ].filter(Boolean);
  const angles = ARC_ANGLES[rows.length] || [];
  const [arcX1, arcY1] = polar(cx, MID_Y, arcR, -50);
  const [arcX2, arcY2] = polar(cx, MID_Y, arcR, 50);

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${CARD.fullW} ${CARD.fullH}`} width="100%" role="img" aria-label="Business card front">
      <rect width={CARD.fullW} height={CARD.fullH} fill={bg} />
      <rect width={stripW} height={CARD.fullH} fill={text} />

      <g transform={`translate(${stripW / 2} ${MID_Y}) rotate(-90)`} textAnchor="middle" fill={bg} fontFamily={FONT}>
        {nameLines.map((line, i) => (
          <text key={i} x="0" y={firstY + i * lineGap} fontSize="58" fontWeight={i === 0 ? '800' : '300'} letterSpacing={i === 0 ? '3' : '8'}>
            {line.toUpperCase()}
          </text>
        ))}
        {descLines.map((line, i) => (
          <text key={`d${i}`} x="0" y={firstY + (nameLines.length - 1) * lineGap + 54} fontSize="22" letterSpacing="3" fillOpacity="0.8">
            {line}
          </text>
        ))}
      </g>

      <circle cx={cx} cy={MID_Y} r={r} fill={white} />
      {qrSvg ? (
        <image href={qrHref} x={cx - 120} y={MID_Y - 120} width="240" height="240" />
      ) : (
        <text x={cx} y={MID_Y + 8} textAnchor="middle" fontFamily={FONT} fontSize="24" fill="#64748B">
          QR unavailable
        </text>
      )}

      {rows.length > 0 && (
        <g>
          <path d={`M ${arcX1} ${arcY1} A ${arcR} ${arcR} 0 0 1 ${arcX2} ${arcY2}`} fill="none" stroke={text} strokeWidth="4" />
          <circle cx={arcX1} cy={arcY1} r="8" fill={text} />
          <circle cx={arcX2} cy={arcY2} r="8" fill={text} />
          {rows.map((row, i) => {
            const Icon = row.icon;
            const [ix, iy] = polar(cx, MID_Y, arcR, angles[i]);
            return (
              <g key={i}>
                <circle cx={ix} cy={iy} r="30" fill={text} />
                <Icon x={ix - 15} y={iy - 15} size="30" color={bg} strokeWidth="2.2" />
                {row.lines.map((line, j) => (
                  <text key={j} x={ix + 46} y={iy + 8 + (j - (row.lines.length - 1) / 2) * 30} fontFamily={FONT} fontSize="24" fill={text} fillOpacity="0.92">
                    {line}
                  </text>
                ))}
              </g>
            );
          })}
        </g>
      )}

      {guides && <Guides />}
    </svg>
  );
}));

/** Back face. Centered logo circle with the shop name, and a footer line. */
export const CardBack = memo(forwardRef(function CardBack({ shop, logo, guides, colors = DEFAULT_THEME.back }, ref) {
  const { bg, text } = colors;
  const cx = CARD.fullW / 2;
  const cy = MID_Y - 30;
  const r = 185;
  const nameLines = wrapText(shop.name, 18, 1);
  const subLines = wrapText(shop.description, 30, 1);
  const footer = String(shop.name || '').trim().toUpperCase();
  const [firstWord, ...restWords] = footer.split(/\s+/);

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${CARD.fullW} ${CARD.fullH}`} width="100%" role="img" aria-label="Business card back">
      <rect width={CARD.fullW} height={CARD.fullH} fill={bg} />
      <circle cx={cx} cy={cy} r={r} fill={text} />

      {logo ? (
        <image href={logo} x={cx - 90} y={cy - 130} width="180" height="150" preserveAspectRatio="xMidYMid meet" />
      ) : (
        <text x={cx} y={cy - 20} textAnchor="middle" fontFamily={FONT} fontWeight="800" fontSize="120" fill={bg}>
          {(shop.name || '?').trim().charAt(0).toUpperCase()}
        </text>
      )}
      <text x={cx} y={cy + 72} textAnchor="middle" fontFamily={FONT} fontWeight="800" fontSize="38" fill={bg}>
        {nameLines[0]}
      </text>
      {subLines[0] && (
        <text x={cx} y={cy + 110} textAnchor="middle" fontFamily={FONT} fontSize="22" letterSpacing="2" fill={bg} fillOpacity="0.75">
          {subLines[0]}
        </text>
      )}

      {footer && (
        <text x={cx} y={BOTTOM - 6} textAnchor="middle" fontFamily={FONT} fontSize="24" letterSpacing="2" fill={text} fillOpacity="0.9">
          <tspan fontStyle="italic" fontWeight="700">{'// '}</tspan>
          <tspan fontWeight="800">{firstWord}</tspan>
          {restWords.length > 0 && <tspan>{` ${restWords.join(' ')}`}</tspan>}
          <tspan fontStyle="italic" fontWeight="700">{' //'}</tspan>
        </text>
      )}

      {guides && <Guides />}
    </svg>
  );
}));
