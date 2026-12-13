import type { RunCheckResult } from '../core/run-check';
import type { UnitSystem } from '../lib/unit-store';
import { formatFlow, formatPressure, formatTubingLength } from '../core/units';

interface RunCheckSvgProps {
  result: RunCheckResult;
  unit: UnitSystem;
}

const VIEW_W = 920;
const VIEW_H = 560;
const RULER_SIZE = 22;

export default function RunCheckSvg({ result, unit }: RunCheckSvgProps) {
  const {
    input,
    effectiveBranchLengthFt,
    branchEmitterCount,
    headPressurePsi,
    tailPressurePsi,
    profilePoints,
    status,
  } = result;

  const isCenter = input.feedTopology === 'center-feed';
  const strokeAccent = status === 'fail' ? '#C86D51' : status === 'caution' ? '#B87A28' : '#3B82A6';
  const areaFill =
    status === 'fail'
      ? 'rgba(200, 109, 81, 0.18)'
      : status === 'caution'
        ? 'rgba(184, 122, 40, 0.18)'
        : 'rgba(59, 130, 166, 0.22)';

  // Top Schematic Bay (y: 52..210)
  const tubeStartX = 148;
  const tubeEndX = 836;
  const tubeSpanW = tubeEndX - tubeStartX;
  const tubeY = 128;
  const midX = (tubeStartX + tubeEndX) / 2;

  // Render up to 28 representative emitter dots along the schematic
  const totalDots = Math.min(28, result.emitterCount);
  const emitterDotXs: number[] = [];
  for (let i = 0; i < totalDots; i += 1) {
    const ratio = (i + 0.5) / totalDots;
    emitterDotXs.push(tubeStartX + 18 + ratio * (tubeSpanW - 36));
  }

  // Bottom Hydraulic Pressure Profile XY Chart (x: 112..852, y: 274..468)
  const chartX = 112;
  const chartY = 274;
  const chartW = 740;
  const chartH = 194;
  const maxY = 40; // 40 PSI ceiling
  const maxX = Math.max(effectiveBranchLengthFt, 30);

  const pxX = (distFt: number) => chartX + (distFt / maxX) * chartW;
  const pxY = (psi: number) => chartY + chartH - (Math.min(maxY, Math.max(0, psi)) / maxY) * chartH;

  const curvePoints = profilePoints
    .map((pt) => `${pxX(pt.distanceFt).toFixed(1)},${pxY(pt.pressurePsi).toFixed(1)}`)
    .join(' ');

  const firstPt = profilePoints[0];
  const lastPt = profilePoints[profilePoints.length - 1];
  const areaPoints = `${pxX(firstPt.distanceFt).toFixed(1)},${(chartY + chartH).toFixed(1)} ${curvePoints} ${pxX(lastPt.distanceFt).toFixed(1)},${(chartY + chartH).toFixed(1)}`;

  const floorY = pxY(12);
  const limit30X = pxX(30);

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
      data-testid="run-check-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={`1/4-inch drip tubing hydraulic schematic and pressure drop curve for ${formatTubingLength(input.totalRunLengthFt, unit)} run`}
      className="w-full h-auto block select-none"
    >
      <defs>
        <pattern id="rc-grid-minor" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#EAE6DD" strokeWidth="0.7" />
        </pattern>
        <pattern id="rc-grid-major" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="url(#rc-grid-minor)" />
          <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#DFD9CD" strokeWidth="1" />
        </pattern>
      </defs>

      <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="#FFFFFF" />
      <rect
        x={RULER_SIZE}
        y={RULER_SIZE}
        width={VIEW_W - RULER_SIZE}
        height={VIEW_H - RULER_SIZE}
        fill="url(#rc-grid-major)"
      />

      {/* Architectural Rulers */}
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

      {/* Top Panel Title */}
      <text x="54" y="54" fontSize="11.5" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        LATERAL FEED TOPOLOGY ({isCenter ? 'CENTER-FEED SPLIT' : 'END-FEED SINGLE'})
      </text>

      {/* Dimension Line Above Lateral */}
      <g className="font-mono-num" fill="#1C2520" stroke="#36423B" strokeWidth="1">
        <line x1={tubeStartX} y1="74" x2={tubeStartX} y2="96" stroke="#7B827C" strokeWidth="0.9" />
        <line x1={tubeEndX} y1="74" x2={tubeEndX} y2="96" stroke="#7B827C" strokeWidth="0.9" />
        <line x1={tubeStartX - 4} y1="84" x2={tubeEndX + 4} y2="84" />
        <line x1={tubeStartX - 4} y1="88" x2={tubeStartX + 4} y2="80" strokeWidth="1.2" />
        <line x1={tubeEndX - 4} y1="88" x2={tubeEndX + 4} y2="80" strokeWidth="1.2" />
        <text x={midX} y="75" textAnchor="middle" stroke="none" fontSize="12.5" fontWeight="600">
          Total Run: {formatTubingLength(input.totalRunLengthFt, unit)} (Branch:{' '}
          {formatTubingLength(effectiveBranchLengthFt, unit)})
        </text>
      </g>

      {/* Lateral Tube Schematic */}
      <g>
        {isCenter ? (
          <>
            {/* Center 1/2" Supply Drop */}
            <line x1={midX} y1="176" x2={midX} y2={tubeY} stroke="#1E3A2F" strokeWidth="5" strokeLinecap="round" />
            <rect x={midX - 7} y={tubeY - 7} width="14" height="14" rx="2.5" fill="#4E7A65" stroke="#1E3A2F" strokeWidth="1.2" />
            <text x={midX} y="196" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#1E3A2F" className="font-mono-num">
              Center 1/2&quot; Manifold Tee ({formatPressure(input.inletPressurePsi, unit)})
            </text>
            {/* Left & Right 1/4" Branches */}
            <line x1={tubeStartX} y1={tubeY} x2={tubeEndX} y2={tubeY} stroke="#1E3A2F" strokeWidth="2.8" />
            {/* End Plugs both sides */}
            <rect x={tubeStartX - 3} y={tubeY - 4} width="6" height="8" rx="1" fill="#1E3A2F" />
            <rect x={tubeEndX - 3} y={tubeY - 4} width="6" height="8" rx="1" fill="#1E3A2F" />
          </>
        ) : (
          <>
            {/* Left 1/2" Supply Manifold */}
            <line x1={tubeStartX} y1="98" x2={tubeStartX} y2="162" stroke="#1E3A2F" strokeWidth="5" strokeLinecap="round" />
            <rect x={tubeStartX - 6} y={tubeY - 6} width="12" height="12" rx="2" fill="#4E7A65" stroke="#1E3A2F" strokeWidth="1.2" />
            <text x={tubeStartX - 14} y={tubeY - 4} textAnchor="end" fontSize="11.5" fontWeight="600" fill="#1C2520">
              1/2&quot; Manifold
            </text>
            <text x={tubeStartX - 14} y={tubeY + 12} textAnchor="end" fontSize="11" fill="#5A645E" className="font-mono-num">
              {formatPressure(input.inletPressurePsi, unit)}
            </text>
            {/* Single 1/4" Branch */}
            <line x1={tubeStartX} y1={tubeY} x2={tubeEndX} y2={tubeY} stroke="#1E3A2F" strokeWidth="2.8" />
            <rect x={tubeEndX - 3} y={tubeY - 4} width="6" height="8" rx="1" fill="#1E3A2F" />
          </>
        )}

        {/* Wetting Halo & Emitter Nodes */}
        {emitterDotXs.map((ex, idx) => {
          const distRatio = isCenter
            ? Math.abs(ex - midX) / (tubeSpanW / 2)
            : (ex - tubeStartX) / tubeSpanW;
          const approxPsi = headPressurePsi - distRatio * (headPressurePsi - tailPressurePsi);
          const nodeDanger = approxPsi < 12 || !result.lengthOk || !result.flowOk;
          return (
            <g key={`em-${idx}`}>
              <circle
                cx={ex}
                cy={tubeY}
                r="13"
                fill={nodeDanger ? 'rgba(200, 109, 81, 0.18)' : 'rgba(59, 130, 166, 0.20)'}
                stroke={nodeDanger ? '#C86D51' : '#3B82A6'}
                strokeWidth="0.9"
              />
              <circle
                cx={ex}
                cy={tubeY}
                r="3.8"
                fill={nodeDanger ? '#C86D51' : '#5E8B75'}
                stroke="#1E3A2F"
                strokeWidth="1.2"
              />
            </g>
          );
        })}

        <text x={tubeEndX} y={tubeY + 26} textAnchor="end" fontSize="11.5" fill="#5A645E" className="font-mono-num">
          Tail End: {formatPressure(tailPressurePsi, unit)} • {branchEmitterCount} emitters/branch
        </text>
      </g>

      {/* Divider */}
      <line x1="48" y1="224" x2="872" y2="224" stroke="#DDD7CC" strokeWidth="1" />

      {/* Bottom Panel: Hydraulic Pressure Profile Chart */}
      <text x="54" y="250" fontSize="11.5" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        HYDRAULIC PRESSURE PROFILE ALONG BRANCH ({unit === 'metric' ? 'BAR VS M' : 'PSI VS FT'})
      </text>

      {/* Chart Frame */}
      <rect x={chartX} y={chartY} width={chartW} height={chartH} fill="#FCFBF8" stroke="#C9C1B3" strokeWidth="1" />

      {/* Horizontal Y Gridlines (0, 10, 20, 30, 40 PSI) */}
      {[0, 10, 20, 30, 40].map((psi) => {
        const y = pxY(psi);
        return (
          <g key={`yg-${psi}`}>
            <line x1={chartX} y1={y} x2={chartX + chartW} y2={y} stroke="#EAE6DD" strokeWidth="0.9" />
            <text
              x={chartX - 10}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#5A645E"
              className="font-mono-num"
            >
              {formatPressure(psi, unit)}
            </text>
          </g>
        );
      })}

      {/* 12 PSI Minimum Safe Floor Line */}
      <line
        x1={chartX}
        y1={floorY}
        x2={chartX + chartW}
        y2={floorY}
        stroke="#C86D51"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />
      <text x={chartX + 8} y={floorY - 5} fontSize="10.5" fontWeight="600" fill="#A64B31" className="font-mono-num">
        Min Safe Floor ({formatPressure(12, unit)})
      </text>

      {/* CSU 30 ft Vertical Limit Line */}
      <line
        x1={limit30X}
        y1={chartY}
        x2={limit30X}
        y2={chartY + chartH}
        stroke="#1E3A2F"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />
      <text
        x={limit30X - 6}
        y={chartY + 14}
        textAnchor="end"
        fontSize="10.5"
        fontWeight="600"
        fill="#1E3A2F"
        className="font-mono-num"
      >
        CSU {formatTubingLength(30, unit)} Limit
      </text>

      {/* Pressure Curve Area & Stroke */}
      <polygon points={areaPoints} fill={areaFill} />
      <polyline points={curvePoints} fill="none" stroke={strokeAccent} strokeWidth="2.4" strokeLinejoin="round" />

      {/* Start & End Points */}
      <circle cx={pxX(firstPt.distanceFt)} cy={pxY(firstPt.pressurePsi)} r="4.5" fill="#1E3A2F" />
      <circle cx={pxX(lastPt.distanceFt)} cy={pxY(lastPt.pressurePsi)} r="4.5" fill={strokeAccent} stroke="#FFFFFF" strokeWidth="1.2" />

      {/* X-Axis Ticks */}
      {[0, Math.round(maxX * 0.25), Math.round(maxX * 0.5), Math.round(maxX * 0.75), Math.round(maxX)].map(
        (dist, idx) => (
          <text
            key={`xt-${idx}`}
            x={pxX(dist)}
            y={chartY + chartH + 17}
            textAnchor="middle"
            fontSize="11"
            fill="#5A645E"
            className="font-mono-num"
          >
            {formatTubingLength(dist, unit)}
          </text>
        )
      )}

      {/* Bottom Legend */}
      <g transform={`translate(${(VIEW_W - 560) / 2}, ${VIEW_H - 40})`}>
        <rect x="0" y="0" width="560" height="28" rx="6" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
        <text x="14" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Branch Flow: {formatFlow(result.branchFlowGph, unit)}
        </text>
        <line x1="176" y1="6" x2="176" y2="22" stroke="#DDD7CC" />
        <line x1="190" y1="14" x2="212" y2="14" stroke={strokeAccent} strokeWidth="2.5" />
        <text x="218" y="18" fontSize="11" fill="#1C2520">
          Pressure Curve
        </text>
        <line x1="322" y1="6" x2="322" y2="22" stroke="#DDD7CC" />
        <text x="336" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Drop: {formatPressure(result.totalPressureDropPsi, unit)} ({result.flowVariationPct}% var.)
        </text>
      </g>
    </svg>
  );
}
