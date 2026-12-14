import type { DripGridResult } from '../core/drip-grid';
import type { UnitSystem } from '../lib/unit-store';
import {
  formatDimensionFeetInches,
  formatFlow,
  formatNominalLumberLabel,
} from '../core/units';

interface BlueprintSvgProps {
  result: DripGridResult;
  unit: UnitSystem;
}

const VIEW_W = 920;
const VIEW_H = 560;
const RULER_SIZE = 22;

// Safe drafting bay leaving clean margins for left supply label, top dim line, and right callouts
const BAY_X = 204;
const BAY_Y = 74;
const BAY_W = 498;
const BAY_H = 382;

export default function BlueprintSvg({ result, unit }: BlueprintSvgProps) {
  const {
    input,
    bedShape,
    armWidthFt,
    walkwayWidthFt,
    externalLengthIn,
    externalWidthIn,
    interiorLengthIn,
    interiorWidthIn,
    wallThicknessIn,
    soilSpreadRadiusIn,
    outerPolygonIn,
    interiorPolygonIn,
    manifoldLineIn,
    supplyEntryIn,
    laterals,
    rowCount,
    rowYPositions,
    emitterXPositions,
    emitters,
    drySpots,
    wettingCoveragePct,
  } = result;

  const isCustomShape = bedShape === 'l-shape' || bedShape === 'u-shape';

  // Proportional scale fitting any bed aspect ratio cleanly inside the drafting bay
  const pxPerIn = Math.min(BAY_W / externalLengthIn, BAY_H / externalWidthIn);
  const bedPxW = externalLengthIn * pxPerIn;
  const bedPxH = externalWidthIn * pxPerIn;

  const bedX = BAY_X + (BAY_W - bedPxW) / 2;
  const bedY = BAY_Y + (BAY_H - bedPxH) / 2;

  const ox = (xIn: number) => bedX + xIn * pxPerIn;
  const oy = (yIn: number) => bedY + yIn * pxPerIn;
  const polyPath = (pts: [number, number][]) =>
    pts.map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${ox(x).toFixed(2)} ${oy(y).toFixed(2)}`).join(' ') + ' Z';
  const outerPathD = polyPath(outerPolygonIn);
  const interiorPathD = polyPath(interiorPolygonIn);

  // Render crisp visible timber frame thickness (proportional with a legible minimum)
  const wallPx = Math.max(10, Math.min(18, wallThicknessIn * pxPerIn * 1.45));
  const soilX = bedX + wallPx;
  const soilY = bedY + wallPx;
  const soilW = Math.max(20, bedPxW - 2 * wallPx);
  const soilH = Math.max(20, bedPxH - 2 * wallPx);

  const sx = (inX: number) =>
    isCustomShape ? ox(wallThicknessIn + inX) : soilX + (inX / interiorLengthIn) * soilW;
  const sy = (inY: number) =>
    isCustomShape ? oy(wallThicknessIn + inY) : soilY + (inY / interiorWidthIn) * soilH;
  const rx = isCustomShape ? soilSpreadRadiusIn * pxPerIn : soilSpreadRadiusIn * (soilW / interiorLengthIn);
  const ry = isCustomShape ? soilSpreadRadiusIn * pxPerIn : soilSpreadRadiusIn * (soilH / interiorWidthIn);
  const wettingRadiusPx = (rx + ry) / 2;

  // Manifold & supply geometry inside interior soil box
  const firstEmitterX = sx(emitterXPositions[0] ?? interiorLengthIn * 0.1);
  const lastEmitterX = sx(emitterXPositions[emitterXPositions.length - 1] ?? interiorLengthIn * 0.9);
  const manifoldX = Math.max(soilX + 10, Math.min(firstEmitterX - 10, soilX + 20));
  const firstRowY = sy(rowYPositions[0] ?? interiorWidthIn / 2);
  const lastRowY = sy(rowYPositions[rowYPositions.length - 1] ?? interiorWidthIn / 2);
  const midY = bedY + bedPxH / 2;
  const supplyStartX = Math.max(RULER_SIZE + 20, bedX - 54);
  const lateralEndX = Math.min(soilX + soilW - 8, lastEmitterX + 12);

  // Dimension labels
  const lengthLabel = formatDimensionFeetInches(input.lengthFt, unit);
  const widthLabel = formatDimensionFeetInches(input.widthFt, unit);
  const flowLabel = formatFlow(input.emitterFlowGph, unit);
  const lumberLabel = formatNominalLumberLabel(input.heightIn, unit);
  const regulatorLabel = unit === 'metric' ? '1.7 bar Regulator' : '25 PSI Regulator';
  const manifoldLabel = unit === 'metric' ? '16 mm Poly Manifold' : '1/2" Poly Manifold';
  const lateralLabel =
    unit === 'metric'
      ? `6 mm Drip Line (${rowCount} ${rowCount === 1 ? 'Row' : 'Rows'})`
      : `1/4" Drip Line (${rowCount} ${rowCount === 1 ? 'Row' : 'Rows'})`;

  // Architectural scale note for legend
  const scaleLabel =
    unit === 'metric'
      ? `Scale: 1:${Math.max(5, Math.round(96 / (pxPerIn * 2.54)))}`
      : input.lengthFt <= 10
        ? `Scale: 1/2" = 1'-0"`
        : `Scale: 1/4" = 1'-0"`;

  // Right-side leader callout Y positions (evenly spaced to guarantee zero overlap)
  const calloutX = bedX + bedPxW + 28;
  const calloutTargetX = Math.min(VIEW_W - 142, calloutX + 4);
  const calloutY1 = Math.max(bedY + 18, firstRowY - 12);
  const calloutY2 = rowCount > 1 ? sy(rowYPositions[Math.min(1, rowCount - 1)]) : firstRowY + 46;
  const calloutY3 =
    rowCount > 2
      ? sy(rowYPositions[Math.min(2, rowCount - 1)])
      : Math.min(bedY + bedPxH - 42, calloutY2 + 54);
  const calloutY4 = Math.min(bedY + bedPxH - 10, Math.max(calloutY3 + 48, bedY + bedPxH - 22));

  // Ruler ticks
  const topTicks: { x: number; len: number; major: boolean }[] = [];
  for (let x = RULER_SIZE; x <= VIEW_W; x += 8) {
    const idx = Math.round((x - RULER_SIZE) / 8);
    const major = idx % 8 === 0;
    const med = idx % 4 === 0;
    topTicks.push({ x, len: major ? 11 : med ? 7 : 4, major });
  }
  const leftTicks: { y: number; len: number; major: boolean }[] = [];
  for (let y = RULER_SIZE; y <= VIEW_H; y += 8) {
    const idx = Math.round((y - RULER_SIZE) / 8);
    const major = idx % 8 === 0;
    const med = idx % 4 === 0;
    leftTicks.push({ y, len: major ? 11 : med ? 7 : 4, major });
  }

  return (
    <svg
      data-testid="blueprint-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={`Top-down irrigation schematic for ${widthLabel} by ${lengthLabel} raised garden bed with ${rowCount} drip rows, ${result.totalEmitters} emitters, and ${wettingCoveragePct}% wetting coverage.`}
      className="w-full h-auto block select-none"
    >
      <defs>
        {/* Minor 16px drafting grid */}
        <pattern id="bp-grid-minor" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#EAE6DD" strokeWidth="0.7" />
        </pattern>
        {/* Major 64px drafting grid */}
        <pattern id="bp-grid-major" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="url(#bp-grid-minor)" />
          <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#DFD9CD" strokeWidth="1" />
        </pattern>

        {/* Cedar timber gradients */}
        <linearGradient id="cedar-h" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#DFC69E" />
          <stop offset="52%" stopColor="#D3B486" />
          <stop offset="100%" stopColor="#C39E6E" />
        </linearGradient>
        <linearGradient id="cedar-v" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#DFC69E" />
          <stop offset="52%" stopColor="#D2B384" />
          <stop offset="100%" stopColor="#C29C6C" />
        </linearGradient>

        {/* Clip wetting circles & dry spots cleanly inside interior soil wall */}
        <clipPath id="soil-interior-clip">
          {isCustomShape ? (
            <path d={interiorPathD} />
          ) : (
            <rect x={soilX} y={soilY} width={soilW} height={soilH} />
          )}
        </clipPath>
      </defs>

      {/* Blueprint Paper Background & Drafting Grid */}
      <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="#FFFFFF" />
      <rect
        x={RULER_SIZE}
        y={RULER_SIZE}
        width={VIEW_W - RULER_SIZE}
        height={VIEW_H - RULER_SIZE}
        fill="url(#bp-grid-major)"
      />

      {/* Top & Left Architectural Rulers */}
      <rect x="0" y="0" width={VIEW_W} height={RULER_SIZE} fill="#FAF9F5" />
      <rect x="0" y="0" width={RULER_SIZE} height={VIEW_H} fill="#FAF9F5" />
      <line x1={RULER_SIZE} y1={RULER_SIZE} x2={VIEW_W} y2={RULER_SIZE} stroke="#B8B1A3" strokeWidth="1" />
      <line x1={RULER_SIZE} y1={RULER_SIZE} x2={RULER_SIZE} y2={VIEW_H} stroke="#B8B1A3" strokeWidth="1" />
      <rect x="0" y="0" width={RULER_SIZE} height={RULER_SIZE} fill="#F2EFE8" stroke="#B8B1A3" strokeWidth="0.75" />

      {topTicks.map((t, i) => (
        <line
          key={`tt-${i}`}
          x1={t.x}
          y1={RULER_SIZE}
          x2={t.x}
          y2={RULER_SIZE - t.len}
          stroke={t.major ? '#6F7771' : '#9DA39E'}
          strokeWidth={t.major ? 1 : 0.7}
        />
      ))}
      {leftTicks.map((t, i) => (
        <line
          key={`lt-${i}`}
          x1={RULER_SIZE}
          y1={t.y}
          x2={RULER_SIZE - t.len}
          y2={t.y}
          stroke={t.major ? '#6F7771' : '#9DA39E'}
          strokeWidth={t.major ? 1 : 0.7}
        />
      ))}

      {/* Top Dimension Extension Line */}
      <g className="font-mono-num" fill="#1C2520" stroke="#36423B" strokeWidth="1">
        <line x1={bedX} y1={bedY - 26} x2={bedX} y2={bedY - 6} stroke="#7B827C" strokeWidth="0.9" />
        <line
          x1={bedX + bedPxW}
          y1={bedY - 26}
          x2={bedX + bedPxW}
          y2={bedY - 6}
          stroke="#7B827C"
          strokeWidth="0.9"
        />
        <line x1={bedX - 5} y1={bedY - 18} x2={bedX + bedPxW + 5} y2={bedY - 18} />
        {/* Architectural 45-degree tick marks */}
        <line x1={bedX - 4} y1={bedY - 14} x2={bedX + 4} y2={bedY - 22} strokeWidth="1.2" />
        <line
          x1={bedX + bedPxW - 4}
          y1={bedY - 14}
          x2={bedX + bedPxW + 4}
          y2={bedY - 22}
          strokeWidth="1.2"
        />
        <text
          x={bedX + bedPxW / 2}
          y={bedY - 26}
          textAnchor="middle"
          stroke="none"
          fontSize="13"
          fontWeight="500"
        >
          {lengthLabel}
        </text>
      </g>

      {/* Left Dimension Extension Line */}
      <g className="font-mono-num" fill="#1C2520" stroke="#36423B" strokeWidth="1">
        <line x1={bedX - 28} y1={bedY} x2={bedX - 6} y2={bedY} stroke="#7B827C" strokeWidth="0.9" />
        <line
          x1={bedX - 28}
          y1={bedY + bedPxH}
          x2={bedX - 6}
          y2={bedY + bedPxH}
          stroke="#7B827C"
          strokeWidth="0.9"
        />
        <line x1={bedX - 18} y1={bedY - 5} x2={bedX - 18} y2={bedY + bedPxH + 5} />
        <line x1={bedX - 22} y1={bedY + 4} x2={bedX - 14} y2={bedY - 4} strokeWidth="1.2" />
        <line
          x1={bedX - 22}
          y1={bedY + bedPxH + 4}
          x2={bedX - 14}
          y2={bedY + bedPxH - 4}
          strokeWidth="1.2"
        />
        <text
          x={bedX - 26}
          y={bedY + bedPxH / 2}
          textAnchor="middle"
          stroke="none"
          fontSize="13"
          fontWeight="500"
          transform={`rotate(-90 ${bedX - 26} ${bedY + bedPxH / 2})`}
        >
          {widthLabel}
        </text>
      </g>

      {/* Soil Interior Surface */}
      {isCustomShape ? (
        <path d={interiorPathD} fill="#FCFBF8" />
      ) : (
        <rect x={soilX} y={soilY} width={soilW} height={soilH} fill="#FCFBF8" />
      )}

      {/* Clipped Wetting Overlap Heatmap & Dry-Spot Indicators */}
      <g clipPath="url(#soil-interior-clip)">
        {emitters.map((pt, idx) => (
          <circle
            key={`wet-${idx}`}
            cx={sx(pt.xIn)}
            cy={sy(pt.yIn)}
            r={wettingRadiusPx}
            fill="rgba(59, 130, 166, 0.20)"
            stroke="#3B82A6"
            strokeWidth="1.05"
          />
        ))}

        {drySpots.map((spot, idx) => (
          <g key={`dry-${idx}`}>
            <circle
              cx={sx(spot.xIn)}
              cy={sy(spot.yIn)}
              r={Math.max(8, spot.radiusIn * pxPerIn)}
              fill="rgba(200, 109, 81, 0.18)"
              stroke="#C86D51"
              strokeWidth="1.15"
              strokeDasharray="3 2.5"
            />
          </g>
        ))}
      </g>

      {/* Mitered Cedar Timber Frame */}
      {isCustomShape ? (
        <g stroke="#96744D" strokeWidth="1.2" strokeLinejoin="round">
          <path d={`${outerPathD} ${interiorPathD}`} fillRule="evenodd" fill="url(#cedar-h)" />
          {outerPolygonIn.map(([x, y], idx) => {
            const [ix, iy] = interiorPolygonIn[idx] ?? [x, y];
            return (
              <line
                key={`miter-${idx}`}
                x1={ox(x)}
                y1={oy(y)}
                x2={ox(ix)}
                y2={oy(iy)}
                stroke="#96744D"
                strokeWidth="0.95"
                opacity="0.7"
              />
            );
          })}
        </g>
      ) : (
        <g stroke="#96744D" strokeWidth="1.15" strokeLinejoin="round">
          {/* Top timber */}
          <polygon
            points={`${bedX},${bedY} ${bedX + bedPxW},${bedY} ${soilX + soilW},${soilY} ${soilX},${soilY}`}
            fill="url(#cedar-h)"
          />
          {/* Bottom timber */}
          <polygon
            points={`${soilX},${soilY + soilH} ${soilX + soilW},${soilY + soilH} ${bedX + bedPxW},${bedY + bedPxH} ${bedX},${bedY + bedPxH}`}
            fill="url(#cedar-h)"
          />
          {/* Left timber */}
          <polygon
            points={`${bedX},${bedY} ${soilX},${soilY} ${soilX},${soilY + soilH} ${bedX},${bedY + bedPxH}`}
            fill="url(#cedar-v)"
          />
          {/* Right timber */}
          <polygon
            points={`${soilX + soilW},${soilY} ${bedX + bedPxW},${bedY} ${bedX + bedPxW},${bedY + bedPxH} ${soilX + soilW},${soilY + soilH}`}
            fill="url(#cedar-v)"
          />
          {/* Subtle timber grain lines */}
          <line
            x1={bedX + wallPx * 0.6}
            y1={bedY + wallPx * 0.45}
            x2={bedX + bedPxW - wallPx * 0.6}
            y2={bedY + wallPx * 0.45}
            stroke="#B58E5E"
            strokeWidth="0.6"
            opacity="0.55"
          />
          <line
            x1={bedX + wallPx * 0.6}
            y1={bedY + bedPxH - wallPx * 0.45}
            x2={bedX + bedPxW - wallPx * 0.6}
            y2={bedY + bedPxH - wallPx * 0.45}
            stroke="#B58E5E"
            strokeWidth="0.6"
            opacity="0.55"
          />
        </g>
      )}

      {/* Shape Arm / Walkway Internal Dimensions for L & U Shapes */}
      {isCustomShape && (
        <g className="font-mono-num" fill="#1C2520" stroke="#5A645E" strokeWidth="0.9">
          {bedShape === 'l-shape' && (
            <>
              <text
                x={ox(armWidthFt * 12 + (externalLengthIn - armWidthFt * 12) * 0.5)}
                y={oy(armWidthFt * 12 + (externalWidthIn - armWidthFt * 12) * 0.45)}
                textAnchor="middle"
                stroke="none"
                fill="#5A645E"
                fontSize="12"
                fontWeight="500"
              >
                Arm Width: {formatDimensionFeetInches(armWidthFt, unit)}
              </text>
            </>
          )}
          {bedShape === 'u-shape' && walkwayWidthFt !== null && (
            <>
              {(() => {
                const wx1 = ox(armWidthFt * 12);
                const wx2 = ox(externalLengthIn - armWidthFt * 12);
                const wy = oy(armWidthFt * 12 + (externalWidthIn - armWidthFt * 12) * 0.52);
                return (
                  <g>
                    <line x1={wx1 + 4} y1={wy} x2={wx2 - 4} y2={wy} stroke="#7B827C" />
                    <line x1={wx1 + 4} y1={wy - 5} x2={wx1 + 4} y2={wy + 5} stroke="#7B827C" />
                    <line x1={wx2 - 4} y1={wy - 5} x2={wx2 - 4} y2={wy + 5} stroke="#7B827C" />
                    <text
                      x={(wx1 + wx2) / 2}
                      y={wy - 9}
                      textAnchor="middle"
                      stroke="none"
                      fill="#1E3A2F"
                      fontSize="11.5"
                      fontWeight="600"
                    >
                      Walkway: {formatDimensionFeetInches(walkwayWidthFt, unit)}
                    </text>
                    <text
                      x={(wx1 + wx2) / 2}
                      y={wy + 16}
                      textAnchor="middle"
                      stroke="none"
                      fill="#5A645E"
                      fontSize="11"
                    >
                      Arm: {formatDimensionFeetInches(armWidthFt, unit)}
                    </text>
                  </g>
                );
              })()}
            </>
          )}
        </g>
      )}

      {/* Water Supply Pipe Entering Left Wall + Regulator Callout */}
      {(() => {
        const supplyY = isCustomShape ? oy(supplyEntryIn.yIn) : midY;
        const headerTargetX = isCustomShape ? ox(manifoldLineIn.x1In) : manifoldX;
        return (
          <g>
            <line
              x1={supplyStartX}
              y1={supplyY}
              x2={headerTargetX}
              y2={supplyY}
              stroke="#1E3A2F"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect
              x={supplyStartX - 3}
              y={supplyY - 5}
              width="8"
              height="10"
              rx="1.5"
              fill="#3E6151"
              stroke="#1E3A2F"
              strokeWidth="1"
            />
            <text
              x={supplyStartX - 10}
              y={supplyY - 5}
              textAnchor="end"
              fill="#1C2520"
              fontSize="12"
              fontWeight="600"
            >
              Water Supply
            </text>
            <text
              x={supplyStartX - 10}
              y={supplyY + 12}
              textAnchor="end"
              fill="#5A645E"
              fontSize="11.5"
              className="font-mono-num"
            >
              {regulatorLabel}
            </text>
          </g>
        );
      })()}

      {/* 1/2" Poly Manifold Header */}
      {isCustomShape ? (
        <g>
          <line
            x1={ox(manifoldLineIn.x1In)}
            y1={oy(manifoldLineIn.y1In)}
            x2={ox(manifoldLineIn.x2In)}
            y2={oy(manifoldLineIn.y2In)}
            stroke="#1E3A2F"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <rect
            x={ox(manifoldLineIn.x1In) - 4}
            y={oy(manifoldLineIn.y1In) - 4}
            width="8"
            height="8"
            rx="1.5"
            fill="#4A6E5D"
            stroke="#1E3A2F"
            strokeWidth="1"
          />
        </g>
      ) : (
        <g>
          <line
            x1={manifoldX}
            y1={Math.min(firstRowY, midY)}
            x2={manifoldX}
            y2={Math.max(lastRowY, midY)}
            stroke="#1E3A2F"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          {/* Supply Tee */}
          <rect
            x={manifoldX - 4}
            y={midY - 4}
            width="8"
            height="8"
            rx="1.5"
            fill="#4A6E5D"
            stroke="#1E3A2F"
            strokeWidth="1"
          />
        </g>
      )}

      {/* 1/4" Drip Lateral Rows, Barbed Tees, End Plugs & Emitter Nodes */}
      {isCustomShape
        ? laterals.map((lat) => {
            const xPx = ox(lat.x1In);
            const y1Px = oy(lat.y1In);
            const y2Px = oy(lat.y2In);
            return (
              <g key={lat.id}>
                <line
                  x1={xPx}
                  y1={y1Px}
                  x2={xPx}
                  y2={y2Px}
                  stroke="#1E3A2F"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <rect
                  x={xPx - 3.5}
                  y={y1Px - 3.5}
                  width="7"
                  height="7"
                  rx="1.5"
                  fill="#4E7A65"
                  stroke="#1E3A2F"
                  strokeWidth="1"
                />
                <rect
                  x={xPx - 3}
                  y={y2Px - 2}
                  width="6"
                  height="5"
                  rx="1"
                  fill="#1E3A2F"
                />
                {lat.emitters.map((em, eIdx) => (
                  <circle
                    key={`${lat.id}-em-${eIdx}`}
                    cx={ox(em.xIn)}
                    cy={oy(em.yIn)}
                    r="4.2"
                    fill="#5E8B75"
                    stroke="#1E3A2F"
                    strokeWidth="1.35"
                  />
                ))}
              </g>
            );
          })
        : rowYPositions.map((rowYIn, rIdx) => {
            const yPx = sy(rowYIn);
            return (
              <g key={`row-${rIdx}`}>
                {/* 1/4" Lateral Tube */}
                <line
                  x1={manifoldX}
                  y1={yPx}
                  x2={lateralEndX}
                  y2={yPx}
                  stroke="#1E3A2F"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Barbed Manifold Connector */}
                <rect
                  x={manifoldX - 3}
                  y={yPx - 3.5}
                  width="7"
                  height="7"
                  rx="1.5"
                  fill="#4E7A65"
                  stroke="#1E3A2F"
                  strokeWidth="1"
                />
                {/* End Plug */}
                <rect
                  x={lateralEndX - 2}
                  y={yPx - 3}
                  width="5"
                  height="6"
                  rx="1"
                  fill="#1E3A2F"
                />
                {/* Inline Emitters */}
                {emitterXPositions.map((exIn, cIdx) => (
                  <circle
                    key={`em-${rIdx}-${cIdx}`}
                    cx={sx(exIn)}
                    cy={yPx}
                    r="4.2"
                    fill="#5E8B75"
                    stroke="#1E3A2F"
                    strokeWidth="1.35"
                  />
                ))}
              </g>
            );
          })}

      {/* Right-Side Architectural Leader Lines & Callouts */}
      {isCustomShape ? (
        <g fill="#1C2520" fontSize="12.5" fontWeight="500">
          {(() => {
            const lastLat = laterals[laterals.length - 1];
            const firstEm = lastLat?.emitters[0];
            const cy1 = bedY + 24;
            const cy2 = bedY + 64;
            const cy3 = bedY + 104;
            const cy4 = bedShape === 'u-shape' ? bedY + bedPxH - 22 : bedY + 144;
            return (
              <>
                <line
                  x1={ox(manifoldLineIn.x2In)}
                  y1={oy(manifoldLineIn.y2In)}
                  x2={calloutTargetX - 6}
                  y2={cy1}
                  stroke="#49544E"
                  strokeWidth="0.95"
                  opacity="0.7"
                />
                <text x={calloutTargetX} y={cy1 + 4} className="font-mono-num">
                  {manifoldLabel}
                </text>

                <line
                  x1={lastLat ? ox(lastLat.x2In) : ox(externalLengthIn - 6)}
                  y1={lastLat ? oy(lastLat.y2In) : bedY + 40}
                  x2={calloutTargetX - 6}
                  y2={cy2}
                  stroke="#49544E"
                  strokeWidth="0.95"
                />
                <text x={calloutTargetX} y={cy2 + 4} className="font-mono-num">
                  {lateralLabel}
                </text>

                <line
                  x1={firstEm ? ox(firstEm.xIn) : ox(externalLengthIn - 8)}
                  y1={firstEm ? oy(firstEm.yIn) : bedY + 60}
                  x2={calloutTargetX - 6}
                  y2={cy3}
                  stroke="#49544E"
                  strokeWidth="0.95"
                />
                <text x={calloutTargetX} y={cy3 + 4} className="font-mono-num">
                  {flowLabel} Inline Emitter
                </text>

                <line
                  x1={bedX + bedPxW - 4}
                  y1={bedShape === 'u-shape' ? bedY + bedPxH - 10 : oy(armWidthFt * 12) - 4}
                  x2={calloutTargetX - 6}
                  y2={cy4}
                  stroke="#49544E"
                  strokeWidth="0.95"
                />
                <text x={calloutTargetX} y={cy4 + 4} className="font-mono-num">
                  {lumberLabel}
                </text>
              </>
            );
          })()}
        </g>
      ) : (
        <g fill="#1C2520" fontSize="12.5" fontWeight="500">
          {/* 1. Manifold Callout */}
          <polyline
            points={`${manifoldX},${firstRowY} ${manifoldX + 18},${calloutY1} ${calloutTargetX - 6},${calloutY1}`}
            fill="none"
            stroke="#49544E"
            strokeWidth="0.95"
            opacity="0.7"
          />
          <text x={calloutTargetX} y={calloutY1 + 4} className="font-mono-num">
            {manifoldLabel}
          </text>

          {/* 2. Lateral Drip Line Callout */}
          <line
            x1={lateralEndX - 4}
            y1={rowCount > 1 ? sy(rowYPositions[1]) : firstRowY}
            x2={calloutTargetX - 6}
            y2={calloutY2}
            stroke="#49544E"
            strokeWidth="0.95"
          />
          <text x={calloutTargetX} y={calloutY2 + 4} className="font-mono-num">
            {lateralLabel}
          </text>

          {/* 3. Inline Emitter Callout */}
          <line
            x1={lastEmitterX}
            y1={rowCount > 2 ? sy(rowYPositions[2]) : firstRowY}
            x2={calloutTargetX - 6}
            y2={calloutY3}
            stroke="#49544E"
            strokeWidth="0.95"
          />
          <text x={calloutTargetX} y={calloutY3 + 4} className="font-mono-num">
            {flowLabel} Inline Emitter
          </text>

          {/* 4. Cedar Timber Frame Callout */}
          <line
            x1={bedX + bedPxW - wallPx * 0.4}
            y1={bedY + bedPxH - wallPx * 0.5}
            x2={calloutTargetX - 6}
            y2={calloutY4}
            stroke="#49544E"
            strokeWidth="0.95"
          />
          <text x={calloutTargetX} y={calloutY4 + 4} className="font-mono-num">
            {lumberLabel}
          </text>
        </g>
      )}

      {/* Bottom Centered Legend Box */}
      {(() => {
        const hasDry = drySpots.length > 0;
        const boxW = hasDry ? 580 : 472;
        const boxX = (VIEW_W - boxW) / 2;
        const boxY = VIEW_H - 42;
        return (
          <g transform={`translate(${boxX}, ${boxY})`}>
            <rect
              x="0"
              y="0"
              width={boxW}
              height="30"
              rx="6"
              fill="#FAF9F5"
              stroke="#DDD7CC"
              strokeWidth="1"
            />
            <text
              x="14"
              y="19"
              fontSize="11.5"
              fill="#46504A"
              className="font-mono-num"
            >
              {scaleLabel}
            </text>
            <line x1="142" y1="7" x2="142" y2="23" stroke="#DDD7CC" strokeWidth="1" />

            {/* Drip Tubing Swatch */}
            <line x1="156" y1="15" x2="174" y2="15" stroke="#1E3A2F" strokeWidth="2.6" strokeLinecap="round" />
            <text x="180" y="19" fontSize="11.5" fill="#1C2520">
              Drip Tubing
            </text>

            {/* Emitter Swatch */}
            <circle cx="262" cy="15" r="4.2" fill="#5E8B75" stroke="#1E3A2F" strokeWidth="1.2" />
            <text x="271" y="19" fontSize="11.5" fill="#1C2520">
              Emitter
            </text>

            {/* Wetting Area Swatch */}
            <circle
              cx="332"
              cy="15"
              r="6"
              fill="rgba(59, 130, 166, 0.22)"
              stroke="#3B82A6"
              strokeWidth="1.1"
            />
            <text x="343" y="19" fontSize="11.5" fill="#1C2520" className="font-mono-num">
              Wetting ({wettingCoveragePct}%)
            </text>

            {hasDry && (
              <>
                <circle
                  cx="482"
                  cy="15"
                  r="5.5"
                  fill="rgba(200, 109, 81, 0.18)"
                  stroke="#C86D51"
                  strokeWidth="1.1"
                  strokeDasharray="2.5 2"
                />
                <text x="492" y="19" fontSize="11.5" fill="#A64B31" fontWeight="600">
                  Dry Spot
                </text>
              </>
            )}
          </g>
        );
      })()}
    </svg>
  );
}
