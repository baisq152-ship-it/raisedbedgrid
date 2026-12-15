import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type SetStateAction,
} from 'react';
import { Printer, Copy, Check, X } from 'lucide-react';
import {
  calculateLumberCut,
  formatCutListText,
  type BoardProfile,
  type JoineryType,
  type LumberCutInput,
  type WoodSpecies,
} from '../core/lumber-cut';
import {
  formatAreaSqFt,
  formatBedDims,
  formatDimensionFeetInches,
  formatInches,
  formatLength,
  formatTubingLength,
} from '../core/units';
import {
  buildFullShareUrl,
  buildToolHref,
  parseLumberCutParams,
  registerActiveShareUrlProvider,
  serializeLumberCutParams,
} from '../lib/tool-params';
import { useUnitSystem } from '../lib/unit-store';
import LumberCutSvg from './LumberCutSvg';
import DownloadPngButton from './DownloadPngButton';
import RelatedToolsBar from './RelatedToolsBar';
import ShareLinkButton from './ShareLinkButton';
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
  syncUrl?: boolean;
}

export default function LumberCutWorkbench({
  initialInput,
  headingTag = 'h1',
  syncUrl = true,
}: LumberCutWorkbenchProps = {}) {
  const [unit] = useUnitSystem();
  const [input, setInputRaw] = useState<LumberCutInput>(() => ({ ...DEFAULT_INPUT, ...initialInput }));
  const [copied, setCopied] = useState(false);
  const [convertedFrom, setConvertedFrom] = useState<{
    shape: 'l-shape' | 'u-shape';
    origAreaSqFt?: number;
  } | null>(null);
  const svgStageRef = useRef<HTMLDivElement>(null);
  const isDirtyRef = useRef(false);
  const HeadingTag = headingTag;

  const setInput = useCallback((updater: SetStateAction<LumberCutInput>) => {
    isDirtyRef.current = true;
    setInputRaw(updater);
  }, []);

  useEffect(() => {
    if (!syncUrl) return;
    try {
      const parsed = parseLumberCutParams(window.location.search);
      if (parsed.hasParams && Object.keys(parsed.patch).length > 0) {
        setInputRaw((prev) => ({ ...prev, ...parsed.patch }));
      }
      if (parsed.fromShape) {
        setConvertedFrom({ shape: parsed.fromShape, origAreaSqFt: parsed.origAreaSqFt });
      }
    } catch {
      // Ignore malformed URL params
    }
  }, [syncUrl]);

  useEffect(() => {
    if (!syncUrl || !isDirtyRef.current) return;
    try {
      const nextUrl = buildToolHref(window.location.pathname, serializeLumberCutParams(input, unit));
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history API errors
    }
  }, [input, unit, syncUrl]);

  const getShareUrl = useCallback(
    () => buildFullShareUrl('/lumber-cut/', serializeLumberCutParams(input, unit)),
    [input, unit]
  );

  useEffect(() => registerActiveShareUrlProvider(getShareUrl), [getShareUrl]);

  const result = useMemo(() => calculateLumberCut(input, unit), [input, unit]);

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
              {result.stockBoards.length} Boards @ {formatTubingLength(input.stockLengthFt, unit)} &bull;{' '}
              {result.materialEfficiencyPct}% Yield
            </div>
            <div className="text-[#5A645E]">Est. Total: ${result.estimatedCostUsd.toFixed(2)}</div>
          </div>
        </div>
      </div>

      {convertedFrom && (
        <div className="no-print flex items-center justify-between gap-3 rounded-[10px] border border-[#3B82A6]/40 bg-[#F2F7FA] px-4 py-2.5 text-[13px] text-[#1C2520]">
          <span>
            Area-matched from{' '}
            <strong>{convertedFrom.shape === 'l-shape' ? 'L-Shape' : 'U-Shape'}</strong> bed
            {convertedFrom.origAreaSqFt
              ? ` (${formatAreaSqFt(convertedFrom.origAreaSqFt, unit)} net soil cavity)`
              : ''}{' '}
            &rarr;{' '}
            <strong className="font-mono-num">
              {formatBedDims(input.widthFt, input.lengthFt, unit)}
            </strong>{' '}
            rectangular lumber cut list.
          </span>
          <button
            type="button"
            onClick={() => setConvertedFrom(null)}
            aria-label="Dismiss conversion notice"
            className="text-[#5A645E] hover:text-[#1C2520] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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
                      {formatTubingLength(st, unit)}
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
                <dt className="text-[#46504A]">
                  • Stock Boards ({formatTubingLength(input.stockLengthFt, unit)}):
                </dt>
                <dd data-testid="lc-board-count" className="font-mono-num font-semibold text-[#1E3A2F]">
                  {result.stockBoards.length} boards
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">• 4&times;4 Posts:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {result.cornerPostsCount} cuts ({result.hardware[1]?.quantity ?? 1} stock)
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">
                  • {unit === 'metric' ? '76 mm' : '3"'} Deck Screws:
                </dt>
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
                Raised Bed Lumber Cut List &amp; Nesting (
                {formatDimensionFeetInches(input.widthFt, unit)} &times;{' '}
                {formatDimensionFeetInches(input.lengthFt, unit)})
              </HeadingTag>
              <p className="mt-0.5 text-[12.5px] text-[#5A645E] font-mono-num">
                {input.tiers}&times; {input.boardProfile.toUpperCase()} &mdash;{' '}
                {result.stockBoards.length} Stock Boards @{' '}
                {formatTubingLength(input.stockLengthFt, unit)} &bull; {result.materialEfficiencyPct}%
                Yield
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-[8px] border border-[#1E3A2F] bg-[#1E3A2F] px-2.5 sm:px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-white hover:bg-[#162B23] transition-colors cursor-pointer whitespace-nowrap min-w-0"
              >
                <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>
                  Print<span className="hidden sm:inline"> Cut</span> Sheet
                </span>
              </button>
              <DownloadPngButton
                containerRef={svgStageRef}
                title={`Raised Bed Lumber Cut List (${formatBedDims(input.widthFt, input.lengthFt, unit)})`}
                subtitle={`${input.tiers}× ${input.boardProfile.toUpperCase()} • ${
                  result.stockBoards.length
                } Boards @ ${formatTubingLength(input.stockLengthFt, unit)} • ${result.materialEfficiencyPct}% Yield`}
                filename={buildBlueprintFilename(
                  'lumber-cut',
                  `${input.widthFt}x${input.lengthFt}-${input.boardProfile}`
                )}
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-[8px] border border-[#DDD7CC] bg-white px-2.5 sm:px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-[#1C2520] hover:border-[#1E3A2F] hover:text-[#1E3A2F] transition-colors cursor-pointer whitespace-nowrap min-w-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1E3A2F] shrink-0" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#5A645E] shrink-0" />
                    <span>Copy Cut List</span>
                  </>
                )}
              </button>
              <ShareLinkButton getShareUrl={getShareUrl} />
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
              {result.hardware.map((item, idx) => (
                <tr key={idx}>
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

      <RelatedToolsBar
        context={{
          currentTool: 'lumber-cut',
          unit,
          lengthFt: input.lengthFt,
          widthFt: input.widthFt,
          heightIn: Math.round(result.finishedHeightIn),
          lateralRunLengthFt: input.lengthFt,
        }}
        headingLabel={`${formatBedDims(input.widthFt, input.lengthFt, unit)} Bed`}
      />
    </div>
  );
}
