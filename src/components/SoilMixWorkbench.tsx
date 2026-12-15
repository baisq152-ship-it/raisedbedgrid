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
  calculateSoilMix,
  formatSoilMixText,
  type SoilMixInput,
  type SoilRecipeId,
} from '../core/soil-mix';
import {
  formatAreaSqFt,
  formatBagSize,
  formatBedDims,
  formatBulkSoilVolume,
  formatDimensionFeetInches,
  formatInches,
  formatLength,
  formatVolumeSoil,
  formatWeightLbs,
} from '../core/units';
import {
  buildFullShareUrl,
  buildToolHref,
  parseSoilMixParams,
  registerActiveShareUrlProvider,
  serializeSoilMixParams,
} from '../lib/tool-params';
import { useUnitSystem } from '../lib/unit-store';
import SoilMixSvg from './SoilMixSvg';
import DownloadPngButton from './DownloadPngButton';
import RelatedToolsBar from './RelatedToolsBar';
import ShareLinkButton from './ShareLinkButton';
import { buildBlueprintFilename } from '../lib/export-blueprint-png';

const DEFAULT_INPUT: SoilMixInput = {
  lengthFt: 8,
  widthFt: 4,
  heightIn: 12,
  bedCount: 1,
  wallThicknessIn: 1.5,
  topHeadspaceIn: 1.5,
  bottomFillerIn: 0,
  recipe: 'mels-mix',
  bagSizeCuFt: 1.5,
  includeSettlingBuffer: true,
  cornerStyle: 'square',
};

function sliderStyle(value: number, min: number, max: number): CSSProperties {
  if (max <= min) return { '--slider-pct': '0%' } as CSSProperties;
  const pct = ((value - min) / (max - min)) * 100;
  return { '--slider-pct': `${Math.max(0, Math.min(100, pct))}%` } as CSSProperties;
}

export interface SoilMixWorkbenchProps {
  initialInput?: Partial<SoilMixInput>;
  headingTag?: 'h1' | 'h2';
  syncUrl?: boolean;
}

export default function SoilMixWorkbench({
  initialInput,
  headingTag = 'h1',
  syncUrl = true,
}: SoilMixWorkbenchProps = {}) {
  const [unit] = useUnitSystem();
  const [input, setInputRaw] = useState<SoilMixInput>(() => ({ ...DEFAULT_INPUT, ...initialInput }));
  const [copied, setCopied] = useState(false);
  const [convertedFrom, setConvertedFrom] = useState<{
    shape: 'l-shape' | 'u-shape';
    origAreaSqFt?: number;
  } | null>(null);
  const svgStageRef = useRef<HTMLDivElement>(null);
  const isDirtyRef = useRef(false);
  const HeadingTag = headingTag;

  const setInput = useCallback((updater: SetStateAction<SoilMixInput>) => {
    isDirtyRef.current = true;
    setInputRaw(updater);
  }, []);

  useEffect(() => {
    if (!syncUrl) return;
    try {
      const parsed = parseSoilMixParams(window.location.search);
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
      const nextUrl = buildToolHref(window.location.pathname, serializeSoilMixParams(input, unit));
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history API errors
    }
  }, [input, unit, syncUrl]);

  const getShareUrl = useCallback(
    () => buildFullShareUrl('/soil-mix/', serializeSoilMixParams(input, unit)),
    [input, unit]
  );

  useEffect(() => registerActiveShareUrlProvider(getShareUrl), [getShareUrl]);

  const result = useMemo(() => calculateSoilMix(input), [input]);
  const maxBottomFiller = Math.max(
    0,
    Math.min(16, Math.floor(input.heightIn - input.topHeadspaceIn - 2))
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatSoilMixText(result, unit));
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
              RaisedBedGrid — Raised Bed Soil Volume &amp; Mix Sheet
            </div>
            <p className="text-[12px] font-mono-num text-[#5A645E]">
              {input.bedCount}&times; ({formatDimensionFeetInches(input.widthFt, unit)} &times;{' '}
              {formatDimensionFeetInches(input.lengthFt, unit)} &times;{' '}
              {formatInches(input.heightIn, unit)})
            </p>
          </div>
          <div className="text-right font-mono-num text-[12px]">
            <div className="font-semibold text-[#1C2520]">
              {formatVolumeSoil(result.totalWithSettlingCuFt, unit)} (
              {formatBulkSoilVolume(result.totalWithSettlingCuFt, unit)})
            </div>
            <div className="text-[#5A645E]">
              {result.retailBagCount} Bags @ {formatBagSize(input.bagSizeCuFt, unit)} &bull; Est. $
              {result.estimatedCostUsd.toFixed(2)}
            </div>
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
            <strong className="font-mono-num">{formatBedDims(input.widthFt, input.lengthFt, unit)}</strong>{' '}
            equivalent cavity for accurate soil volume.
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
        aria-label="Soil Mix Calculator Workbench"
        className="grid grid-cols-1 lg:grid-cols-[336px_minmax(0,1fr)] gap-6 items-start"
      >
        <aside className="no-print rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-5 space-y-5">
          <div className="space-y-4">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Bed Cavity
            </h2>

            {/* Quick Kit Presets (Wood & Popular Modular Metal Beds) */}
            <div>
              <div className="text-[12px] font-medium text-[#5A645E] mb-1.5">Quick Kit Presets:</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    {
                      label: '4×8 Wood (12")',
                      patch: {
                        lengthFt: 8,
                        widthFt: 4,
                        heightIn: 12,
                        wallThicknessIn: 1.5,
                        bottomFillerIn: 0,
                        cornerStyle: 'square' as const,
                      },
                    },
                    {
                      label: 'Vego 17" (3.5×6.5)',
                      patch: {
                        lengthFt: 6.5,
                        widthFt: 3.5,
                        heightIn: 17,
                        wallThicknessIn: 0.1,
                        bottomFillerIn: 0,
                        cornerStyle: 'rounded' as const,
                      },
                    },
                    {
                      label: 'Vego 32" Tall',
                      patch: {
                        lengthFt: 6.5,
                        widthFt: 3.5,
                        heightIn: 32,
                        wallThicknessIn: 0.1,
                        bottomFillerIn: 14,
                        cornerStyle: 'rounded' as const,
                      },
                    },
                    {
                      label: 'Birdies 29" (3×6)',
                      patch: {
                        lengthFt: 6,
                        widthFt: 3,
                        heightIn: 29,
                        wallThicknessIn: 0.1,
                        bottomFillerIn: 13,
                        cornerStyle: 'rounded' as const,
                      },
                    },
                  ] as const
                ).map((preset) => {
                  const active =
                    input.lengthFt === preset.patch.lengthFt &&
                    input.widthFt === preset.patch.widthFt &&
                    input.heightIn === preset.patch.heightIn &&
                    Math.abs(input.wallThicknessIn - preset.patch.wallThicknessIn) < 0.05;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setInput((prev) => ({ ...prev, ...preset.patch }))}
                      className={`rounded-[7px] border px-2 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1E3A2F] bg-[#1E3A2F] text-white'
                          : 'border-[#DDD7CC] bg-white text-[#1C2520] hover:border-[#1E3A2F]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Wall Construction Toggle */}
            <div>
              <div className="text-[12px] font-medium text-[#5A645E] mb-1.5">Wall Construction:</div>
              <div className="grid grid-cols-2 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setInput((prev) => ({
                      ...prev,
                      wallThicknessIn: 1.5,
                      cornerStyle: 'square',
                    }))
                  }
                  className={`rounded-[6px] py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    input.wallThicknessIn > 0.25
                      ? 'bg-[#1E3A2F] text-white'
                      : 'text-[#5A645E] hover:text-[#1C2520]'
                  }`}
                >
                  {unit === 'metric' ? 'Wood 38 mm' : 'Wood 1.5"'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInput((prev) => ({
                      ...prev,
                      wallThicknessIn: 0.1,
                      cornerStyle: 'rounded',
                    }))
                  }
                  className={`rounded-[6px] py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    input.wallThicknessIn <= 0.25
                      ? 'bg-[#1E3A2F] text-white'
                      : 'text-[#5A645E] hover:text-[#1C2520]'
                  }`}
                >
                  {unit === 'metric' ? 'Metal 2.5 mm Oval' : 'Metal 0.1" Oval'}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="sm-len" className="font-medium text-[#1C2520]">
                  Length:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatLength(input.lengthFt, unit)}
                </span>
              </div>
              <input
                id="sm-len"
                type="range"
                min={2}
                max={24}
                step={0.5}
                value={input.lengthFt}
                style={sliderStyle(input.lengthFt, 2, 24)}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, lengthFt: Number(e.target.value) }))
                }
                className="bp-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="sm-wid" className="font-medium text-[#1C2520]">
                  Width:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatLength(input.widthFt, unit)}
                </span>
              </div>
              <input
                id="sm-wid"
                type="range"
                min={1.5}
                max={8}
                step={0.5}
                value={input.widthFt}
                style={sliderStyle(input.widthFt, 1.5, 8)}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, widthFt: Number(e.target.value) }))
                }
                className="bp-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="sm-height" className="font-medium text-[#1C2520]">
                  Bed Height:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatInches(input.heightIn, unit)}
                </span>
              </div>
              <input
                id="sm-height"
                type="range"
                min={6}
                max={36}
                step={1}
                value={input.heightIn}
                style={sliderStyle(input.heightIn, 6, 36)}
                onChange={(e) => {
                  const nextH = Number(e.target.value);
                  setInput((prev) => {
                    const nextMaxFiller = Math.max(
                      0,
                      Math.min(16, Math.floor(nextH - prev.topHeadspaceIn - 2))
                    );
                    return {
                      ...prev,
                      heightIn: nextH,
                      bottomFillerIn: Math.min(prev.bottomFillerIn, nextMaxFiller),
                    };
                  });
                }}
                className="bp-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="sm-count" className="font-medium text-[#1C2520]">
                  Number of Beds:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {input.bedCount}
                </span>
              </div>
              <input
                id="sm-count"
                type="range"
                min={1}
                max={12}
                step={1}
                value={input.bedCount}
                style={sliderStyle(input.bedCount, 1, 12)}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, bedCount: Number(e.target.value) }))
                }
                className="bp-slider"
              />
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          <div className="space-y-3.5">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Fill &amp; Recipe
            </h2>

            <div>
              <label htmlFor="sm-recipe" className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Soil Recipe:
              </label>
              <select
                id="sm-recipe"
                value={input.recipe}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, recipe: e.target.value as SoilRecipeId }))
                }
                className="bp-select w-full rounded-[8px] border border-[#DDD7CC] px-3 py-2 text-[13px]"
              >
                <option value="mels-mix">Mel&apos;s Mix (1/3 Compost, Peat/Coir, Verm.)</option>
                <option value="topsoil-compost">60/40 Topsoil &amp; Compost</option>
                <option value="container-light">50/30/20 Lightweight Potting</option>
              </select>
            </div>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Retail Bag Size:
              </div>
              <div className="grid grid-cols-3 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                {([1.0, 1.5, 2.0] as (1.0 | 1.5 | 2.0)[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, bagSizeCuFt: sz }))}
                    className={`py-1.5 text-[12px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer ${
                      input.bagSizeCuFt === sz
                        ? 'bg-[#1E3A2F] text-white'
                        : 'text-[#5A645E] hover:text-[#1C2520]'
                    }`}
                  >
                    {formatBagSize(sz, unit)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[13px] mb-1">
                <label htmlFor="sm-filler" className="font-medium text-[#1C2520]">
                  Bottom Logs / Filler:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatInches(result.input.bottomFillerIn, unit)}
                </span>
              </div>
              <input
                id="sm-filler"
                type="range"
                min={0}
                max={maxBottomFiller}
                step={1}
                disabled={maxBottomFiller === 0}
                value={Math.min(input.bottomFillerIn, maxBottomFiller)}
                style={sliderStyle(
                  Math.min(input.bottomFillerIn, maxBottomFiller),
                  0,
                  maxBottomFiller
                )}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, bottomFillerIn: Number(e.target.value) }))
                }
                className="bp-slider disabled:opacity-45"
              />
            </div>

            <label className="flex items-center gap-2.5 text-[13px] text-[#1C2520] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={input.includeSettlingBuffer}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, includeSettlingBuffer: e.target.checked }))
                }
                className="h-4 w-4 rounded border-[#DDD7CC] accent-[#1E3A2F]"
              />
              <span>Include +10% settling allowance</span>
            </label>
          </div>

          <hr className="border-[#DDD7CC]" />

          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
                Soil Volume Summary
              </h2>
              <span className="rounded-[5px] bg-[#C86D51] px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase text-white">
                Estimate
              </span>
            </div>

            <dl className="space-y-1.5 text-[13px]">
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">• Soil Needed:</dt>
                <dd data-testid="sm-total-volume" className="font-mono-num font-semibold text-[#1E3A2F]">
                  {formatVolumeSoil(result.totalWithSettlingCuFt, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">
                  {unit === 'metric' ? '• Cubic Meters:' : '• Cubic Yards:'}
                </dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {formatBulkSoilVolume(result.totalWithSettlingCuFt, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">• Retail Bags:</dt>
                <dd data-testid="sm-bag-count" className="font-mono-num font-semibold text-[#1C2520]">
                  {result.retailBagCount} bags
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-[#46504A]">• Wet Weight:</dt>
                <dd data-testid="sm-wet-weight" className="font-mono-num font-medium text-[#1C2520]">
                  {formatWeightLbs(result.estimatedWetWeightLbs, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between pt-1.5 border-t border-[#DDD7CC]/80">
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
                Raised Bed Soil Volume &amp; Mel&apos;s Mix ({input.bedCount}&times;{' '}
                {formatBedDims(input.widthFt, input.lengthFt, unit)})
              </HeadingTag>
              <p className="mt-0.5 text-[12.5px] text-[#5A645E] font-mono-num">
                {formatVolumeSoil(result.totalWithSettlingCuFt, unit)} (
                {formatBulkSoilVolume(result.totalWithSettlingCuFt, unit)}) &mdash;{' '}
                {result.retailBagCount} Bags @ {formatBagSize(input.bagSizeCuFt, unit)}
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
                  Print<span className="hidden sm:inline"> Soil</span> Sheet
                </span>
              </button>
              <DownloadPngButton
                containerRef={svgStageRef}
                title={`Raised Bed Soil Volume & Mix (${input.bedCount}× ${formatBedDims(input.widthFt, input.lengthFt, unit)})`}
                subtitle={`${formatVolumeSoil(result.totalWithSettlingCuFt, unit)} (${formatBulkSoilVolume(
                  result.totalWithSettlingCuFt,
                  unit
                )}) • ${result.retailBagCount} Bags`}
                filename={buildBlueprintFilename(
                  'soil-mix',
                  `${input.widthFt}x${input.lengthFt}x${input.heightIn}in`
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
                    <span>Copy Soil List</span>
                  </>
                )}
              </button>
              <ShareLinkButton getShareUrl={getShareUrl} />
            </div>
          </div>

          <div ref={svgStageRef} className="print-svg-stage bg-white p-2 sm:p-3">
            <SoilMixSvg result={result} unit={unit} />
          </div>
        </div>
      </section>

      {/* Ingredient Breakdown Table */}
      <section className="no-print rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden">
        <div className="border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-3.5">
          <h2 className="font-[family-name:var(--font-display)] text-[18px] font-medium text-[#1C2520]">
            Recipe Component Breakdown
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[#DDD7CC] bg-[#FAF9F5]/60 text-[12px] font-semibold text-[#5A645E]">
                <th className="py-2.5 pl-5 pr-3">Ingredient</th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-3 text-right">Volume</th>
                <th className="py-2.5 px-3 text-right">
                  Bags ({formatBagSize(input.bagSizeCuFt, unit)})
                </th>
                <th className="py-2.5 pl-3 pr-5 text-right">Est. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7CC]/70">
              {result.ingredients.map((ing) => (
                <tr key={ing.name}>
                  <td className="py-2.5 pl-5 pr-3 font-medium text-[#1C2520] flex items-center gap-2">
                    <span
                      className="inline-block w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: ing.colorHex }}
                    />
                    <span>{ing.name}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[#46504A]">
                    {ing.ratioPct}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#1E3A2F]">
                    {formatVolumeSoil(ing.volumeCuFt, unit)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[#1C2520]">
                    {ing.bagCount} bags
                  </td>
                  <td className="py-2.5 pl-3 pr-5 text-right font-mono-num font-medium text-[#1C2520]">
                    ${ing.costUsd.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <RelatedToolsBar
        context={{
          currentTool: 'soil-mix',
          unit,
          lengthFt: input.lengthFt,
          widthFt: input.widthFt,
          heightIn: input.heightIn,
          wallThicknessIn: input.wallThicknessIn,
          cornerStyle: input.cornerStyle,
          lateralRunLengthFt: input.lengthFt,
        }}
        headingLabel={`${formatBedDims(input.widthFt, input.lengthFt, unit)} Bed`}
      />
    </div>
  );
}
