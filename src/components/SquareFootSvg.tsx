import type { SquareFootResult } from '../core/square-foot';
import type { UnitSystem } from '../lib/unit-store';
import { formatDimensionFeetInches, formatFlow, formatInches } from '../core/units';

interface SquareFootSvgProps {
  result: SquareFootResult;
  unit: UnitSystem;
  onSquareClick?: (index: number) => void;
}

const VIEW_W = 920;
const VIEW_H = 560;
const RULER_SIZE = 22;

const BAY_X = 128;
const BAY_Y = 74;
const BAY_W = 672;
const BAY_H = 382;

export default function SquareFootSvg({ result, unit, onSquareClick }: SquareFootSvgProps) {
  const { input, cols, rows, cells, dripGrid, plantWettingPct } = result;
  const bedInW = cols * 12;
  const bedInH = rows * 12;

  const pxPerIn = Math.min(BAY_W / bedInW, BAY_H / bedInH);
  const soilW = bedInW * pxPerIn;
  const soilH = bedInH * pxPerIn;
  const wallPx = 12;
  const bedPxW = soilW + 2 * wallPx;
  const bedPxH = soilH + 2 * wallPx;

  const soilX = BAY_X + (BAY_W - soilW) / 2;
  const soilY = BAY_Y + (BAY_H - soilH) / 2;
  const bedX = soilX - wallPx;
  const bedY = soilY - wallPx;

  const cellPx = 12 * pxPerIn;
  const sx = (inX: number) => soilX + (inX / dripGrid.interiorLengthIn) * soilW;
  const sy = (inY: number) => soilY + (inY / dripGrid.interiorWidthIn) * soilH;
  const wetR = dripGrid.soilSpreadRadiusIn * pxPerIn;

  // Rulers
  const topTicks: { x: number; len: number; major: boolean }[] = [];
  for (let x = RULER_SIZE; x <= VIEW_W; x += 8) {
    const idx = Math.round((x - RULER_SIZE) / 8);
    topTicks.push({ x, len: idx % 8 === 0 ? 11 : idx % 4 === 0 ? 7 : 4, major: idx % 8 === 0 });
  }
  const leftTicks: { y: number; len: number; major: boolean }[] = [];
  for (let y = RULER_SIZE; y <= VIEW_H; y += 8) {
    const idx = Math.round((y - RULER_SIZE) / 8);
    leftTicks.push({ y, len: idx % 8 === 0 ? 11 : idx % 4 === 0 ? 7 : 4, major: idx % 8 === 0 });
  }

  return (
    <svg
      data-testid="square-foot-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={`Square foot planting grid and drip alignment schematic for ${cols} by ${rows} foot bed`}
      className="w-full h-auto block select-none"
    >
      <defs>
        <pattern id="sf-grid-minor" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#EAE6DD" strokeWidth="0.7" />
        </pattern>
        <pattern id="sf-grid-major" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="url(#sf-grid-minor)" />
          <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#DFD9CD" strokeWidth="1" />
        </pattern>
        <clipPath id="sf-soil-clip">
          <rect x={soilX} y={soilY} width={soilW} height={soilH} />
        </clipPath>
      </defs>

      <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="#FFFFFF" />
      <rect
        x={RULER_SIZE}
        y={RULER_SIZE}
        width={VIEW_W - RULER_SIZE}
        height={VIEW_H - RULER_SIZE}
        fill="url(#sf-grid-major)"
      />

      {/* Rulers */}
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

      {/* Dimension Lines */}
      <g className="font-mono-num" fill="#1C2520" stroke="#36423B" strokeWidth="1">
        <line x1={bedX} y1={bedY - 24} x2={bedX} y2={bedY - 6} stroke="#7B827C" strokeWidth="0.9" />
        <line x1={bedX + bedPxW} y1={bedY - 24} x2={bedX + bedPxW} y2={bedY - 6} stroke="#7B827C" strokeWidth="0.9" />
        <line x1={bedX - 5} y1={bedY - 17} x2={bedX + bedPxW + 5} y2={bedY - 17} />
        <text x={bedX + bedPxW / 2} y={bedY - 24} textAnchor="middle" stroke="none" fontSize="12.5" fontWeight="600">
          {formatDimensionFeetInches(cols, unit)} ({cols} Squares)
        </text>

        <line x1={bedX - 24} y1={bedY} x2={bedX - 6} y2={bedY} stroke="#7B827C" strokeWidth="0.9" />
        <line x1={bedX - 24} y1={bedY + bedPxH} x2={bedX - 6} y2={bedY + bedPxH} stroke="#7B827C" strokeWidth="0.9" />
        <line x1={bedX - 17} y1={bedY - 5} x2={bedX - 17} y2={bedY + bedPxH + 5} />
        <text
          x={bedX - 25}
          y={bedY + bedPxH / 2}
          textAnchor="middle"
          stroke="none"
          fontSize="12.5"
          fontWeight="600"
          transform={`rotate(-90 ${bedX - 25} ${bedY + bedPxH / 2})`}
        >
          {formatDimensionFeetInches(rows, unit)} ({rows} Rows)
        </text>
      </g>

      {/* North / Tall Crop Orientation Compass */}
      <g transform={`translate(${VIEW_W - 72}, 68)`}>
        <circle cx="0" cy="0" r="22" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
        <path d="M 0 -13 L -5 -1 L 0 -4 L 5 -1 Z" fill="#1E3A2F" />
        <text x="0" y="13" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1E3A2F" className="font-mono-num">
          N (Tall)
        </text>
      </g>

      {/* Cedar Frame */}
      <rect x={bedX} y={bedY} width={bedPxW} height={bedPxH} rx="3" fill="#D4B486" stroke="#96744D" strokeWidth="1.2" />
      <rect x={soilX} y={soilY} width={soilW} height={soilH} fill="#FCFBF8" stroke="#96744D" strokeWidth="1" />

      {/* Clipped Drip Wetting Zones & Laterals */}
      <g clipPath="url(#sf-soil-clip)">
        {dripGrid.emitters.map((pt, idx) => (
          <circle
            key={`wet-${idx}`}
            cx={sx(pt.xIn)}
            cy={sy(pt.yIn)}
            r={wetR}
            fill="rgba(59, 130, 166, 0.16)"
            stroke="#3B82A6"
            strokeWidth="0.85"
          />
        ))}
        {dripGrid.rowYPositions.map((rowYIn, idx) => (
          <line
            key={`drip-row-${idx}`}
            x1={soilX + 4}
            y1={sy(rowYIn)}
            x2={soilX + soilW - 4}
            y2={sy(rowYIn)}
            stroke="#1E3A2F"
            strokeWidth="1.8"
            strokeDasharray="4 3"
            opacity="0.7"
          />
        ))}
      </g>

      {/* Interactive 12"x12" Square Foot Twine Grid & Plants */}
      {cells.map((cell) => {
        const cx = soilX + cell.col * cellPx;
        const cy = soilY + cell.row * cellPx;
        return (
          <g
            key={`sq-${cell.index}`}
            onClick={() => onSquareClick?.(cell.index)}
            className="cursor-pointer"
          >
            <rect
              x={cx}
              y={cy}
              width={cellPx}
              height={cellPx}
              fill="transparent"
              stroke="#B6AA96"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
            {cell.crop && (
              <>
                {/* Crop Code Tag */}
                <rect
                  x={cx + 3}
                  y={cy + 3}
                  width="32"
                  height="14"
                  rx="3"
                  fill="#FAF9F5"
                  stroke={cell.crop.colorHex}
                  strokeWidth="0.9"
                  opacity="0.92"
                />
                <text
                  x={cx + 19}
                  y={cy + 13}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="700"
                  fill="#1C2520"
                  className="font-mono-num"
                >
                  {cell.crop.shortCode}
                </text>

                {/* Exact Sub-Grid Plants */}
                {cell.plantOffsetsIn.map((p, pIdx) => {
                  const px = soilX + p.xIn * pxPerIn;
                  const py = soilY + p.yIn * pxPerIn;
                  return (
                    <circle
                      key={`pl-${cell.index}-${pIdx}`}
                      cx={px}
                      cy={py}
                      r={cell.crop!.perSquare === 1 ? 6.5 : cell.crop!.perSquare === 4 ? 4.4 : cell.crop!.perSquare === 9 ? 3.2 : 2.3}
                      fill={p.wetted ? cell.crop!.colorHex : '#FFFFFF'}
                      stroke={p.wetted ? '#1E3A2F' : '#C86D51'}
                      strokeWidth={p.wetted ? '1' : '1.4'}
                    />
                  );
                })}
              </>
            )}
          </g>
        );
      })}

      {/* Bottom Legend */}
      <g transform={`translate(${(VIEW_W - 600) / 2}, ${VIEW_H - 40})`}>
        <rect x="0" y="0" width="600" height="28" rx="6" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
        <text x="14" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          {result.totalSquares} Sq ({formatInches(12, unit)} grid)
        </text>
        <line x1="154" y1="6" x2="154" y2="22" stroke="#DDD7CC" />
        <text x="168" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Drip: {result.dripLineCount} Rows ({formatFlow(dripGrid.totalFlowGph, unit)})
        </text>
        <line x1="356" y1="6" x2="356" y2="22" stroke="#DDD7CC" />
        <text x="370" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Plants Wetted: {result.wettedPlantsCount}/{result.totalPlants} ({plantWettingPct}%)
        </text>
      </g>
    </svg>
  );
}
