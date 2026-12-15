import type { LumberCutResult, PackedBoard } from '../core/lumber-cut';
import type { UnitSystem } from '../lib/unit-store';
import {
  formatBedDims,
  formatDimensionFeetInches,
  formatInches,
  formatTubingLength,
} from '../core/units';

interface LumberCutSvgProps {
  result: LumberCutResult;
  unit: UnitSystem;
}

const VIEW_W = 920;
const VIEW_H = 560;
const RULER_SIZE = 22;

function groupPackedBoards(boards: PackedBoard[]) {
  const groups: { signature: string; count: number; sample: PackedBoard }[] = [];
  for (const b of boards) {
    const sig = b.cuts.map((c) => `${c.role}:${c.lengthIn}`).join('|');
    const existing = groups.find((g) => g.signature === sig);
    if (existing) {
      existing.count += 1;
    } else {
      groups.push({ signature: sig, count: 1, sample: b });
    }
  }
  return groups;
}

export default function LumberCutSvg({ result, unit }: LumberCutSvgProps) {
  const {
    input,
    actualBoardThicknessIn,
    actualBoardWidthIn,
    finishedHeightIn,
    longCutIn,
    shortCutIn,
    stockBoards,
    materialEfficiencyPct,
    cornerPostsCount,
  } = result;

  const fmtCut = (inches: number) =>
    unit === 'metric' ? `${Math.round(inches * 25.4)} mm` : `${inches.toFixed(1)}"`;

  // Upper-Left Plan View Box (x: 78..470, y: 74..228)
  const planBayX = 86;
  const planBayY = 74;
  const planBayW = 372;
  const planBayH = 148;
  const extL = input.lengthFt * 12;
  const extW = input.widthFt * 12;
  const scale = Math.min(planBayW / extL, planBayH / extW);
  const bedW = extL * scale;
  const bedH = extW * scale;
  const bx = planBayX + (planBayW - bedW) / 2;
  const by = planBayY + (planBayH - bedH) / 2;
  const wallPx = Math.max(7, Math.min(12, actualBoardThicknessIn * scale * 1.4));

  const grouped = groupPackedBoards(stockBoards).slice(0, 5);
  const stockIn = input.stockLengthFt * 12;
  const barX = 166;
  const barW = 688;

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
      data-testid="lumber-cut-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={`Lumber cut list and 1D board nesting diagram for ${formatBedDims(input.widthFt, input.lengthFt, unit)} raised bed`}
      className="w-full h-auto block select-none"
    >
      <defs>
        <pattern id="lc-grid-minor" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#EAE6DD" strokeWidth="0.7" />
        </pattern>
        <pattern id="lc-grid-major" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="url(#lc-grid-minor)" />
          <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#DFD9CD" strokeWidth="1" />
        </pattern>
      </defs>

      <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="#FFFFFF" />
      <rect
        x={RULER_SIZE}
        y={RULER_SIZE}
        width={VIEW_W - RULER_SIZE}
        height={VIEW_H - RULER_SIZE}
        fill="url(#lc-grid-major)"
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

      {/* Upper-Left: Plan Joinery Schematic */}
      <text x="52" y="48" fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        JOINERY PLAN ({input.joinery === 'corner-post' ? '4×4 FLUSH CORNER POST' : 'BUTT-JOINT'})
      </text>

      <rect x={bx} y={by} width={bedW} height={bedH} fill="#D4B486" stroke="#96744D" strokeWidth="1.2" />
      <rect
        x={bx + wallPx}
        y={by + wallPx}
        width={bedW - 2 * wallPx}
        height={bedH - 2 * wallPx}
        fill="#FCFBF8"
        stroke="#96744D"
        strokeWidth="1"
      />
      {/* 4x4 Corner Posts */}
      {[
        [bx + wallPx, by + wallPx],
        [bx + bedW - wallPx - 10, by + wallPx],
        [bx + wallPx, by + bedH - wallPx - 10],
        [bx + bedW - wallPx - 10, by + bedH - wallPx - 10],
      ].map(([px, py], i) => (
        <rect
          key={`post-${i}`}
          x={input.joinery === 'corner-post' ? (i % 2 === 0 ? bx : bx + bedW - 12) : px}
          y={input.joinery === 'corner-post' ? (i < 2 ? by : by + bedH - 12) : py}
          width="11"
          height="11"
          fill="#8E6C47"
          stroke="#5C4226"
          strokeWidth="1"
        />
      ))}
      {/* Mid-wall braces if >= 8 ft */}
      {input.lengthFt >= 8 && (
        <>
          <rect x={bx + bedW / 2 - 5} y={by + wallPx} width="10" height="9" fill="#8E6C47" stroke="#5C4226" strokeWidth="1" />
          <rect x={bx + bedW / 2 - 5} y={by + bedH - wallPx - 9} width="10" height="9" fill="#8E6C47" stroke="#5C4226" strokeWidth="1" />
        </>
      )}

      <text x={bx + bedW / 2} y={by - 10} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#1C2520" className="font-mono-num">
        Long Cut: {fmtCut(longCutIn)} ({formatDimensionFeetInches(input.lengthFt, unit)})
      </text>
      <text
        x={bx - 14}
        y={by + bedH / 2}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="#1C2520"
        className="font-mono-num"
        transform={`rotate(-90 ${bx - 14} ${by + bedH / 2})`}
      >
        Short: {fmtCut(shortCutIn)}
      </text>

      {/* Upper-Right: Cross-Section Stack */}
      <text x="530" y="48" fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        WALL SECTION ({input.tiers} &times; {input.boardProfile.toUpperCase()})
      </text>
      <rect x="530" y="64" width="334" height="164" rx="8" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />

      {Array.from({ length: input.tiers }, (_, tIdx) => {
        const tierH = 34;
        const totalStackH = input.tiers * tierH;
        const startY = 148 - totalStackH / 2 + tIdx * tierH;
        return (
          <g key={`tier-${tIdx}`}>
            <rect x="576" y={startY} width="26" height={tierH - 2} fill="#D4B486" stroke="#8E6C47" strokeWidth="1.2" />
            <text x="614" y={startY + 21} fontSize="11.5" fill="#1C2520" className="font-mono-num">
              Tier {tIdx + 1}: {fmtCut(actualBoardThicknessIn)} &times; {fmtCut(actualBoardWidthIn)}
            </text>
          </g>
        );
      })}
      <text x="576" y="216" fontSize="11" fontWeight="600" fill="#1E3A2F" className="font-mono-num">
        Finished Wall Height: {formatInches(finishedHeightIn, unit)} &bull; {cornerPostsCount} Posts
      </text>

      {/* Divider */}
      <line x1="48" y1="246" x2="872" y2="246" stroke="#DDD7CC" strokeWidth="1" />

      {/* Lower Panel: 1D Stock Board Nesting Diagram */}
      <text x="52" y="272" fontSize="11" fontWeight="700" fill="#5A645E" letterSpacing="0.06em">
        1D STOCK BOARD NESTING ({stockBoards.length} &times;{' '}
        {formatTubingLength(input.stockLengthFt, unit).toUpperCase()} BOARDS, {fmtCut(input.kerfIn)}{' '}
        KERF)
      </text>

      {grouped.map((grp, gIdx) => {
        const rowY = 292 + gIdx * 42;
        let cursorX = barX;
        return (
          <g key={`grp-${gIdx}`}>
            <text x="52" y={rowY + 18} fontSize="12" fontWeight="700" fill="#1E3A2F" className="font-mono-num">
              {grp.count}&times; Stock #{gIdx + 1}
            </text>
            <rect x={barX} y={rowY} width={barW} height="28" rx="4" fill="#FAF9F5" stroke="#C9C1B3" strokeWidth="1" />
            {grp.sample.cuts.map((cut, cIdx) => {
              const segW = Math.max(20, (cut.lengthIn / stockIn) * barW);
              const xPos = cursorX;
              cursorX += segW + 2;
              return (
                <g key={`cut-${gIdx}-${cIdx}`}>
                  <rect
                    x={xPos + 1}
                    y={rowY + 2}
                    width={Math.max(12, segW - 2)}
                    height="24"
                    rx="3"
                    fill={cut.role === 'long-side' ? '#1E3A2F' : '#3B82A6'}
                  />
                  <text
                    x={xPos + segW / 2}
                    y={rowY + 18}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#FFFFFF"
                    className="font-mono-num"
                  >
                    {fmtCut(cut.lengthIn)}
                  </text>
                </g>
              );
            })}
            {grp.sample.offcutIn > 0.5 && (() => {
              const offcutPx = (grp.sample.offcutIn / stockIn) * barW;
              const label = offcutPx >= 72 ? `Offcut ${fmtCut(grp.sample.offcutIn)}` : `${fmtCut(grp.sample.offcutIn)}`;
              return (
                <text
                  x={offcutPx >= 42 ? barX + barW - 6 : barX + barW + 6}
                  y={rowY + 18}
                  textAnchor={offcutPx >= 42 ? 'end' : 'start'}
                  fontSize="10"
                  fontWeight="600"
                  fill="#A64B31"
                  className="font-mono-num"
                >
                  {label}
                </text>
              );
            })()}
          </g>
        );
      })}

      {/* Bottom Legend */}
      <g transform={`translate(${(VIEW_W - 560) / 2}, ${VIEW_H - 40})`}>
        <rect x="0" y="0" width="560" height="28" rx="6" fill="#FAF9F5" stroke="#DDD7CC" strokeWidth="1" />
        <rect x="14" y="9" width="14" height="10" rx="2" fill="#1E3A2F" />
        <text x="34" y="18" fontSize="11" fill="#1C2520">
          Long Side
        </text>
        <rect x="108" y="9" width="14" height="10" rx="2" fill="#3B82A6" />
        <text x="128" y="18" fontSize="11" fill="#1C2520">
          Short End
        </text>
        <line x1="204" y1="6" x2="204" y2="22" stroke="#DDD7CC" />
        <text x="218" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Yield: {materialEfficiencyPct}%
        </text>
        <line x1="322" y1="6" x2="322" y2="22" stroke="#DDD7CC" />
        <text x="336" y="18" fontSize="11" fill="#1C2520" className="font-mono-num">
          Total: {stockBoards.length} Boards @ {formatTubingLength(input.stockLengthFt, unit)}
        </text>
      </g>
    </svg>
  );
}
