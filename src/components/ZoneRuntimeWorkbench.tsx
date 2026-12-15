import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type SetStateAction,
} from 'react';
import {
  Printer,
  Copy,
  Check,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  calculateZoneRuntime,
  formatZoneScheduleText,
  type MainlineSizeIn,
  type ZoneBedInput,
  type ZoneRuntimeInput,
} from '../core/zone-runtime';
import type { EmitterFlowGph, EmitterSpacingIn } from '../core/drip-grid';
import { SOIL_SPECS, type SoilType } from '../core/standards';
import {
  formatAreaSqFt,
  formatBedDims,
  formatDepthInches,
  formatDimensionFeetInches,
  formatFlow,
  formatInches,
  formatPrecipRate,
  formatTubingLength,
  formatVolumeGallons,
} from '../core/units';
import {
  buildFullShareUrl,
  buildToolHref,
  parseZoneRuntimeParams,
  registerActiveShareUrlProvider,
  serializeZoneRuntimeParams,
} from '../lib/tool-params';
import { useUnitSystem } from '../lib/unit-store';
import {
  fromDisplayUnitPrice,
  getUnitPriceSuffix,
  sanitizeUnitPrice,
  toDisplayUnitPrice,
  useCustomPartPrices,
} from '../lib/price-store';
import type { PartCatalogItem, PartId } from '../data/parts-catalog';
import ZoneRuntimeSvg from './ZoneRuntimeSvg';
import DownloadPngButton from './DownloadPngButton';
import RelatedToolsBar from './RelatedToolsBar';
import ShareLinkButton from './ShareLinkButton';
import { buildBlueprintFilename } from '../lib/export-blueprint-png';

const INITIAL_INPUT: ZoneRuntimeInput = {
  spigotGpm: 5.0,
  mainlineSizeIn: 0.5,
  weeklyTargetInches: 1.0,
  wateringDaysPerWeek: 4,
  beds: [
    {
      id: 'bed-1',
      name: 'Tomato Bed',
      lengthFt: 8,
      widthFt: 4,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    {
      id: 'bed-2',
      name: 'Salad & Greens',
      lengthFt: 8,
      widthFt: 4,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
  ],
};

const BED_SIZE_PRESETS: readonly { widthFt: number; lengthFt: number }[] = [
  { widthFt: 4, lengthFt: 4 },
  { widthFt: 4, lengthFt: 8 },
  { widthFt: 4, lengthFt: 12 },
  { widthFt: 2, lengthFt: 8 },
  { widthFt: 3, lengthFt: 6 },
];

const EMITTER_GRID_OPTIONS: readonly { spacingIn: EmitterSpacingIn; flowGph: EmitterFlowGph }[] = [
  { spacingIn: 12, flowGph: 0.5 },
  { spacingIn: 12, flowGph: 1.0 },
  { spacingIn: 6, flowGph: 0.5 },
  { spacingIn: 6, flowGph: 1.0 },
  { spacingIn: 9, flowGph: 0.5 },
  { spacingIn: 9, flowGph: 1.0 },
  { spacingIn: 18, flowGph: 0.5 },
  { spacingIn: 18, flowGph: 1.0 },
];

function sliderStyle(value: number, min: number, max: number): CSSProperties {
  const pct = ((value - min) / (max - min)) * 100;
  return { '--slider-pct': `${Math.max(0, Math.min(100, pct))}%` } as CSSProperties;
}

export default function ZoneRuntimeWorkbench() {
  const [unit] = useUnitSystem();
  const { customPrices, setPartPrice, resetPartPrice, resetAllPrices } = useCustomPartPrices();
  const svgStageRef = useRef<HTMLDivElement>(null);
  const [input, setInputRaw] = useState<ZoneRuntimeInput>(INITIAL_INPUT);
  const [copied, setCopied] = useState(false);
  const [draftPrices, setDraftPrices] = useState<Partial<Record<PartId, string>>>({});
  const [convertedFrom, setConvertedFrom] = useState<{
    shape: 'l-shape' | 'u-shape';
    origAreaSqFt?: number;
  } | null>(null);
  const isDirtyRef = useRef(false);

  const setInput = useCallback((updater: SetStateAction<ZoneRuntimeInput>) => {
    isDirtyRef.current = true;
    setInputRaw(updater);
  }, []);

  useEffect(() => {
    try {
      const parsed = parseZoneRuntimeParams(window.location.search);
      if (parsed.hasParams && Object.keys(parsed.patch).length > 0) {
        setInputRaw((prev) => ({ ...prev, ...parsed.patch }));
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
      const nextUrl = buildToolHref(window.location.pathname, serializeZoneRuntimeParams(input, unit));
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history API errors
    }
  }, [input, unit]);

  const getShareUrl = useCallback(
    () => buildFullShareUrl('/zone-gph-runtime/', serializeZoneRuntimeParams(input, unit)),
    [input, unit]
  );

  useEffect(() => registerActiveShareUrlProvider(getShareUrl), [getShareUrl]);

  const result = useMemo(() => calculateZoneRuntime(input, customPrices), [input, customPrices]);

  useEffect(() => {
    setDraftPrices({});
  }, [unit]);

  const customizedBomCount = useMemo(
    () => result.bom.filter((item) => customPrices[item.partId] !== undefined).length,
    [result.bom, customPrices]
  );

  const handlePriceChange = (partId: PartId, partUnit: PartCatalogItem['unit'], raw: string) => {
    setDraftPrices((prev) => ({ ...prev, [partId]: raw }));
    const parsed = sanitizeUnitPrice(raw);
    if (parsed !== null) {
      setPartPrice(partId, fromDisplayUnitPrice(parsed, partUnit, unit));
    }
  };

  const handlePriceBlur = (partId: PartId) => {
    setDraftPrices((prev) => {
      const next = { ...prev };
      delete next[partId];
      return next;
    });
  };

  const handleResetAllPrices = () => {
    setDraftPrices({});
    resetAllPrices();
  };

  const handleAddBed = () => {
    if (input.beds.length >= 8) return;
    const nextNum = input.beds.length + 1;
    const newBed: ZoneBedInput = {
      id: `bed-${Date.now()}-${nextNum}`,
      name: `Raised Bed ${nextNum}`,
      lengthFt: 8,
      widthFt: 4,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    };
    setInput((prev) => ({ ...prev, beds: [...prev.beds, newBed] }));
  };

  const handleRemoveBed = (id: string) => {
    if (input.beds.length <= 1) return;
    setInput((prev) => ({
      ...prev,
      beds: prev.beds.filter((b) => b.id !== id),
    }));
  };

  const updateBed = (id: string, patch: Partial<ZoneBedInput>) => {
    setInput((prev) => ({
      ...prev,
      beds: prev.beds.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatZoneScheduleText(result, unit));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const statusMeta =
    result.zoneStatus === 'ok'
      ? { label: 'OK (1 ZONE)', cls: 'bg-[#1E3A2F] text-white' }
      : result.zoneStatus === 'near-limit'
        ? { label: 'NEAR LIMIT', cls: 'bg-[#B87A28] text-white' }
        : {
            label: `SPLIT (${result.recommendedZoneCount} ZONES)`,
            cls: 'bg-[#C86D51] text-white',
          };

  return (
    <div className="space-y-6">
      {/* Print-Only Header */}
      <div className="print-only border-b-2 border-[#1E3A2F] pb-3 mb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="font-[family-name:var(--font-display)] text-[22px] font-semibold text-[#1E3A2F]">
              RaisedBedGrid — Zone GPH &amp; Drip Timer Schedule
            </div>
            <p className="text-[12px] font-mono-num text-[#5A645E]">
              {result.beds.length} Beds • Total Flow: {formatFlow(result.totalZoneFlowGph, unit)} (
              {unit === 'metric'
                ? `${(result.totalZoneFlowGpm * 3.785411784).toFixed(1)} L/min`
                : `${result.totalZoneFlowGpm} GPM`}
              ) • Mainline: {input.mainlineSizeIn}&quot; Poly
            </p>
          </div>
          <div className="text-right font-mono-num text-[12px]">
            <div className="font-semibold text-[#1C2520]">
              Timer: {result.zoneMinutesPerSession} min &times; {input.wateringDaysPerWeek} days/week
            </div>
            <div className="text-[#5A645E]">
              Weekly Water: {formatVolumeGallons(result.weeklyTotalGallons, unit)}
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
            <strong className="font-mono-num">
              {formatBedDims(input.beds[0]?.widthFt ?? 4, input.beds[0]?.lengthFt ?? 8, unit)}
            </strong>{' '}
            equivalent bed.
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

      {/* Main 2-Column Workbench */}
      <section
        aria-label="Zone GPH and Runtime Workbench"
        className="grid grid-cols-1 lg:grid-cols-[356px_minmax(0,1fr)] gap-6 items-start"
      >
        {/* Left Sidebar */}
        <aside className="no-print rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-5 space-y-5">
          {/* Water Source & Schedule */}
          <div className="space-y-4">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Water Source &amp; Schedule
            </h2>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="spigot-gpm" className="font-medium text-[#1C2520]">
                  Spigot Flow:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {unit === 'metric'
                    ? `${(input.spigotGpm * 3.785).toFixed(1)} L/min`
                    : `${input.spigotGpm.toFixed(1)} GPM`}
                </span>
              </div>
              <input
                id="spigot-gpm"
                type="range"
                min={2}
                max={12}
                step={0.5}
                value={input.spigotGpm}
                style={sliderStyle(input.spigotGpm, 2, 12)}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, spigotGpm: Number(e.target.value) }))
                }
                className="bp-slider"
              />
            </div>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Mainline Trunk:
              </div>
              <div className="grid grid-cols-2 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                {([0.5, 0.75] as MainlineSizeIn[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, mainlineSizeIn: size }))}
                    className={`py-1.5 text-[12px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer ${
                      input.mainlineSizeIn === size
                        ? 'bg-[#1E3A2F] text-white'
                        : 'text-[#5A645E] hover:text-[#1C2520]'
                    }`}
                  >
                    {size === 0.5
                      ? `1/2" (${formatFlow(200, unit)})`
                      : `3/4" (${formatFlow(480, unit)})`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                <label htmlFor="weekly-depth" className="font-medium text-[#1C2520]">
                  Weekly Target:
                </label>
                <span className="font-mono-num font-semibold text-[#1C2520]">
                  {formatDepthInches(input.weeklyTargetInches, unit)}/wk
                </span>
              </div>
              <input
                id="weekly-depth"
                type="range"
                min={0.5}
                max={2.5}
                step={0.25}
                value={input.weeklyTargetInches}
                style={sliderStyle(input.weeklyTargetInches, 0.5, 2.5)}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, weeklyTargetInches: Number(e.target.value) }))
                }
                className="bp-slider"
              />
            </div>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Watering Days / Week:
              </div>
              <div className="grid grid-cols-5 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5">
                {[2, 3, 4, 5, 7].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() =>
                      setInput((prev) => ({ ...prev, wateringDaysPerWeek: days }))
                    }
                    className={`py-1.5 text-[12px] font-mono-num font-medium rounded-[6px] transition-colors cursor-pointer ${
                      input.wateringDaysPerWeek === days
                        ? 'bg-[#1E3A2F] text-white'
                        : 'text-[#5A645E] hover:text-[#1C2520]'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          {/* Raised Beds in Zone */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
                Raised Beds ({input.beds.length}/8)
              </h2>
              <button
                type="button"
                onClick={handleAddBed}
                disabled={input.beds.length >= 8}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[#DDD7CC] bg-white px-2.5 py-1 text-[12px] font-semibold text-[#1E3A2F] hover:border-[#1E3A2F] disabled:opacity-45 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Bed</span>
              </button>
            </div>

            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {input.beds.map((bed, idx) => (
                <div
                  key={bed.id}
                  className="rounded-[8px] border border-[#DDD7CC] bg-white p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={bed.name}
                      aria-label={`Bed ${idx + 1} name`}
                      onChange={(e) => updateBed(bed.id, { name: e.target.value })}
                      className="w-full text-[13px] font-semibold text-[#1C2520] border-b border-transparent focus:border-[#1E3A2F] focus:outline-none"
                    />
                    {input.beds.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveBed(bed.id)}
                        aria-label={`Remove ${bed.name}`}
                        className="text-[#5A645E] hover:text-[#C86D51] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <select
                      value={`${bed.widthFt}x${bed.lengthFt}`}
                      aria-label={`${bed.name} dimensions`}
                      onChange={(e) => {
                        const [w, l] = e.target.value.split('x').map(Number);
                        updateBed(bed.id, { widthFt: w, lengthFt: l });
                      }}
                      className="bp-select rounded-[6px] border border-[#DDD7CC] px-2 py-1 font-mono-num text-[12px]"
                    >
                      {!BED_SIZE_PRESETS.some(
                        (p) => p.widthFt === bed.widthFt && p.lengthFt === bed.lengthFt
                      ) && (
                        <option value={`${bed.widthFt}x${bed.lengthFt}`}>
                          {formatBedDims(bed.widthFt, bed.lengthFt, unit)} (Custom)
                        </option>
                      )}
                      {BED_SIZE_PRESETS.map((p) => (
                        <option key={`${p.widthFt}x${p.lengthFt}`} value={`${p.widthFt}x${p.lengthFt}`}>
                          {formatBedDims(p.widthFt, p.lengthFt, unit)}
                        </option>
                      ))}
                    </select>

                    <select
                      value={`${bed.emitterSpacingIn}-${bed.emitterFlowGph}`}
                      aria-label={`${bed.name} emitter grid`}
                      onChange={(e) => {
                        const [sp, fl] = e.target.value.split('-').map(Number);
                        updateBed(bed.id, {
                          emitterSpacingIn: sp as EmitterSpacingIn,
                          emitterFlowGph: fl as EmitterFlowGph,
                        });
                      }}
                      className="bp-select rounded-[6px] border border-[#DDD7CC] px-2 py-1 font-mono-num text-[12px]"
                    >
                      {EMITTER_GRID_OPTIONS.map((opt) => (
                        <option
                          key={`${opt.spacingIn}-${opt.flowGph}`}
                          value={`${opt.spacingIn}-${opt.flowGph}`}
                        >
                          {formatInches(opt.spacingIn, unit)} @ {formatFlow(opt.flowGph, unit)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between text-[11.5px] text-[#5A645E]">
                    <select
                      value={bed.soilType}
                      aria-label={`${bed.name} soil type`}
                      onChange={(e) => updateBed(bed.id, { soilType: e.target.value as SoilType })}
                      className="bg-transparent font-medium text-[#46504A] focus:outline-none cursor-pointer"
                    >
                      <option value="loam">Soil: Loam</option>
                      <option value="sand">Soil: Sand</option>
                      <option value="clay">Soil: Clay</option>
                    </select>
                    <span className="font-mono-num font-semibold text-[#1E3A2F]">
                      {formatFlow(result.beds[idx]?.flowGph ?? 0, unit)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          {/* Zone Summary */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
                Zone Capacity Summary
              </h2>
              <span
                data-testid="zone-status-badge"
                className={`rounded-[5px] px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase ${statusMeta.cls}`}
              >
                {statusMeta.label}
              </span>
            </div>

            <dl className="space-y-1.5 text-[13px]">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Total Zone Flow:</dt>
                <dd data-testid="zone-total-flow" className="font-mono-num font-semibold text-[#1E3A2F]">
                  {formatFlow(result.totalZoneFlowGph, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Capacity Used:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {result.utilizationPct}%
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Timer Runtime:</dt>
                <dd data-testid="zone-timer-minutes" className="font-mono-num font-semibold text-[#1C2520]">
                  {result.zoneCycleSoak.mitigation === 'cycle-soak'
                    ? `${result.zoneCycleSoak.cycleCount} × ${result.zoneCycleSoak.minutesPerCycle} min (cycle-soak)`
                    : result.zoneCycleSoak.mitigation === 'reduce-rate'
                      ? `${result.zoneMinutesPerSession} min (reduce GPH/grid)`
                      : `${result.zoneMinutesPerSession} min/session`}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Weekly Water:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {formatVolumeGallons(result.weeklyTotalGallons, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-[#DDD7CC]/80">
                <dt className="font-medium text-[#1C2520]">• Est. Headworks:</dt>
                <dd className="font-mono-num font-semibold text-[#1E3A2F]">
                  ${result.estimatedCostUsd.toFixed(2)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Right Blueprint Card */}
        <div className="print-blueprint-wrapper rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-3.5">
            <div>
              <h1 className="font-[family-name:var(--font-display)] text-[19px] sm:text-[21px] font-semibold leading-tight tracking-[-0.015em] text-[#1E3A2F]">
                Zone GPH Flow &amp; Drip Timer Runtime ({result.beds.length}{' '}
                {result.beds.length === 1 ? 'Bed' : 'Beds'})
              </h1>
              <p className="mt-0.5 text-[12.5px] text-[#5A645E] font-mono-num">
                Irrigation Zone Schematic &bull; {formatFlow(result.totalZoneFlowGph, unit)} &bull;
                Timer: {result.zoneMinutesPerSession} min &times; {input.wateringDaysPerWeek} days/wk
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
                  Print<span className="hidden sm:inline"> Timer</span> Sheet
                </span>
              </button>
              <DownloadPngButton
                containerRef={svgStageRef}
                title={`Zone GPH Flow & Drip Timer (${result.beds.length} ${
                  result.beds.length === 1 ? 'Bed' : 'Beds'
                })`}
                subtitle={`${formatFlow(result.totalZoneFlowGph, unit)} • Timer ${
                  result.zoneMinutesPerSession
                } min × ${input.wateringDaysPerWeek} days/wk`}
                filename={buildBlueprintFilename(
                  'zone-gph',
                  `${result.beds.length}beds-${Math.round(result.totalZoneFlowGph)}gph`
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
                    <span>Copy Schedule</span>
                  </>
                )}
              </button>
              <ShareLinkButton getShareUrl={getShareUrl} />
            </div>
          </div>

          <div ref={svgStageRef} className="print-svg-stage bg-white p-2 sm:p-3">
            <ZoneRuntimeSvg result={result} unit={unit} />
          </div>
        </div>
      </section>

      {/* Diagnostic Strip */}
      <section aria-label="Zone Diagnostics" className="no-print grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div
          className={`rounded-[10px] border p-4 ${
            result.zoneStatus === 'split-required'
              ? 'border-[#C86D51] bg-[#FDF8F6]'
              : 'border-[#DDD7CC] bg-[#FAF9F5]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#1C2520]">Zone Capacity</span>
            {result.zoneStatus === 'split-required' ? (
              <AlertTriangle className="w-4 h-4 text-[#C86D51]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#1E3A2F]" />
            )}
          </div>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {result.utilizationPct}%
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            {result.zoneStatus === 'split-required'
              ? `Split into ${result.recommendedZoneCount} timed zones or upgrade to 3/4" mainline.`
              : `Safely under ${formatFlow(result.limitingCapacityGph, unit)} ${result.limitingFactor} limit.`}
          </p>
        </div>

        <div
          className={`rounded-[10px] border p-4 ${
            result.hasRunoffRisk
              ? 'border-[#C86D51] bg-[#FDF8F6]'
              : 'border-[#DDD7CC] bg-[#FAF9F5]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#1C2520]">
              {result.zoneCycleSoak.mitigation === 'cycle-soak'
                ? 'Cycle-Soak Timer'
                : result.zoneCycleSoak.mitigation === 'reduce-rate'
                  ? 'Reduce Flow / Grid'
                  : 'Recommended Timer'}
            </span>
            {result.hasRunoffRisk && <AlertTriangle className="w-4 h-4 text-[#C86D51]" />}
          </div>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {result.zoneCycleSoak.mitigation === 'cycle-soak'
              ? `${result.zoneCycleSoak.cycleCount} × ${result.zoneCycleSoak.minutesPerCycle} min`
              : `${result.zoneMinutesPerSession} min`}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E] font-mono-num">
            {result.zoneCycleSoak.mitigation === 'cycle-soak'
              ? `Total ${result.zoneMinutesPerSession} min • ${result.zoneCycleSoak.soakMinutesBetweenCycles} min soak between cycles`
              : result.zoneCycleSoak.mitigation === 'reduce-rate'
                ? `Ponds too fast for ≥3 min cycles; use ${formatFlow(0.5, unit)} or wider spacing`
                : `Run ${input.wateringDaysPerWeek} days/wk to deliver ${formatDepthInches(input.weeklyTargetInches, unit)}`}
          </p>
        </div>

        <div
          className={`rounded-[10px] border p-4 ${
            result.hydrozoneMismatch
              ? 'border-[#C86D51] bg-[#FDF8F6]'
              : 'border-[#DDD7CC] bg-[#FAF9F5]'
          }`}
        >
          <span className="text-[12.5px] font-semibold text-[#1C2520]">Hydrozone Balance</span>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {result.hydrozoneMismatch ? 'Mismatch' : 'Balanced'}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            {result.hydrozoneMismatch
              ? 'Beds have different precipitation rates; use inline shutoffs or match spacing.'
              : 'All beds apply water at a uniform rate on one timer.'}
          </p>
        </div>

        <div className="rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-4">
          <span className="text-[12.5px] font-semibold text-[#1C2520]">Weekly Water Volume</span>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {formatVolumeGallons(result.weeklyTotalGallons, unit)}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E] font-mono-num">
            Across {result.totalEmitters} emitters ({formatAreaSqFt(result.totalAreaSqFt, unit)})
          </p>
        </div>
      </section>

      {result.hasRunoffRisk && (
        <div
          role="status"
          className="no-print flex items-start gap-3 rounded-[10px] border border-[#C86D51] bg-[#FDF8F6] px-4 py-3 text-[13px] text-[#1C2520]"
        >
          <AlertTriangle className="w-4 h-4 text-[#C86D51] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold text-[#8F3E27]">
              {result.zoneCycleSoak.mitigation === 'cycle-soak'
                ? 'Cycle-Soak Recommended: Application Rate Exceeds Soil Intake'
                : 'Application Rate Too Fast for Cycle-Soak'}
            </div>
            <p className="text-[#46504A]">
              {result.zoneCycleSoak.mitigation === 'cycle-soak' ? (
                <>
                  {result.runoffBedNames.join(', ')} apply water faster than the soil absorbs it.
                  Split each{' '}
                  <span className="font-mono-num font-semibold">
                    {result.zoneMinutesPerSession} min
                  </span>{' '}
                  session into{' '}
                  <span className="font-mono-num font-semibold">
                    {result.zoneCycleSoak.cycleCount} &times; {result.zoneCycleSoak.minutesPerCycle}{' '}
                    min
                  </span>{' '}
                  cycles with a{' '}
                  <span className="font-mono-num font-semibold">
                    {result.zoneCycleSoak.soakMinutesBetweenCycles} min
                  </span>{' '}
                  soak pause between cycles to prevent edge runoff.
                </>
              ) : (
                <>
                  {result.runoffBedNames.join(', ')} pond too quickly for a practical &ge;3 min
                  timer cycle. Switch those beds to{' '}
                  <span className="font-mono-num font-semibold">{formatFlow(0.5, unit)}</span>{' '}
                  emitters or widen emitter spacing to prevent runoff.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Per-Bed Breakdown Table */}
      <section className="no-print rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden">
        <div className="border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-3.5">
          <h2 className="font-[family-name:var(--font-display)] text-[18px] font-medium text-[#1C2520]">
            Per-Bed Flow &amp; Runtime Breakdown
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[#DDD7CC] bg-[#FAF9F5]/60 text-[12px] font-semibold text-[#5A645E]">
                <th className="py-2.5 pl-5 pr-3">Bed Name</th>
                <th className="py-2.5 px-3">Size</th>
                <th className="py-2.5 px-3 text-right">Emitters</th>
                <th className="py-2.5 px-3 text-right">Flow Rate</th>
                <th className="py-2.5 px-3 text-right">Precip. Rate</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Ideal Cycle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7CC]/70">
              {result.beds.map((bed) => (
                <tr key={bed.id} className="hover:bg-[#FAF9F5]/50">
                  <td className="py-2.5 pl-5 pr-3 font-medium text-[#1C2520]">{bed.name}</td>
                  <td className="py-2.5 px-3 font-mono-num text-[#46504A]">
                    {formatDimensionFeetInches(bed.widthFt, unit)} &times;{' '}
                    {formatDimensionFeetInches(bed.lengthFt, unit)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[#1C2520]">
                    {bed.emitterCount}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[#1E3A2F]">
                    {formatFlow(bed.flowGph, unit)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-[#46504A]">
                    <div>{formatPrecipRate(bed.applicationRateInPerHr, unit)}</div>
                    <div
                      className={`text-[11px] ${
                        bed.exceedsSoilIntake ? 'text-[#8F3E27] font-semibold' : 'text-[#5A645E]'
                      }`}
                    >
                      vs {formatPrecipRate(bed.soilIntakeRateInPerHr, unit)} {SOIL_SPECS[bed.soilType].label.toLowerCase()} intake
                    </div>
                  </td>
                  <td className="py-2.5 pl-3 pr-5 text-right font-mono-num font-medium text-[#1C2520]">
                    {bed.cycleSoak.mitigation === 'cycle-soak' ? (
                      <div>
                        <span className="text-[#8F3E27] font-semibold">
                          {bed.cycleSoak.cycleCount} &times; {bed.cycleSoak.minutesPerCycle} min
                        </span>
                        <div className="text-[11px] text-[#8F3E27]">Cycle-Soak</div>
                      </div>
                    ) : bed.cycleSoak.mitigation === 'reduce-rate' ? (
                      <div>
                        <span className="text-[#8F3E27] font-semibold">{bed.minutesPerSession} min</span>
                        <div className="text-[11px] text-[#8F3E27]">Reduce GPH/Grid</div>
                      </div>
                    ) : (
                      `${bed.minutesPerSession} min`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Zone Headworks & Trunk Hardware BOM */}
      <section
        aria-label="Zone Headworks and Trunk Hardware"
        className="no-print rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-4">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-[18px] font-medium text-[#1C2520]">
              Zone Headworks &amp; Trunk Hardware (BOM)
            </h2>
            <p className="text-[13px] text-[#5A645E]">
              Timer, filtration, 25 PSI regulator, mainline trunk, and per-bed shutoffs. Edit unit
              prices to match your local store.
            </p>
          </div>
          <div className="flex items-center gap-4">
            {customizedBomCount > 0 && (
              <button
                type="button"
                onClick={handleResetAllPrices}
                className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#DDD7CC] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#46504A] hover:border-[#1E3A2F] hover:text-[#1E3A2F] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Prices ({customizedBomCount})</span>
              </button>
            )}
            <div className="text-right font-mono-num">
              <div className="text-[12px] text-[#5A645E]">Est. Hardware</div>
              <div className="text-[18px] font-semibold text-[#1E3A2F]">
                ${result.estimatedCostUsd.toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[#DDD7CC] bg-[#FAF9F5]/60 text-[12px] font-semibold text-[#5A645E]">
                <th className="py-2.5 pl-5 pr-3">Component</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">Unit Est.</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7CC]/70">
              {result.bom.map((item) => {
                const isCustomPrice = customPrices[item.partId] !== undefined;
                const displayUnitPrice = toDisplayUnitPrice(item.unitPriceUsd, item.unit, unit);
                const priceInputValue = draftPrices[item.partId] ?? displayUnitPrice.toFixed(2);
                const priceSuffix = getUnitPriceSuffix(item.unit, unit);
                return (
                  <tr key={item.partId} className="hover:bg-[#FAF9F5]/50">
                    <td className="py-3 pl-5 pr-3">
                      <div className="font-medium text-[#1C2520]">{item.name}</div>
                      {/* Mobile Inline Unit Price Editor */}
                      <div className="mt-2 flex items-center gap-1.5 sm:hidden font-mono-num text-[12px] text-[#5A645E]">
                        <span>Unit:</span>
                        <label className="inline-flex items-center gap-1 rounded-[6px] border border-[#DDD7CC] bg-white px-2 py-0.5 focus-within:border-[#1E3A2F]">
                          <span className="text-[#5A645E]">$</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={priceInputValue}
                            onChange={(e) =>
                              handlePriceChange(item.partId, item.unit, e.target.value)
                            }
                            onBlur={() => handlePriceBlur(item.partId)}
                            aria-label={`Unit price for ${item.shortName}`}
                            className="w-16 bg-transparent text-right text-[#1C2520] focus:outline-none"
                          />
                          <span className="text-[11px] text-[#5A645E]">{priceSuffix}</span>
                        </label>
                        {isCustomPrice && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftPrices((prev) => {
                                const next = { ...prev };
                                delete next[item.partId];
                                return next;
                              });
                              resetPartPrice(item.partId);
                            }}
                            title="Reset to default price"
                            aria-label={`Reset price for ${item.shortName}`}
                            className="p-1 text-[#5A645E] hover:text-[#1E3A2F] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold text-[#1C2520] whitespace-nowrap">
                      {item.unit === 'ft'
                        ? formatTubingLength(item.quantity, unit)
                        : `${item.quantity} ${item.unit}`}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#5A645E] hidden sm:table-cell whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <label
                          className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 focus-within:border-[#1E3A2F] ${
                            isCustomPrice
                              ? 'border-[#1E3A2F]/60 bg-[#FAF9F5]'
                              : 'border-[#DDD7CC] bg-white'
                          }`}
                        >
                          <span className="text-[12px] text-[#5A645E]">$</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={priceInputValue}
                            onChange={(e) =>
                              handlePriceChange(item.partId, item.unit, e.target.value)
                            }
                            onBlur={() => handlePriceBlur(item.partId)}
                            aria-label={`Unit price for ${item.shortName}`}
                            className="w-16 bg-transparent text-right text-[12.5px] font-medium text-[#1C2520] focus:outline-none"
                          />
                          <span className="text-[11px] text-[#5A645E]">{priceSuffix}</span>
                        </label>
                        {isCustomPrice && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftPrices((prev) => {
                                const next = { ...prev };
                                delete next[item.partId];
                                return next;
                              });
                              resetPartPrice(item.partId);
                            }}
                            title="Reset to default price"
                            aria-label={`Reset price for ${item.shortName}`}
                            className="p-1 text-[#5A645E] hover:text-[#1E3A2F] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right font-mono-num font-medium text-[#1C2520] whitespace-nowrap">
                      ${item.lineTotalUsd.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <RelatedToolsBar
        context={{
          currentTool: 'zone-gph',
          unit,
          lengthFt: input.beds[0]?.lengthFt ?? 8,
          widthFt: input.beds[0]?.widthFt ?? 4,
          soilType: input.beds[0]?.soilType ?? 'loam',
          emitterSpacingIn: input.beds[0]?.emitterSpacingIn ?? 12,
          emitterFlowGph: input.beds[0]?.emitterFlowGph ?? 0.5,
          lateralRunLengthFt: input.beds[0]?.lengthFt ?? 8,
        }}
        headingLabel={`${input.beds[0]?.name ?? 'Primary Bed'} (${formatBedDims(
          input.beds[0]?.widthFt ?? 4,
          input.beds[0]?.lengthFt ?? 8,
          unit
        )})`}
      />
    </div>
  );
}
