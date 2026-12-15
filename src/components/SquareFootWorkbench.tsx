import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Printer, Copy, Check, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import {
  buildSquareFootPreset,
  calculateSquareFootPlan,
  CROP_CATALOG,
  formatSquareFootPlanText,
  type CropId,
  type SquareFootPresetId,
} from '../core/square-foot';
import { SOIL_SPECS, type SoilType } from '../core/standards';
import {
  formatAreaSqFt,
  formatBedDims,
  formatDimensionFeetInches,
  formatFlow,
  formatInches,
  formatLength,
} from '../core/units';
import {
  buildFullShareUrl,
  buildToolHref,
  parseSquareFootParams,
  registerActiveShareUrlProvider,
  serializeSquareFootParams,
} from '../lib/tool-params';
import { useUnitSystem } from '../lib/unit-store';
import SquareFootSvg from './SquareFootSvg';
import DownloadPngButton from './DownloadPngButton';
import RelatedToolsBar from './RelatedToolsBar';
import ShareLinkButton from './ShareLinkButton';
import { buildBlueprintFilename } from '../lib/export-blueprint-png';

function sliderStyle(value: number, min: number, max: number): CSSProperties {
  const pct = ((value - min) / (max - min)) * 100;
  return { '--slider-pct': `${Math.max(0, Math.min(100, pct))}%` } as CSSProperties;
}

export default function SquareFootWorkbench() {
  const [unit] = useUnitSystem();
  const [lengthFt, setLengthFtRaw] = useState(8);
  const [widthFt, setWidthFtRaw] = useState(4);
  const [soilType, setSoilTypeRaw] = useState<SoilType>('loam');
  const [dripSpacingIn, setDripSpacingInRaw] = useState<6 | 12>(12);
  const [squares, setSquaresRaw] = useState<(CropId | null)[]>(() =>
    buildSquareFootPreset(8, 4, 'classic-kitchen')
  );
  const [activeBrush, setActiveBrush] = useState<CropId | 'erase'>('tomato');
  const [copied, setCopied] = useState(false);
  const [convertedFrom, setConvertedFrom] = useState<{
    shape: 'l-shape' | 'u-shape';
    origAreaSqFt?: number;
  } | null>(null);
  const svgStageRef = useRef<HTMLDivElement>(null);
  const isDirtyRef = useRef(false);

  const setSoilType = (val: SoilType) => {
    isDirtyRef.current = true;
    setSoilTypeRaw(val);
  };
  const setDripSpacingIn = (val: 6 | 12) => {
    isDirtyRef.current = true;
    setDripSpacingInRaw(val);
  };

  useEffect(() => {
    try {
      const parsed = parseSquareFootParams(window.location.search);
      if (parsed.hasParams) {
        const nextL = parsed.patch.lengthFt ?? 8;
        const nextW = parsed.patch.widthFt ?? 4;
        if (parsed.patch.lengthFt !== undefined) setLengthFtRaw(nextL);
        if (parsed.patch.widthFt !== undefined) setWidthFtRaw(nextW);
        if (parsed.patch.soilType) setSoilTypeRaw(parsed.patch.soilType);
        if (parsed.patch.dripSpacingIn) setDripSpacingInRaw(parsed.patch.dripSpacingIn);
        if (parsed.patch.squares) {
          setSquaresRaw(parsed.patch.squares);
        } else if (parsed.patch.lengthFt !== undefined || parsed.patch.widthFt !== undefined) {
          setSquaresRaw(buildSquareFootPreset(nextL, nextW, 'classic-kitchen'));
        }
      }
      if (parsed.fromShape) {
        setConvertedFrom({ shape: parsed.fromShape, origAreaSqFt: parsed.origAreaSqFt });
      }
    } catch {
      // Ignore malformed URL params
    }
  }, []);

  useEffect(() => {
    if (!isDirtyRef.current) return;
    try {
      const params = serializeSquareFootParams(
        { lengthFt, widthFt, soilType, dripSpacingIn, squares },
        unit
      );
      window.history.replaceState(null, '', buildToolHref(window.location.pathname, params));
    } catch {
      // Ignore history API errors
    }
  }, [lengthFt, widthFt, soilType, dripSpacingIn, squares, unit]);

  const getShareUrl = useCallback(
    () =>
      buildFullShareUrl(
        '/square-foot-grid/',
        serializeSquareFootParams({ lengthFt, widthFt, soilType, dripSpacingIn, squares }, unit)
      ),
    [lengthFt, widthFt, soilType, dripSpacingIn, squares, unit]
  );

  useEffect(() => registerActiveShareUrlProvider(getShareUrl), [getShareUrl]);

  const result = useMemo(
    () =>
      calculateSquareFootPlan({
        lengthFt,
        widthFt,
        soilType,
        dripSpacingIn,
        emitterFlowGph: 0.5,
        squares,
      }),
    [lengthFt, widthFt, soilType, dripSpacingIn, squares]
  );

  const handleSquareClick = (index: number) => {
    isDirtyRef.current = true;
    setSquaresRaw((prev) => {
      const next = [...prev];
      next[index] = activeBrush === 'erase' ? null : activeBrush;
      return next;
    });
  };

  const applyPreset = (preset: SquareFootPresetId) => {
    isDirtyRef.current = true;
    setSquaresRaw(buildSquareFootPreset(lengthFt, widthFt, preset));
  };

  const handleResize = (nextL: number, nextW: number) => {
    isDirtyRef.current = true;
    setLengthFtRaw(nextL);
    setWidthFtRaw(nextW);
    setSquaresRaw(buildSquareFootPreset(nextL, nextW, 'classic-kitchen'));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatSquareFootPlanText(result, unit));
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
              RaisedBedGrid — Square Foot &amp; Drip Alignment Map
            </div>
            <p className="text-[12px] font-mono-num text-[#5A645E]">
              {formatDimensionFeetInches(widthFt, unit)} &times;{' '}
              {formatDimensionFeetInches(lengthFt, unit)} ({result.totalSquares} Squares) •{' '}
              {SOIL_SPECS[soilType].label} • {formatInches(dripSpacingIn, unit)} Drip Grid
            </p>
          </div>
          <div className="text-right font-mono-num text-[12px]">
            <div className="font-semibold text-[#1C2520]">
              {result.totalPlants} Total Plants • {result.dripLineCount} Drip Rows
            </div>
            <div className="text-[#5A645E]">Wetted Coverage: {result.plantWettingPct}%</div>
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
              {formatBedDims(widthFt, lengthFt, unit)} ({widthFt * lengthFt} squares)
            </strong>{' '}
            equivalent grid.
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
        aria-label="Square Foot Gardening Workbench"
        className="grid grid-cols-1 lg:grid-cols-[344px_minmax(0,1fr)] gap-6 items-start"
      >
        <aside className="no-print rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-5 space-y-5">
          <div className="space-y-3.5">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Bed &amp; Drip Alignment
            </h2>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="sf-len" className="font-medium text-[#1C2520]">
                  Length:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatLength(lengthFt, unit)} ({lengthFt} sq)
                </span>
              </div>
              <input
                id="sf-len"
                type="range"
                min={2}
                max={12}
                step={1}
                value={lengthFt}
                style={sliderStyle(lengthFt, 2, 12)}
                onChange={(e) => handleResize(Number(e.target.value), widthFt)}
                className="bp-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="sf-wid" className="font-medium text-[#1C2520]">
                  Width:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatLength(widthFt, unit)} ({widthFt} sq)
                </span>
              </div>
              <input
                id="sf-wid"
                type="range"
                min={2}
                max={4}
                step={1}
                value={widthFt}
                style={sliderStyle(widthFt, 2, 4)}
                onChange={(e) => handleResize(lengthFt, Number(e.target.value))}
                className="bp-slider"
              />
            </div>

            <div>
              <label htmlFor="sf-soil" className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Soil Type:
              </label>
              <select
                id="sf-soil"
                value={soilType}
                onChange={(e) => setSoilType(e.target.value as SoilType)}
                className="bp-select w-full rounded-[8px] border border-[#DDD7CC] px-3 py-2 text-[13.5px]"
              >
                <option value="sand">Sand ({formatInches(12, unit)} Spread)</option>
                <option value="loam">Loam ({formatInches(18, unit)} Spread)</option>
                <option value="clay">Clay ({formatInches(24, unit)} Spread)</option>
              </select>
            </div>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Drip Alignment:
              </div>
              <div className="grid grid-cols-2 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                {([12, 6] as (6 | 12)[]).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setDripSpacingIn(sp)}
                    className={`py-1.5 text-[12px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer ${
                      dripSpacingIn === sp
                        ? 'bg-[#1E3A2F] text-white'
                        : 'text-[#5A645E] hover:text-[#1C2520]'
                    }`}
                  >
                    {sp === 12
                      ? `${formatInches(12, unit)} (1/sq)`
                      : `${formatInches(6, unit)} (2/sq)`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          {/* Crop Brush */}
          <div className="space-y-2.5">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Crop Brush (Click Grid)
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.values(CROP_CATALOG).map((crop) => (
                <button
                  key={crop.id}
                  type="button"
                  onClick={() => setActiveBrush(crop.id)}
                  className={`flex items-center justify-between rounded-[7px] border px-2.5 py-1.5 text-[12px] transition-colors cursor-pointer ${
                    activeBrush === crop.id
                      ? 'border-[#1E3A2F] bg-[#1E3A2F] text-white font-semibold'
                      : 'border-[#DDD7CC] bg-white text-[#1C2520] hover:border-[#1E3A2F]'
                  }`}
                >
                  <span className="truncate">{crop.name}</span>
                  <span className="font-mono-num text-[11px] opacity-80">{crop.perSquare}/sq</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveBrush('erase')}
                className={`col-span-2 rounded-[7px] border px-2.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                  activeBrush === 'erase'
                    ? 'border-[#C86D51] bg-[#C86D51] text-white'
                    : 'border-[#DDD7CC] bg-white text-[#5A645E] hover:text-[#1C2520]'
                }`}
              >
                Eraser (Clear Square)
              </button>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="space-y-2">
            <div className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Quick Layouts
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['classic-kitchen', 'Classic Kitchen'],
                  ['salsa-bed', 'Salsa Bed'],
                  ['salad-greens', 'Salad Greens'],
                  ['clear', 'Clear All'],
                ] as [SquareFootPresetId, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyPreset(id)}
                  className="rounded-[7px] border border-[#DDD7CC] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#1C2520] hover:border-[#1E3A2F] transition-colors cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          {/* Summary */}
          <dl className="space-y-1.5 text-[13px]">
            <div className="flex items-baseline justify-between">
              <dt className="text-[#46504A]">• Total Plants:</dt>
              <dd data-testid="sf-total-plants" className="font-mono-num font-semibold text-[#1C2520]">
                {result.totalPlants}
              </dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt className="text-[#46504A]">• Wetted Plants:</dt>
              <dd className="font-mono-num font-semibold text-[#1E3A2F]">
                {result.plantWettingPct}%
              </dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt className="text-[#46504A]">• Drip Rows / Flow:</dt>
              <dd className="font-mono-num font-medium text-[#1C2520]">
                {result.dripLineCount} rows &bull; {formatFlow(result.dripGrid.totalFlowGph, unit)}
              </dd>
            </div>
          </dl>
        </aside>

        {/* Right SVG Card */}
        <div className="print-blueprint-wrapper rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-3.5">
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-[19px] sm:text-[21px] font-semibold leading-tight tracking-[-0.015em] text-[#1E3A2F]">
                Square Foot Gardening &amp; Drip Grid ({formatBedDims(widthFt, lengthFt, unit)})
              </h1>
              <p className="mt-0.5 text-[12.5px] text-[#5A645E] font-mono-num">
                {result.totalSquares} Planting Squares &mdash; {result.totalPlants} Plants &bull;
                Click any square to paint crops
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
                  Print<span className="hidden sm:inline"> Planting</span> Map
                </span>
              </button>
              <DownloadPngButton
                containerRef={svgStageRef}
                title={`Square Foot & Drip Grid (${formatBedDims(widthFt, lengthFt, unit)})`}
                subtitle={`${result.totalSquares} Squares • ${result.totalPlants} Plants • ${result.plantWettingPct}% Wetted`}
                filename={buildBlueprintFilename('square-foot', `${widthFt}x${lengthFt}`)}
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
                    <span>
                      Copy<span className="hidden sm:inline"> Crop</span> List
                    </span>
                  </>
                )}
              </button>
              <ShareLinkButton getShareUrl={getShareUrl} />
            </div>
          </div>

          <div ref={svgStageRef} className="print-svg-stage bg-white p-2 sm:p-3">
            <SquareFootSvg result={result} unit={unit} onSquareClick={handleSquareClick} />
          </div>
        </div>
      </section>

      {/* Diagnostics */}
      <section aria-label="Planting Diagnostics" className="no-print grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          className={`rounded-[10px] border p-4 ${
            result.dryRiskPlantsCount > 0
              ? 'border-[#C86D51] bg-[#FDF8F6]'
              : 'border-[#DDD7CC] bg-[#FAF9F5]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#1C2520]">Root-Zone Wetting</span>
            {result.dryRiskPlantsCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-[#C86D51]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#1E3A2F]" />
            )}
          </div>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {result.plantWettingPct}%
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            {result.dryRiskPlantsCount > 0
              ? `${result.dryRiskPlantsCount} plants sit outside wetting zones. Switch to ${formatInches(6, unit)} drip spacing.`
              : 'Every planted stem sits inside active capillary wetting coverage.'}
          </p>
        </div>

        <div
          className={`rounded-[10px] border p-4 ${
            result.tallCropShadingWarning
              ? 'border-[#C86D51] bg-[#FDF8F6]'
              : 'border-[#DDD7CC] bg-[#FAF9F5]'
          }`}
        >
          <span className="text-[12.5px] font-semibold text-[#1C2520]">Sun &amp; Shading Check</span>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {result.tallCropShadingWarning ? 'Shade Risk' : 'Clear Sun'}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            {result.tallCropShadingWarning
              ? 'Tall crops on the bottom (south) row may shade shorter greens behind them.'
              : 'Tall crops are positioned on the north row to keep shorter crops sunlit.'}
          </p>
        </div>

        <div className="rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-4">
          <span className="text-[12.5px] font-semibold text-[#1C2520]">Seed &amp; Transplant Tally</span>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {result.totalPlants} plants
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            Across {result.assignedSquares} of {result.totalSquares} squares ({result.cropTallies.length}{' '}
            crop varieties).
          </p>
        </div>
      </section>

      <RelatedToolsBar
        context={{
          currentTool: 'square-foot',
          unit,
          lengthFt,
          widthFt,
          soilType,
          emitterSpacingIn: dripSpacingIn,
          emitterFlowGph: 0.5,
          lateralRunLengthFt: lengthFt,
        }}
        headingLabel={`${formatBedDims(widthFt, lengthFt, unit)} Bed`}
      />
    </div>
  );
}
