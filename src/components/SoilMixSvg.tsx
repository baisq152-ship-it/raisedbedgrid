import { SOIL_RECIPES, type SoilMixResult } from '../core/soil-mix';
import type { UnitSystem } from '../lib/unit-store';
import {
  formatBagSize,
  formatBulkSoilVolume,
  formatDimensionFeetInches,
  formatInches,
  formatVolumeSoil,
  formatWeightLbs,
} from '../core/units';

interface SoilMixSvgProps {
  result: SoilMixResult;
  unit: UnitSystem;
}

const VIEW_W = 920;
const VIEW_H = 560;
const RULER_SIZE = 22;

export default function SoilMixSvg({ result, unit }: SoilMixSvgProps) {
  const {
    input,
    usableSoilDepthIn,
    fillerVolumeCuFt,
    totalWithSettlingCuFt,
    retailBagCount,
    bulkDeliveryRecommended,
    estimatedWetWeightLbs,
    ingredients,
  } = result;

  // Cross-section box (x: 112..498, y: 120..440)
  const boxX = 118;
  const boxBottomY = 442;
  const boxW = 376;
  const maxBoxH = 300;
  const pxPerIn = Math.min(maxBoxH / 36, 12);
  const bedH = Math.max(110, Math.min(maxBoxH, input.heightIn * pxPerIn));
  const boxTopY = boxBottomY - bedH;
  const isMetalWall = input.wallThicknessIn <= 0.25;
  const wallPx = isMetalWall ? 7 : 14;
  const innerX = boxX + wallPx;
  const innerW = boxW - 2 * wallPx;

  const headspacePx = (input.topHeadspaceIn / input.heightIn) * bedH;
  const fillerPx = (input.bottomFillerIn / input.heightIn) * bedH;
  const soilAreaTop = boxTopY + headspacePx;
  const soilAreaH = Math.max(24, bedH - headspacePx - fillerPx);

  // Build stacked soil layers
  let layerCursorY = soilAreaTop;
  const layers = ingredients.map((ing) => {
    const h = (ing.ratioPct / 100) * soilAreaH;
    const y = layerCursorY;
    layerCursorY += h;
    return { ...ing, y, h };
  });

  // Rulers
  const topTicks: { x: number; len: number }[] = [];
  for (let x = RULER_SIZE; x <= VIEW_W; x += 8) {
    const idx = Math.round((x - RULER_SIZE) / 8);
    topTicks.push({ x, len: idx % 8 === 0 ? 11 : idx % 4 === 0 ? 7 : 4 });
  }
  const leftTicks: { y: number; len: number }[] = [];
  for (let y = RULER_SIZE; y <= VIEW_H; y += 8) {
    const idx = Math.round((y - RULER_SIZE) / 8);
    leftTicks.push({ y, len: idx % 8 === 0 ? 11 : idx % 4 === 0 ? 7 : 4 });
  }

  return (
    <svg
      data-testid="soil-mix-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={`Soil cutaway schematic for ${input.bedCount} raised bed(s) requiring ${formatVolumeSoil(totalWithSettlingCuFt, unit)}`}
      className="w-full h-auto block select-none"
    >
      <defs>
        <pattern id="sm-grid-minor" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#EAE6DD" strokeWidth="0.7" />
        </pattern>
        <pattern id="sm-grid-major" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="url(#sm-grid-minor)" />
          <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#DFD9CD" strokeWidth="1" />
        </pattern>
        <pattern id="sm-hugel-hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="12" stroke="#8C6E4D" strokeWidth="2.5" opacity="0.45" />
        </pattern>
      </defs>

      <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="#FFFFFF" />
      <rect
        x={RULER_SIZE}
        y={RULER_SIZE}
        width={VIEW_W - RULER_SIZE}
        height={VIEW_H - RULER_SIZE}
        fill="url(#sm-grid-major)"
      />

      {/* Rulers */}
      <rect x="0" y="0" width={VIEW_W} height={RULER_SIZE} fill="#FAF9F5" />
      <rect x="0" y="0" width={RULER_SIZE} height={VIEW_H} fill="#FAF9F5" />
      <line x1={RULER_SIZE} y1={RULER_SIZE} x2={VIEW_W} y2={RULER_SIZE} stroke="#B8B1A3" strokeWidth="1" />
      <line x1={RULER_SIZE} y1={RULER_SIZE} x2={RULER_SIZE} y2={VIEW_H} stroke="#B8B1A3" strokeWidth="1" />
      <rect x="0" y="0" width={RULER_SIZE} height={RULER_SIZE} fill="#F2EFE8" stroke="#B8B1A3" strokeWidth="0.75" />
      {topTicks.map((t, i) => (
        <line key={`tt-${i}`} x1={t.x} y1={RULER_SIZE} x2={t.x} y2={RULER_SIZE - t.len} stroke="#8D948E" strokeWidth="0.8" />
      ))}
      {leftTicks.map((t, i) => (
        <line key={`lt-${i}`} x1={RULER_SIZE} y1={t.y} x2={RULER_SIZE - t.len} y2={t.y} stroke="#8D948E" strokeWidth="0.8" />
      ))}

      {/* Title */}
      <text x="54" y="54" fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        ELEVATION CROSS-SECTION CUTAWAY ({input.bedCount}&times;{' '}
        {formatDimensionFeetInches(input.widthFt, unit)} &times;{' '}
        {formatDimensionFeetInches(input.lengthFt, unit)})
      </text>

      {/* Ground Line */}
      <line x1="66" y1={boxBottomY} x2="546" y2={boxBottomY} stroke="#5A645E" strokeWidth="1.5" />
      <text x="540" y={boxBottomY + 16} textAnchor="end" fontSize="10.5" fill="#5A645E" className="font-mono-num">
        Native Soil Grade
      </text>

      {/* Left Height Dimension Line */}
      <g className="font-mono-num" fill="#1C2520" stroke="#36423B" strokeWidth="1">
        <line x1={boxX - 26} y1={boxTopY} x2={boxX - 6} y2={boxTopY} stroke="#7B827C" strokeWidth="0.9" />
        <line x1={boxX - 26} y1={boxBottomY} x2={boxX - 6} y2={boxBottomY} stroke="#7B827C" strokeWidth="0.9" />
        <line x1={boxX - 18} y1={boxTopY - 4} x2={boxX - 18} y2={boxBottomY + 4} />
        <text
          x={boxX - 26}
          y={boxTopY + bedH / 2}
          textAnchor="middle"
          stroke="none"
          fontSize="12"
          fontWeight="600"
          transform={`rotate(-90 ${boxX - 26} ${boxTopY + bedH / 2})`}
        >
          {formatInches(input.heightIn, unit)}
        </text>
      </g>

      {/* Top Headspace Margin */}
      {headspacePx > 2 && (
        <rect
          x={innerX}
          y={boxTopY}
          width={innerW}
          height={headspacePx}
          fill="#FAF9F5"
          stroke="#B8B1A3"
          strokeWidth="0.8"
          strokeDasharray="3 2"
        />
      )}

      {/* Stacked Soil Recipe Layers */}
      {layers.map((layer) => (
        <g key={layer.name}>
          <rect x={innerX} y={layer.y} width={innerW} height={layer.h} fill={layer.colorHex} opacity="0.88" />
          <text
            x={innerX + innerW / 2}
            y={layer.y + layer.h / 2 + 4}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="600"
            fill="#FFFFFF"
          >
            {layer.name} ({layer.ratioPct}%) &bull; {formatVolumeSoil(layer.volumeCuFt, unit)}
          </text>
        </g>
      ))}

      {/* Optional Bottom Hugelkultur Filler Layer */}
      {fillerPx > 4 && (
        <g>
          <rect
            x={innerX}
            y={boxBottomY - fillerPx}
            width={innerW}
            height={fillerPx}
            fill="#EFE8DC"
          />
          <rect
            x={innerX}
            y={boxBottomY - fillerPx}
            width={innerW}
            height={fillerPx}
            fill="url(#sm-hugel-hatch)"
            stroke="#8C6E4D"
            strokeWidth="1"
          />
          <text
            x={innerX + innerW / 2}
            y={boxBottomY - fillerPx / 2 + 4}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#5C4226"
          >
            Logs / Branch Base ({formatInches(input.bottomFillerIn, unit)}) &mdash; Saves{' '}
            {formatVolumeSoil(fillerVolumeCuFt, unit)}
          </text>
        </g>
      )}

      {/* Left & Right Bed Walls (Corrugated Metal or Cedar Timber) */}
      <rect
        x={boxX}
        y={boxTopY}
        width={wallPx}
        height={bedH}
        fill={isMetalWall ? '#7B888D' : '#D4B486'}
        stroke={isMetalWall ? '#3E4A4F' : '#8E6C47'}
        strokeWidth="1.2"
      />
      <rect
        x={boxX + boxW - wallPx}
        y={boxTopY}
        width={wallPx}
        height={bedH}
        fill={isMetalWall ? '#7B888D' : '#D4B486'}
        stroke={isMetalWall ? '#3E4A4F' : '#8E6C47'}
        strokeWidth="1.2"
      />
      {isMetalWall && (
        <>
          <rect x={boxX - 1.5} y={boxTopY - 2} width={wallPx + 3} height="5" rx="2" fill="#1C2520" />
          <rect
            x={boxX + boxW - wallPx - 1.5}
            y={boxTopY - 2}
            width={wallPx + 3}
            height="5"
            rx="2"
            fill="#1C2520"
          />
        </>
      )}
      {isMetalWall && input.cornerStyle === 'rounded' && (
        <text x={boxX} y={boxBottomY + 16} fontSize="10.5" fill="#5A645E" className="font-mono-num">
          0.1&quot; Metal Wall (Rounded Corners)
        </text>
      )}

      {/* Right Summary Cards inside SVG */}
      <g transform="translate(556, 84)">
        <text x="0" y="0" fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
          VOLUME &amp; DELIVERY COMPARISON
        </text>

        {/* Card 1: Total Volume */}
        <rect x="0" y="14" width="316" height="92" rx="8" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
        <text x="16" y="38" fontSize="12" fontWeight="600" fill="#5A645E">
          Total Soil Required {input.includeSettlingBuffer ? '(+10% Settling)' : '(Exact)'}
        </text>
        <text x="16" y="68" fontSize="24" fontWeight="700" fill="#1E3A2F" className="font-mono-num">
          {formatVolumeSoil(totalWithSettlingCuFt, unit)}
        </text>
        <text x="16" y="90" fontSize="12" fill="#46504A" className="font-mono-num">
          {formatBulkSoilVolume(totalWithSettlingCuFt, unit)} &bull; Active Depth:{' '}
          {formatInches(usableSoilDepthIn, unit)}
        </text>

        {/* Card 2: Bagged vs Bulk */}
        <rect
          x="0"
          y="122"
          width="316"
          height="108"
          rx="8"
          fill={bulkDeliveryRecommended ? '#FDF8F6' : '#FAF9F5'}
          stroke={bulkDeliveryRecommended ? '#C86D51' : '#DDD7CC'}
          strokeWidth="1"
        />
        <text x="16" y="146" fontSize="12" fontWeight="600" fill="#5A645E">
          Retail Bags vs. Bulk Yard Delivery
        </text>
        <text x="16" y="176" fontSize="22" fontWeight="700" fill="#1C2520" className="font-mono-num">
          {retailBagCount} Bags ({formatBagSize(input.bagSizeCuFt, unit)})
        </text>
        <text
          x="16"
          y="202"
          fontSize="11.5"
          fontWeight="600"
          fill={bulkDeliveryRecommended ? '#A64B31' : '#1E3A2F'}
        >
          {bulkDeliveryRecommended
            ? unit === 'metric'
              ? 'Bulk delivery recommended (>= 1.15 m³)'
              : 'Bulk delivery recommended (>= 1.5 cu yd)'
            : unit === 'metric'
              ? 'Fits easily in bagged retail pickup (< 1.15 m³)'
              : 'Fits easily in bagged retail pickup (< 1.5 cu yd)'}
        </text>

        {/* Card 3: Saturated Structural Weight */}
        <rect x="0" y="246" width="316" height="86" rx="8" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
        <text x="16" y="270" fontSize="12" fontWeight="600" fill="#5A645E">
          Est. Saturated Wet Weight
        </text>
        <text x="16" y="300" fontSize="22" fontWeight="700" fill="#1C2520" className="font-mono-num">
          {formatWeightLbs(estimatedWetWeightLbs, unit)}
        </text>
        <text x="16" y="320" fontSize="11" fill="#5A645E">
          Important for rooftop / balcony deck load checks
        </text>
      </g>

      {/* Bottom Legend */}
      <g transform={`translate(${(VIEW_W - 640) / 2}, ${VIEW_H - 40})`}>
        <rect x="0" y="0" width="640" height="28" rx="6" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
        <text x="14" y="18" fontSize="11" fill="#1C2520">
          Recipe: {SOIL_RECIPES[input.recipe].label.split('(')[0].trim()}
        </text>
        <line x1="254" y1="6" x2="254" y2="22" stroke="#DDD7CC" />
        <text x="268" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          {formatVolumeSoil(totalWithSettlingCuFt, unit)} (
          {formatBulkSoilVolume(totalWithSettlingCuFt, unit)})
        </text>
        <line x1="454" y1="6" x2="454" y2="22" stroke="#DDD7CC" />
        <text x="468" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          {retailBagCount} Bags &bull; ~${result.estimatedCostUsd.toFixed(0)}
        </text>
      </g>
    </svg>
  );
}
