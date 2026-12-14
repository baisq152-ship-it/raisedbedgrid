import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { Printer, Copy, Check } from 'lucide-react';
import {
  calculateLumberCut,
  formatCutListText,
  type BoardProfile,
  type JoineryType,
  type LumberCutInput,
  type WoodSpecies,
} from '../core/lumber-cut';
import { formatDimensionFeetInches, formatInches, formatLength } from '../core/units';
import { useUnitSystem } from '../lib/unit-store';
import LumberCutSvg from './LumberCutSvg';
import DownloadPngButton from './DownloadPngButton';
import { buildBlueprintFilename } from '../lib/export-blueprint-png';

const DEFAULT_INPUT: LumberCutInput = {
  lengthFt: 8,
  widthFt: 4,
  boardProfile: '2x6',
  tiers: 2,
  joinery: 'butt-joint',
  stockLengthFt: 8,
  kerfIn: 0.125,
  woodSpecies: 'cedar',
};

function sliderStyle(value: number, min: number, max: number): CSSProperties {
  const pct = ((value - min) / (max - min)) * 100;
  return { '--slider-pct': `${Math.max(0, Math.min(100, pct))}%` } as CSSProperties;
}

export interface LumberCutWorkbenchProps {
  initialInput?: Partial<LumberCutInput>;
  headingTag?: 'h1' | 'h2';
}

export default function LumberCutWorkbench({
  initialInput,
  headingTag = 'h1',
}: LumberCutWorkbenchProps = {}) {
  const [unit] = useUnitSystem();
  const [input, setInput] = useState<LumberCutInput>(() => ({ ...DEFAULT_INPUT, ...initialInput }));
  const [copied, setCopied] = useState(false);
  const svgStageRef = useRef<HTMLDivElement>(null);
  const HeadingTag = headingTag;

  const result = useMemo(() => calculateLumberCut(input), [input]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatCutListText(result, unit));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      {/* Print-Only Header */}
      <div className="print-only border-b-2 border-[#1E3A2F] pb-3 mb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="font-[family-name:var(--font-display)] text-[22px] font-semibold text-[#1E3A2F]">
              RaisedBedGrid — Raised Bed Lumber Cut Sheet
            </div>
            <p className="text-[12px] font-mono-num text-[#5A645E]">
              {formatDimensionFeetInches(input.widthFt, unit)} &times;{' '}
              {formatDimensionFeetInches(input.lengthFt, unit)} &bull; Height:{' '}
              {formatInches(result.finishedHeightIn, unit)} ({input.tiers}&times; {input.boardProfile})
            </p>
          </div>
          <div className="text-right font-mono-num text-[12px]">
            <div className="font-semibold text-[#1C2520]">
              {result.stockBoards.length} Boards @ {input.stockLengthFt}&apos; &bull;{' '}
              {result.materialEfficiencyPct}% Yield
            </div>
            <div className="text-[#5A645E]">Est. Total: ${result.estimatedCostUsd.toFixed(2)}</div>
          </div>
        </div>
      </div>

      <section
        aria-label="Lumber Cut List Workbench"
        className="grid grid-cols-1 lg:grid-cols-[336px_minmax(0,1fr)] gap-6 items-start"
      >
        <aside className="no-print rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-5 space-y-5">
          <div className="space-y-4">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Bed Dimensions
            </h2>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="lc-len" className="font-medium text-[#1C2520]">
                  Length:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatLength(input.lengthFt, unit)}
                </span>
              </div>
              <input
                id="lc-len"
                type="range"
                min={2}
                max={16}
                step={1}
                value={input.lengthFt}
                style={sliderStyle(input.lengthFt, 2, 16)}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, lengthFt: Number(e.target.value) }))
                }
                className="bp-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="lc-wid" className="font-medium text-[#1C2520]">
                  Width:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatLength(input.widthFt, unit)}
                </span>
              </div>
              <input
                id="lc-wid"
                type="range"
                min={2}
                max={6}
                step={0.5}
                value={input.widthFt}
                style={sliderStyle(input.widthFt, 2, 6)}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, widthFt: Number(e.target.value) }))
                }
                className="bp-slider"
              />
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          <div className="space-y-3.5">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Lumber &amp; Joinery
            </h2>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">Board Profile:</div>
              <div className="grid grid-cols-4 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                {(['2x6', '2x8', '2x10', '2x12'] as BoardProfile[]).map((prof) => (
                  <button
                    key={prof}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, boardProfile: prof }))}
                    className={`py-1.5 text-[12px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer ${
                      input.boardProfile === prof
                        ? 'bg-[#1E3A2F] text-white'
                        : 'text-[#5A645E] hover:text-[#1C2520]'
                    }`}
                  >
                    {prof}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">Tiers:</div>
                <div className="grid grid-cols-3 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                  {([1, 2, 3] as (1 | 2 | 3)[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setInput((prev) => ({ ...prev, tiers: t }))}
                      className={`py-1.5 text-[12px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer ${
                        input.tiers === t
                          ? 'bg-[#1E3A2F] text-white'
                          : 'text-[#5A645E] hover:text-[#1C2520]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">Stock Len:</div>
                <div className="grid grid-cols-3 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                  {([8, 10, 12] as (8 | 10 | 12)[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setInput((prev) => ({ ...prev, stockLengthFt: st }))}
                      className={`py-1.5 text-[12px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer ${
                        input.stockLengthFt === st
                          ? 'bg-[#1E3A2F] text-white'
                          : 'text-[#5A645E] hover:text-[#1C2520]'
                      }`}
                    >
                      {st}&apos;
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">Joinery:</div>
              <div className="grid grid-cols-2 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                {(['butt-joint', 'corner-post'] as JoineryType[]).map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, joinery: j }))}
                    className={`py-1.5 text-[12px] font-medium rounded-[6px] transition-colors cursor-pointer ${
                      input.joinery === j
                        ? 'bg-[#1E3A2F] text-white'
                        : 'text-[#5A645E] hover:text-[#1C2520]'
                    }`}
                  >
                    {j === 'butt-joint' ? 'Butt Joint' : 'Corner Post'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="lc-species" className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Lumber Species:
              </label>
              <select
                id="lc-species"
                value={input.woodSpecies}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, woodSpecies: e.target.value as WoodSpecies }))
                }
                className="bp-select w-full rounded-[8px] border border-[#DDD7CC] px-3 py-2 text-[13.5px]"
              >
                <option value="cedar">Western Red Cedar</option>
                <option value="douglas-fir">Untreated Douglas Fir</option>
                <option value="redwood">Garden Redwood</option>
              </select>
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
                Lumberyard Summary
              </h2>
              <span className="rounded-[5px] bg-[#C86D51] px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase text-white">
                Estimate
              </span>
            </div>

            <dl className="space-y-1.5 text-[13px]">
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">• Finished Height:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {formatInches(result.finishedHeightIn, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">• Stock Boards ({input.stockLengthFt}&apos;):</dt>
                <dd data-testid="lc-board-count" className="font-mono-num font-semibold text-[#1E3A2F]">
                  {result.stockBoards.length} boards
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">• 4&times;4 Posts:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {result.cornerPostsCount} pcs
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">• 3&quot; Deck Screws:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {result.deckScrewsCount} pcs
                </dd>
              </div>
              <div className="flex items-baseline justify-between pt-1.5 border-t border-[#DDD7CC]/80">
                <dt className="font-medium text-[#1C2520]">• Board Yield:</dt>
                <dd className="font-mono-num font-semibold text-[#1E3A2F]">
                  {result.materialEfficiencyPct}%
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="font-medium text-[#1C2520]">• Est. Cost:</dt>
                <dd className="font-mono-num font-semibold text-[#1C2520]">
                  ${result.estimatedCostUsd.toFixed(2)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Right SVG Card */}
        <div className="print-blueprint-wrapper rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-3.5">
            <div>
              <HeadingTag className="font-[family-name:var(--font-display)] text-[19px] sm:text-[21px] font-semibold leading-tight tracking-[-0.015em] text-[#1E3A2F]">
                Raised Bed Lumber Cut List &amp; Nesting ({input.widthFt}&apos; &times;{' '}
                {input.lengthFt}&apos;)
              </HeadingTag>
              <p className="mt-0.5 text-[12.5px] text-[#5A645E] font-mono-num">
                {input.tiers}&times; {input.boardProfile.toUpperCase()} &mdash;{' '}
                {result.stockBoards.length} Stock Boards @ {input.stockLengthFt}&apos; &bull;{' '}
                {result.materialEfficiencyPct}% Yield
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-[8px] bg-[#1E3A2F] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[#162B23] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                <span>Print Cut Sheet</span>
              </button>
              <DownloadPngButton
                containerRef={svgStageRef}
                title={`Raised Bed Lumber Cut List (${input.widthFt}' × ${input.lengthFt}')`}
                subtitle={`${input.tiers}× ${input.boardProfile.toUpperCase()} • ${
                  result.stockBoards.length
                } Boards @ ${input.stockLengthFt}' • ${result.materialEfficiencyPct}% Yield`}
                filename={buildBlueprintFilename(
                  'lumber-cut',
                  `${input.widthFt}x${input.lengthFt}-${input.boardProfile}`
                )}
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#DDD7CC] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1C2520] hover:border-[#1E3A2F] hover:text-[#1E3A2F] transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#1E3A2F]" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#5A645E]" />
                    <span>Copy Cut List</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div ref={svgStageRef} className="print-svg-stage bg-white p-2 sm:p-3">
            <LumberCutSvg result={result} unit={unit} />
          </div>
        </div>
      </section>

      {/* Hardware Table */}
      <section className="no-print rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden">
        <div className="border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-3.5">
          <h2 className="font-[family-name:var(--font-display)] text-[18px] font-medium text-[#1C2520]">
            Lumberyard Shopping &amp; Fastener List
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[#DDD7CC] bg-[#FAF9F5]/60 text-[12px] font-semibold text-[#5A645E]">
                <th className="py-2.5 pl-5 pr-3">Material</th>
                <th className="py-2.5 px-3">Specification</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Est. Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7CC]/70">
              {result.hardware.map((item) => (
                <tr key={item.name}>
                  <td className="py-2.5 pl-5 pr-3 font-medium text-[#1C2520]">{item.name}</td>
                  <td className="py-2.5 px-3 font-mono-num text-[#46504A]">{item.spec}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#1E3A2F]">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-2.5 pl-3 pr-5 text-right font-mono-num font-medium text-[#1C2520]">
                    ${item.lineTotalUsd.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
