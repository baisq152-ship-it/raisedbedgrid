import type { ZoneRuntimeResult } from '../core/zone-runtime';
import type { UnitSystem } from '../lib/unit-store';
import {
  formatDepthInches,
  formatDimensionFeetInches,
  formatFlow,
  formatVolumeGallons,
} from '../core/units';

interface ZoneRuntimeSvgProps {
  result: ZoneRuntimeResult;
  unit: UnitSystem;
}

const VIEW_W = 920;
const VIEW_H = 560;
const RULER_SIZE = 22;

export default function ZoneRuntimeSvg({ result, unit }: ZoneRuntimeSvgProps) {
  const {
    input,
    beds,
    totalZoneFlowGph,
    limitingCapacityGph,
    utilizationPct,
    zoneStatus,
    zoneMinutesPerSession,
    scheduleDays,
    hydrozoneMismatch,
  } = result;

  const trunkLabel = input.mainlineSizeIn === 0.75 ? '3/4" Poly Trunk' : '1/2" Poly Trunk';
  const statusColor =
    zoneStatus === 'split-required'
      ? '#C86D51'
      : zoneStatus === 'near-limit'
        ? '#B87A28'
        : '#1E3A2F';

  // Multi-bed layout grid inside (x: 230..872, y: 54..332)
  const bayX = 232;
  const bayY = 56;
  const bayW = 636;
  const bayH = 264;

  const count = beds.length;
  const cols = count <= 2 ? count : count <= 4 ? 2 : count <= 6 ? 3 : 4;
  const rows = Math.ceil(count / cols);
  const gapX = 18;
  const gapY = 18;
  const cellW = (bayW - (cols - 1) * gapX) / cols;
  const cellH = Math.min(118, (bayH - (rows - 1) * gapY) / rows);

  // Trunk & headworks coordinates
  const trunkX = 186;
  const headY = 176;

  // Capacity bar (x: 56..864, y: 360..418)
  const capX = 56;
  const capY = 368;
  const capW = 808;
  const fillPct = Math.min(100, utilizationPct);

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
      data-testid="zone-runtime-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={`Irrigation zone schematic with ${count} raised beds totaling ${formatFlow(totalZoneFlowGph, unit)} and ${zoneMinutesPerSession} minutes per session`}
      className="w-full h-auto block select-none"
    >
      <defs>
        <pattern id="zr-grid-minor" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#EAE6DD" strokeWidth="0.7" />
        </pattern>
        <pattern id="zr-grid-major" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="url(#zr-grid-minor)" />
          <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#DFD9CD" strokeWidth="1" />
        </pattern>
      </defs>

      <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="#FFFFFF" />
      <rect
        x={RULER_SIZE}
        y={RULER_SIZE}
        width={VIEW_W - RULER_SIZE}
        height={VIEW_H - RULER_SIZE}
        fill="url(#zr-grid-major)"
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

      {/* Left Headworks Assembly (Spigot -> Timer -> Filter -> 25 PSI Regulator) */}
      <g>
        <text x="48" y="54" fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
          ZONE HEADWORKS
        </text>

        <rect x="48" y="84" width="114" height="36" rx="6" fill="#FAF9F5" stroke="#1E3A2F" strokeWidth="1.3" />
        <text x="105" y="100" textAnchor="middle" fontSize="11" fontWeight="600" fill="#1C2520">
          Hose Spigot
        </text>
        <text x="105" y="113" textAnchor="middle" fontSize="10.5" fill="#5A645E" className="font-mono-num">
          {formatFlow(result.spigotCapacityGph, unit)} max
        </text>

        <line x1="105" y1="120" x2="105" y2="140" stroke="#1E3A2F" strokeWidth="3.5" />

        <rect x="48" y="140" width="114" height="44" rx="6" fill="#1E3A2F" />
        <text x="105" y="159" textAnchor="middle" fontSize="11" fontWeight="600" fill="#FFFFFF">
          Digital Timer
        </text>
        <text x="105" y="174" textAnchor="middle" fontSize="11" fill="#D9E8DF" className="font-mono-num">
          {result.zoneCycleSoak.mitigation === 'cycle-soak'
            ? `${result.zoneCycleSoak.cycleCount}×${result.zoneCycleSoak.minutesPerCycle}m cycle-soak`
            : result.zoneCycleSoak.mitigation === 'reduce-rate'
              ? 'reduce flow/grid'
              : `${zoneMinutesPerSession} min / cycle`}
        </text>

        <line x1="105" y1="184" x2="105" y2="204" stroke="#1E3A2F" strokeWidth="3.5" />

        <rect x="48" y="204" width="114" height="42" rx="6" fill="#FAF9F5" stroke="#1E3A2F" strokeWidth="1.3" />
        <text x="105" y="222" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#1C2520">
          {unit === 'metric' ? '200-Mesh + 1.7 bar' : '200-Mesh + 25 PSI'}
        </text>
        <text x="105" y="236" textAnchor="middle" fontSize="10" fill="#5A645E" className="font-mono-num">
          {trunkLabel}
        </text>

        {/* Feed into Vertical Trunk Spine */}
        <polyline
          points={`162,225 ${trunkX},225 ${trunkX},${headY}`}
          fill="none"
          stroke="#1E3A2F"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </g>

      {/* Mainline Trunk Spine & Multi-Bed Grid */}
      <text x={bayX} y="44" fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        ZONE MANIFOLD &amp; RAISED BED MATRIX ({count} {count === 1 ? 'BED' : 'BEDS'})
      </text>

      {(() => {
        const rowCenters: number[] = [];
        for (let r = 0; r < rows; r += 1) {
          rowCenters.push(bayY + r * (cellH + gapY) + cellH / 2);
        }
        const minSpineY = Math.min(headY, rowCenters[0]);
        const maxSpineY = Math.max(headY, rowCenters[rowCenters.length - 1]);

        return (
          <g>
            {/* Vertical Trunk Spine */}
            <line
              x1={trunkX}
              y1={minSpineY}
              x2={trunkX}
              y2={maxSpineY}
              stroke="#1E3A2F"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            {rowCenters.map((cy, rIdx) => (
              <line
                key={`row-bus-${rIdx}`}
                x1={trunkX}
                y1={cy}
                x2={bayX}
                y2={cy}
                stroke="#1E3A2F"
                strokeWidth="3"
              />
            ))}
          </g>
        );
      })()}

      {beds.map((bed, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const x = bayX + c * (cellW + gapX);
        const y = bayY + r * (cellH + gapY);
        const isFastOutlier =
          hydrozoneMismatch && bed.applicationRateInPerHr > result.avgApplicationRateInPerHr * 1.25;
        const hasWarningBorder = isFastOutlier || bed.exceedsSoilIntake;

        return (
          <g key={bed.id}>
            {/* Branch connector behind card */}
            {c > 0 && (
              <line
                x1={x - gapX}
                y1={y + cellH / 2}
                x2={x}
                y2={y + cellH / 2}
                stroke="#1E3A2F"
                strokeWidth="2.4"
              />
            )}
            {/* Cedar Bed Outer Box */}
            <rect
              x={x}
              y={y}
              width={cellW}
              height={cellH}
              rx="6"
              fill="#D4B486"
              stroke={hasWarningBorder ? '#C86D51' : '#96744D'}
              strokeWidth={hasWarningBorder ? '1.8' : '1.2'}
            />
            {/* Interior Wetted Soil */}
            <rect
              x={x + 6}
              y={y + 6}
              width={cellW - 12}
              height={cellH - 12}
              rx="3"
              fill="rgba(59, 130, 166, 0.16)"
              stroke="#3B82A6"
              strokeWidth="0.9"
            />
            {/* Bed Name */}
            <text
              x={x + 13}
              y={y + 24}
              fontSize="12"
              fontWeight="700"
              fill="#1C2520"
            >
              {bed.name.length > 16 ? `${bed.name.slice(0, 15)}…` : bed.name}
            </text>
            {/* Bed Dims */}
            <text
              x={x + 13}
              y={y + 41}
              fontSize="10.5"
              fill="#46504A"
              className="font-mono-num"
            >
              {formatDimensionFeetInches(bed.widthFt, unit)} &times;{' '}
              {formatDimensionFeetInches(bed.lengthFt, unit)}
            </text>
            {/* Flow & Emitters */}
            <text
              x={x + 13}
              y={y + cellH - 26}
              fontSize="11.5"
              fontWeight="600"
              fill="#1E3A2F"
              className="font-mono-num"
            >
              {formatFlow(bed.flowGph, unit)}
            </text>
            <text
              x={x + 13}
              y={y + cellH - 12}
              fontSize="10"
              fill={bed.exceedsSoilIntake ? '#8F3E27' : '#5A645E'}
              className="font-mono-num"
            >
              {bed.emitterCount} emitters &bull;{' '}
              {bed.cycleSoak.mitigation === 'cycle-soak'
                ? `${bed.cycleSoak.cycleCount}×${bed.cycleSoak.minutesPerCycle}m soak`
                : bed.cycleSoak.mitigation === 'reduce-rate'
                  ? unit === 'metric'
                    ? 'reduce L/h/grid'
                    : 'reduce GPH/grid'
                  : `${bed.minutesPerSession}m/cyc`}
            </text>
          </g>
        );
      })}

      {/* Divider */}
      <line x1="48" y1="338" x2="872" y2="338" stroke="#DDD7CC" strokeWidth="1" />

      {/* Zone Capacity Gauge */}
      <text x={capX} y={capY - 8} fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        ZONE FLOW CAPACITY UTILIZATION ({utilizationPct}% OF {formatFlow(limitingCapacityGph, unit)}{' '}
        {result.limitingFactor.toUpperCase()} LIMIT)
      </text>
      <rect x={capX} y={capY} width={capW} height="22" rx="6" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
      <rect
        x={capX + 2}
        y={capY + 2}
        width={Math.max(8, ((capW - 4) * fillPct) / 100)}
        height="18"
        rx="4"
        fill={statusColor}
      />
      {/* 80% caution marker */}
      <line
        x1={capX + capW * 0.8}
        y1={capY - 2}
        x2={capX + capW * 0.8}
        y2={capY + 24}
        stroke="#5A645E"
        strokeWidth="1"
        strokeDasharray="3 2"
      />
      <text
        x={capX + capW - 10}
        y={capY + 15}
        textAnchor="end"
        fontSize="11"
        fontWeight="600"
        fill={fillPct > 88 ? '#FFFFFF' : '#1C2520'}
        className="font-mono-num"
      >
        {formatFlow(totalZoneFlowGph, unit)} / {formatFlow(limitingCapacityGph, unit)}
      </text>

      {/* 7-Day Drip Timer Schedule Bar */}
      <text x={capX} y="422" fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        WEEKLY HOSE TIMER SCHEDULE ({formatDepthInches(input.weeklyTargetInches, unit)}/WK &bull;{' '}
        {formatVolumeGallons(result.weeklyTotalGallons, unit)}/WK)
      </text>

      {scheduleDays.map((day, i) => {
        const pillW = 104;
        const pillGap = 13;
        const px = capX + i * (pillW + pillGap);
        const py = 434;
        return (
          <g key={day.shortDay}>
            <rect
              x={px}
              y={py}
              width={pillW}
              height="48"
              rx="7"
              fill={day.active ? '#1E3A2F' : '#FAF9F5'}
              stroke={day.active ? '#1E3A2F' : '#DDD7CC'}
              strokeWidth="1"
            />
            <text
              x={px + pillW / 2}
              y={py + 19}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill={day.active ? '#FFFFFF' : '#5A645E'}
              className="font-mono-num"
            >
              {day.shortDay}
            </text>
            <text
              x={px + pillW / 2}
              y={py + 36}
              textAnchor="middle"
              fontSize="11.5"
              fontWeight="600"
              fill={day.active ? '#D9E8DF' : '#8A928C'}
              className="font-mono-num"
            >
              {day.active ? `${day.minutes} min` : 'Rest'}
            </text>
          </g>
        );
      })}

      {/* Bottom Legend */}
      <g transform={`translate(${(VIEW_W - 500) / 2}, ${VIEW_H - 40})`}>
        <rect x="0" y="0" width="500" height="28" rx="6" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
        <text x="16" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Total: {formatFlow(totalZoneFlowGph, unit)} (
          {unit === 'metric'
            ? `${(result.totalZoneFlowGpm * 3.785411784).toFixed(1)} L/min`
            : `${result.totalZoneFlowGpm} GPM`}
          )
        </text>
        <line x1="210" y1="6" x2="210" y2="22" stroke="#DDD7CC" />
        <text x="224" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Zones Needed: {result.recommendedZoneCount}
        </text>
        <line x1="342" y1="6" x2="342" y2="22" stroke="#DDD7CC" />
        <text x="356" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Timer: {zoneMinutesPerSession}m &times; {input.wateringDaysPerWeek}d
        </text>
      </g>
    </svg>
  );
}
