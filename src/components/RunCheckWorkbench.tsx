import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type SetStateAction,
} from 'react';
import { Printer, Copy, Check, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import {
  calculateRunCheck,
  formatRunCheckReportText,
  type EmitterType,
  type FeedTopology,
  type RunCheckInput,
  type RunEmitterFlowGph,
  type RunEmitterSpacingIn,
} from '../core/run-check';
import { formatFlow, formatPressure, formatTubingLength } from '../core/units';
import {
  buildCrossToolLinks,
  buildFullShareUrl,
  buildToolHref,
  parseRunCheckParams,
  registerActiveShareUrlProvider,
  serializeRunCheckParams,
} from '../lib/tool-params';
import { useUnitSystem } from '../lib/unit-store';
import { useCustomPartPrices } from '../lib/price-store';
import RunCheckSvg from './RunCheckSvg';
import DownloadPngButton from './DownloadPngButton';
import RelatedToolsBar from './RelatedToolsBar';
import ShareLinkButton from './ShareLinkButton';
import { buildBlueprintFilename } from '../lib/export-blueprint-png';

const DEFAULT_INPUT: RunCheckInput = {
  totalRunLengthFt: 24,
  emitterSpacingIn: 12,
  emitterFlowGph: 0.5,
  feedTopology: 'end-feed',
  inletPressurePsi: 25,
  elevationChangeFt: 0,
  emitterType: 'non-pc',
};

function sliderStyle(value: number, min: number, max: number): CSSProperties {
  const pct = ((value - min) / (max - min)) * 100;
  return { '--slider-pct': `${Math.max(0, Math.min(100, pct))}%` } as CSSProperties;
}

export default function RunCheckWorkbench() {
  const [unit] = useUnitSystem();
  const { customPrices } = useCustomPartPrices();
  const [input, setInputRaw] = useState<RunCheckInput>(DEFAULT_INPUT);
  const [copied, setCopied] = useState(false);
  const svgStageRef = useRef<HTMLDivElement>(null);
  const isDirtyRef = useRef(false);

  const setInput = useCallback((updater: SetStateAction<RunCheckInput>) => {
    isDirtyRef.current = true;
    setInputRaw(updater);
  }, []);

  useEffect(() => {
    try {
      const parsed = parseRunCheckParams(window.location.search);
      if (parsed.hasParams && Object.keys(parsed.patch).length > 0) {
        setInputRaw((prev) => ({ ...prev, ...parsed.patch }));
      }
    } catch {
      // Ignore malformed URL params
    }
  }, []);

  useEffect(() => {
    if (!isDirtyRef.current) return;
    try {
      const nextUrl = buildToolHref(window.location.pathname, serializeRunCheckParams(input, unit));
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history API errors
    }
  }, [input, unit]);

  const getShareUrl = useCallback(
    () => buildFullShareUrl('/quarter-inch-run-check/', serializeRunCheckParams(input, unit)),
    [input, unit]
  );

  useEffect(() => registerActiveShareUrlProvider(getShareUrl), [getShareUrl]);

  const result = useMemo(() => calculateRunCheck(input, customPrices), [input, customPrices]);

  const zoneGphHref = useMemo(() => {
    const links = buildCrossToolLinks({
      currentTool: 'run-check',
      unit,
      lengthFt: Math.min(24, Math.max(2, Math.round(input.totalRunLengthFt))),
      widthFt: 4,
      emitterSpacingIn: input.emitterSpacingIn,
      emitterFlowGph: input.emitterFlowGph,
      lateralRunLengthFt: input.totalRunLengthFt,
    });
    return links.find((l) => l.id === 'zone-gph')?.href ?? '/zone-gph-runtime/';
  }, [unit, input.totalRunLengthFt, input.emitterSpacingIn, input.emitterFlowGph]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatRunCheckReportText(result, unit));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const statusBadge =
    result.status === 'pass'
      ? { label: 'PASS', cls: 'bg-[#1E3A2F] text-white' }
      : result.status === 'caution'
        ? { label: 'CAUTION', cls: 'bg-[#B87A28] text-white' }
        : { label: 'FAIL', cls: 'bg-[#C86D51] text-white' };

  return (
    <div className="space-y-6">
      {/* Print-Only Header */}
      <div className="print-only border-b-2 border-[#1E3A2F] pb-3 mb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="font-[family-name:var(--font-display)] text-[22px] font-semibold text-[#1E3A2F]">
              RaisedBedGrid — 1/4&quot; Drip Tubing Hydraulic Check
            </div>
            <p className="text-[12px] font-mono-num text-[#5A645E]">
              Run: {formatTubingLength(input.totalRunLengthFt, unit)} • Branch:{' '}
              {formatTubingLength(result.effectiveBranchLengthFt, unit)} •{' '}
              {input.feedTopology === 'center-feed' ? 'Center-Feed' : 'End-Feed'} •{' '}
              {input.emitterType === 'pc' ? 'PC Emitters' : 'Non-PC Emitters'}
            </p>
          </div>
          <div className="text-right font-mono-num text-[12px]">
            <div className="font-semibold text-[#1C2520]">
              Verdict: {statusBadge.label} • Branch Flow: {formatFlow(result.branchFlowGph, unit)}
            </div>
            <div className="text-[#5A645E]">
              Inlet {formatPressure(input.inletPressurePsi, unit)} &rarr; Tail{' '}
              {formatPressure(result.tailPressurePsi, unit)} ({result.flowVariationPct}% var.)
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workbench */}
      <section
        aria-label="1/4-Inch Drip Tubing Run Check Workbench"
        className="grid grid-cols-1 lg:grid-cols-[336px_minmax(0,1fr)] gap-6 items-start"
      >
        {/* Left Sidebar */}
        <aside className="no-print rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-5 space-y-5">
          <div>
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520] mb-3.5">
              Lateral Geometry
            </h2>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                  <label htmlFor="run-length" className="font-medium text-[#1C2520]">
                    Total Run Length:
                  </label>
                  <span className="font-mono-num font-semibold text-[#1C2520]">
                    {formatTubingLength(input.totalRunLengthFt, unit)}
                  </span>
                </div>
                <input
                  id="run-length"
                  type="range"
                  min={4}
                  max={60}
                  step={1}
                  value={input.totalRunLengthFt}
                  style={sliderStyle(input.totalRunLengthFt, 4, 60)}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, totalRunLengthFt: Number(e.target.value) }))
                  }
                  className="bp-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                  <label htmlFor="inlet-psi" className="font-medium text-[#1C2520]">
                    Inlet Pressure:
                  </label>
                  <span className="font-mono-num font-semibold text-[#1C2520]">
                    {formatPressure(input.inletPressurePsi, unit)}
                  </span>
                </div>
                <input
                  id="inlet-psi"
                  type="range"
                  min={15}
                  max={35}
                  step={1}
                  value={input.inletPressurePsi}
                  style={sliderStyle(input.inletPressurePsi, 15, 35)}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, inletPressurePsi: Number(e.target.value) }))
                  }
                  className="bp-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                  <label htmlFor="slope-ft" className="font-medium text-[#1C2520]">
                    Elevation Slope:
                  </label>
                  <span className="font-mono-num font-semibold text-[#1C2520]">
                    {input.elevationChangeFt > 0 ? '+' : ''}
                    {unit === 'metric'
                      ? `${(input.elevationChangeFt * 0.3048).toFixed(1)} m`
                      : `${input.elevationChangeFt} ft`}
                  </span>
                </div>
                <input
                  id="slope-ft"
                  type="range"
                  min={-6}
                  max={6}
                  step={0.5}
                  value={input.elevationChangeFt}
                  style={sliderStyle(input.elevationChangeFt, -6, 6)}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, elevationChangeFt: Number(e.target.value) }))
                  }
                  className="bp-slider"
                />
              </div>
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          <div className="space-y-3.5">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Tubing &amp; Feed
            </h2>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">Feed Topology:</div>
              <div className="grid grid-cols-2 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                {(['end-feed', 'center-feed'] as FeedTopology[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, feedTopology: mode }))}
                    className={`py-1.5 text-[12.5px] font-medium rounded-[6px] transition-colors cursor-pointer ${
                      input.feedTopology === mode
                        ? 'bg-[#1E3A2F] text-white'
                        : 'text-[#5A645E] hover:text-[#1C2520]'
                    }`}
                  >
                    {mode === 'end-feed' ? 'End-Feed' : 'Center-Feed'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="rc-spacing" className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Emitter Spacing:
              </label>
              <select
                id="rc-spacing"
                value={input.emitterSpacingIn}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    emitterSpacingIn: Number(e.target.value) as RunEmitterSpacingIn,
                  }))
                }
                className="bp-select w-full rounded-[8px] border border-[#DDD7CC] px-3 py-2 text-[13.5px] font-mono-num text-[#1C2520] focus:border-[#1E3A2F] focus:outline-none"
              >
                <option value={6}>{unit === 'metric' ? '15 cm (6 in)' : '6 in'}</option>
                <option value={9}>{unit === 'metric' ? '23 cm (9 in)' : '9 in'}</option>
                <option value={12}>{unit === 'metric' ? '30 cm (12 in)' : '12 in'}</option>
                <option value={18}>{unit === 'metric' ? '46 cm (18 in)' : '18 in'}</option>
              </select>
            </div>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-2">Emitter Flow Rate:</div>
              <div className="flex items-center gap-4 flex-wrap">
                {([0.5, 1.0, 2.0] as RunEmitterFlowGph[]).map((gph) => (
                  <label
                    key={gph}
                    className="inline-flex items-center gap-1.5 cursor-pointer text-[13px] font-mono-num text-[#1C2520]"
                  >
                    <input
                      type="radio"
                      name="rc-flow"
                      value={String(gph)}
                      checked={input.emitterFlowGph === gph}
                      onChange={() => setInput((prev) => ({ ...prev, emitterFlowGph: gph }))}
                      className="bp-radio"
                    />
                    <span>{formatFlow(gph, unit)}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">Emitter Type:</div>
              <div className="grid grid-cols-2 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                {(['non-pc', 'pc'] as EmitterType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, emitterType: type }))}
                    className={`py-1.5 text-[12px] font-medium rounded-[6px] transition-colors cursor-pointer ${
                      input.emitterType === type
                        ? 'bg-[#1E3A2F] text-white'
                        : 'text-[#5A645E] hover:text-[#1C2520]'
                    }`}
                  >
                    {type === 'non-pc' ? 'Standard' : 'PC (Comp.)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          {/* Hydraulic Summary */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
                Hydraulic Summary
              </h2>
              <span
                data-testid="run-verdict-badge"
                className={`rounded-[5px] px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase ${statusBadge.cls}`}
              >
                {statusBadge.label}
              </span>
            </div>

            <dl className="space-y-1.5 text-[13px]">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Effective Branch:</dt>
                <dd data-testid="effective-branch-value" className="font-mono-num font-medium text-[#1C2520]">
                  {formatTubingLength(result.effectiveBranchLengthFt, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Branch Flow:</dt>
                <dd data-testid="branch-flow-value" className="font-mono-num font-medium text-[#1C2520]">
                  {formatFlow(result.branchFlowGph, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Pressure Drop:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {formatPressure(result.totalPressureDropPsi, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Tail Pressure:</dt>
                <dd data-testid="tail-psi-value" className="font-mono-num font-semibold text-[#1E3A2F]">
                  {formatPressure(result.tailPressurePsi, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Flow Variation:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {result.flowVariationPct}%
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-[#DDD7CC]/80">
                <dt className="font-medium text-[#1C2520]">• Max Safe Run:</dt>
                <dd className="font-mono-num font-semibold text-[#1E3A2F]">
                  {formatTubingLength(result.maxSafeLengthFt, unit)}
                </dd>
              </div>
            </dl>

            {result.centerFeedWouldPass && (
              <button
                type="button"
                onClick={() => setInput((prev) => ({ ...prev, feedTopology: 'center-feed' }))}
                className="mt-4 flex w-full items-center justify-center rounded-[8px] bg-[#C86D51] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#B25A3F] transition-colors cursor-pointer"
              >
                Apply Center-Feed Fix
              </button>
            )}
          </div>
        </aside>

        {/* Right SVG Blueprint Card */}
        <div className="print-blueprint-wrapper rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-3.5">
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-[19px] sm:text-[21px] font-semibold leading-tight tracking-[-0.015em] text-[#1E3A2F]">
                1/4&quot; Drip Tubing Max Length &amp; Pressure Check ({formatTubingLength(input.totalRunLengthFt, unit)})
              </h1>
              <p className="mt-0.5 text-[12.5px] text-[#5A645E] font-mono-num">
                Lateral Hydraulic Schematic &bull;{' '}
                {input.feedTopology === 'center-feed' ? 'Center-Feed Split' : 'End-Feed Single'} &mdash;{' '}
                {result.branchEmitterCount} Emitters/Branch &bull;{' '}
                {formatFlow(result.branchFlowGph, unit)}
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
                  Print PDF<span className="hidden sm:inline"> Report</span>
                </span>
              </button>
              <DownloadPngButton
                containerRef={svgStageRef}
                title={`1/4" Drip Tubing Hydraulic Check (${formatTubingLength(input.totalRunLengthFt, unit)})`}
                subtitle={`${
                  input.feedTopology === 'center-feed' ? 'Center-Feed Split' : 'End-Feed Single'
                } • ${result.branchEmitterCount} Emitters/Branch • ${formatFlow(
                  result.branchFlowGph,
                  unit
                )}`}
                filename={buildBlueprintFilename(
                  'run-check',
                  `${input.totalRunLengthFt}ft-${input.feedTopology}`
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
                    <span>
                      Copy<span className="hidden sm:inline"> Spec</span> Sheet
                    </span>
                  </>
                )}
              </button>
              <ShareLinkButton getShareUrl={getShareUrl} />
            </div>
          </div>

          <div ref={svgStageRef} className="print-svg-stage bg-white p-2 sm:p-3">
            <RunCheckSvg result={result} unit={unit} />
          </div>
        </div>
      </section>

      {/* Diagnostic Strip */}
      <section aria-label="Hydraulic Diagnostics" className="no-print grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div
          className={`rounded-[10px] border p-4 ${
            result.status === 'fail'
              ? 'border-[#C86D51] bg-[#FDF8F6]'
              : 'border-[#DDD7CC] bg-[#FAF9F5]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#1C2520]">CSU Limit Verdict</span>
            {result.status === 'fail' ? (
              <AlertTriangle className="w-4 h-4 text-[#C86D51]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#1E3A2F]" />
            )}
          </div>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {statusBadge.label}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            {result.advisories[0]?.message ??
              'Branch stays safely within 30 ft, 30 GPH, and >= 12 PSI tail pressure.'}
          </p>
        </div>

        <div className="rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-4">
          <span className="text-[12.5px] font-semibold text-[#1C2520]">Friction &amp; Head Loss</span>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {formatPressure(result.totalPressureDropPsi, unit)}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E] font-mono-num">
            Friction {formatPressure(result.frictionLossPsi, unit)} + Elev{' '}
            {formatPressure(result.elevationLossPsi, unit)}
          </p>
        </div>

        <div className="rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-4">
          <span className="text-[12.5px] font-semibold text-[#1C2520]">Max Safe Run Length</span>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {formatTubingLength(result.maxSafeLengthFt, unit)}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            Longest total run holding &ge;12 PSI tail pressure under current settings.
          </p>
        </div>

        <div className="rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#1C2520]">Next Step</span>
            <a
              href={zoneGphHref}
              className="text-[12px] font-medium text-[#1E3A2F] hover:underline inline-flex items-center gap-0.5"
            >
              Zone GPH <ArrowRight className="w-3 h-3" />
            </a>
          </div>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            ${result.estimatedCostUsd.toFixed(2)}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            Est. tubing &amp; fittings for this lateral ({result.bom.length} line items).
          </p>
        </div>
      </section>

      <RelatedToolsBar
        context={{
          currentTool: 'run-check',
          unit,
          lengthFt: Math.min(24, Math.max(2, Math.round(input.totalRunLengthFt))),
          widthFt: 4,
          emitterSpacingIn: input.emitterSpacingIn,
          emitterFlowGph: input.emitterFlowGph,
          lateralRunLengthFt: input.totalRunLengthFt,
        }}
        headingLabel={`${formatTubingLength(input.totalRunLengthFt, unit)} Lateral Run`}
      />
    </div>
  );
}
