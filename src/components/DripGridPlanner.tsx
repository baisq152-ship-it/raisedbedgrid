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
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  calculateDripGrid,
  formatPartsListText,
  type BedShape,
  type DripGridInput,
  type EmitterFlowGph,
  type EmitterSpacingIn,
} from '../core/drip-grid';
import { SOIL_SPECS, type SoilType } from '../core/standards';
import {
  formatAreaSqFt,
  formatDepthInches,
  formatDimensionFeetInches,
  formatFlow,
  formatInches,
  formatLength,
  formatPrecipRate,
  formatTubingLength,
} from '../core/units';
import {
  buildCrossToolLinks,
  buildFullShareUrl,
  buildToolHref,
  parseDripGridParams,
  registerActiveShareUrlProvider,
  serializeDripGridParams,
} from '../lib/tool-params';
import { useUnitSystem } from '../lib/unit-store';
import {
  fromDisplayUnitPrice,
  getUnitPriceSuffix,
  sanitizeUnitPrice,
  toDisplayUnitPrice,
  useCustomPartPrices,
} from '../lib/price-store';
import type { PartId } from '../data/parts-catalog';
import {
  formatEditableFeetValue,
  formatEditableInchesValue,
  getDripDimensionBounds,
  parseEditableFeetInput,
  parseEditableInchesInput,
} from '../lib/blueprint-interaction';
import BlueprintInteractiveOverlay from './BlueprintInteractiveOverlay';
import BlueprintSvg from './BlueprintSvg';
import DownloadPngButton from './DownloadPngButton';
import RelatedToolsBar from './RelatedToolsBar';
import ShareLinkButton from './ShareLinkButton';
import { buildBlueprintFilename } from '../lib/export-blueprint-png';

const DEFAULT_INPUT: DripGridInput = {
  bedShape: 'rectangle',
  lengthFt: 8,
  widthFt: 4,
  armWidthFt: 3,
  heightIn: 12,
  soilType: 'loam',
  emitterSpacingIn: 12,
  emitterFlowGph: 0.5,
};

function sliderStyle(value: number, min: number, max: number): CSSProperties {
  const pct = ((value - min) / (max - min)) * 100;
  return { '--slider-pct': `${Math.max(0, Math.min(100, pct))}%` } as CSSProperties;
}

interface EditableSidebarValueProps {
  testId: string;
  ariaLabel: string;
  displayLabel: string;
  rawEditValue: string;
  unitSuffix: string;
  onCommit: (raw: string) => void;
}

function EditableSidebarValue({
  testId,
  ariaLabel,
  displayLabel,
  rawEditValue,
  unitSuffix,
  onCommit,
}: EditableSidebarValueProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(rawEditValue);
  const cancelledRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#1E3A2F] bg-white px-1.5 py-0.5 font-mono-num">
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          value={draft}
          aria-label={ariaLabel}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (cancelledRef.current) {
              cancelledRef.current = false;
              setEditing(false);
              return;
            }
            onCommit(draft);
            setEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onCommit(draft);
              setEditing(false);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              cancelledRef.current = true;
              setEditing(false);
            }
          }}
          className="w-12 bg-transparent text-right text-[13px] font-semibold text-[#1C2520] focus:outline-none"
        />
        <span className="text-[11px] text-[#5A645E]">{unitSuffix}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel}
      title="Click to enter exact value"
      onClick={() => {
        cancelledRef.current = false;
        setDraft(rawEditValue);
        setEditing(true);
      }}
      className="cursor-text rounded-[4px] border border-dashed border-[#DDD7CC] px-1.5 py-0.5 font-mono-num font-semibold text-[#1C2520] transition-colors hover:border-[#1E3A2F] hover:bg-white focus-visible:border-[#1E3A2F] focus:outline-none"
    >
      {displayLabel}
    </button>
  );
}

export interface DripGridPlannerProps {
  initialInput?: Partial<DripGridInput>;
  headingTag?: 'h1' | 'h2';
  syncUrl?: boolean;
}

export default function DripGridPlanner({
  initialInput,
  headingTag = 'h1',
  syncUrl = true,
}: DripGridPlannerProps = {}) {
  const [unit] = useUnitSystem();
  const { customPrices, setPartPrice, resetPartPrice, resetAllPrices } = useCustomPartPrices();
  const [input, setInputRaw] = useState<DripGridInput>(() => ({ ...DEFAULT_INPUT, ...initialInput }));
  const [copiedParts, setCopiedParts] = useState(false);
  const [ownedParts, setOwnedParts] = useState<Record<string, boolean>>({});
  const [draftPrices, setDraftPrices] = useState<Partial<Record<PartId, string>>>({});
  const svgStageRef = useRef<HTMLDivElement>(null);
  const isDirtyRef = useRef(false);
  const HeadingTag = headingTag;

  useEffect(() => {
    setDraftPrices({});
  }, [unit]);

  const setInput = useCallback((updater: SetStateAction<DripGridInput>) => {
    isDirtyRef.current = true;
    setInputRaw(updater);
  }, []);

  // Hydrate initial state from URL search params on mount (hydration-safe, no replaceState)
  useEffect(() => {
    if (!syncUrl) return;
    try {
      const parsed = parseDripGridParams(window.location.search);
      if (parsed.hasParams && Object.keys(parsed.patch).length > 0) {
        setInputRaw((prev) => ({ ...prev, ...parsed.patch }));
      }
    } catch {
      // Ignore malformed URL params
    }
  }, [syncUrl]);

  // Sync state to URL query string ONLY after user interaction
  useEffect(() => {
    if (!syncUrl || !isDirtyRef.current) return;
    try {
      const nextUrl = buildToolHref(window.location.pathname, serializeDripGridParams(input, unit));
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // Ignore history API errors
    }
  }, [input, unit, syncUrl]);

  const getShareUrl = useCallback(
    () => buildFullShareUrl('/', serializeDripGridParams(input, unit)),
    [input, unit]
  );

  useEffect(() => registerActiveShareUrlProvider(getShareUrl), [getShareUrl]);

  const result = useMemo(() => calculateDripGrid(input, customPrices), [input, customPrices]);

  const customizedBomCount = useMemo(
    () => result.bom.filter((item) => customPrices[item.partId] !== undefined).length,
    [result.bom, customPrices]
  );

  const handlePriceChange = (
    partId: PartId,
    partUnit: 'ft' | 'pcs' | 'unit',
    rawValue: string
  ) => {
    setDraftPrices((prev) => ({ ...prev, [partId]: rawValue }));
    if (rawValue.trim() === '') return;
    const parsed = sanitizeUnitPrice(rawValue);
    if (parsed !== null) {
      setPartPrice(partId, fromDisplayUnitPrice(parsed, partUnit, unit));
    }
  };

  const handlePriceBlur = (partId: PartId) => {
    const draft = draftPrices[partId];
    if (draft !== undefined && draft.trim() === '') {
      resetPartPrice(partId);
    }
    setDraftPrices((prev) => {
      if (!(partId in prev)) return prev;
      const next = { ...prev };
      delete next[partId];
      return next;
    });
  };

  const handleResetAllPrices = () => {
    setDraftPrices({});
    resetAllPrices();
  };

  const ownedCount = useMemo(
    () => result.bom.filter((item) => Boolean(ownedParts[item.partId])).length,
    [result.bom, ownedParts]
  );

  const remainingCostUsd = useMemo(() => {
    return Number(
      result.bom
        .filter((item) => !ownedParts[item.partId])
        .reduce((sum, item) => sum + item.lineTotalUsd, 0)
        .toFixed(2)
    );
  }, [result.bom, ownedParts]);

  const crossToolLinks = useMemo(
    () =>
      buildCrossToolLinks({
        currentTool: 'drip-grid',
        unit,
        bedShape: result.bedShape,
        lengthFt: input.lengthFt,
        widthFt: input.widthFt,
        heightIn: input.heightIn,
        wallThicknessIn: result.wallThicknessIn,
        cornerStyle: result.wallThicknessIn <= 0.25 ? 'rounded' : 'square',
        interiorAreaSqFt: result.interiorAreaSqFt,
        soilType: input.soilType,
        emitterSpacingIn: input.emitterSpacingIn,
        emitterFlowGph: input.emitterFlowGph,
        lateralRunLengthFt: result.lateralRunLengthFt,
      }),
    [
      unit,
      result.bedShape,
      result.wallThicknessIn,
      result.interiorAreaSqFt,
      result.lateralRunLengthFt,
      input,
    ]
  );

  const runCheckHref =
    crossToolLinks.find((l) => l.id === 'run-check')?.href ?? '/quarter-inch-run-check/';
  const zoneGphHref =
    crossToolLinks.find((l) => l.id === 'zone-gph')?.href ?? '/zone-gph-runtime/';
  const soilMixHref = crossToolLinks.find((l) => l.id === 'soil-mix')?.href ?? '/soil-mix/';

  const handleCopyParts = async () => {
    try {
      await navigator.clipboard.writeText(formatPartsListText(result, unit, ownedParts));
      setCopiedParts(true);
      window.setTimeout(() => setCopiedParts(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const toggleOwned = (partId: string) => {
    setOwnedParts((prev) => ({ ...prev, [partId]: !prev[partId] }));
  };

  const headerDims =
    unit === 'metric'
      ? `${Math.round(input.widthFt * 30.48)} × ${Math.round(input.lengthFt * 30.48)} CM`
      : `${input.widthFt}' × ${input.lengthFt}'`;

  const spacingHeaderLabel = formatInches(input.emitterSpacingIn, unit);
  const shapePrefix =
    result.bedShape === 'l-shape'
      ? 'L-Shape '
      : result.bedShape === 'u-shape'
        ? 'U-Shape '
        : '';
  const activeShape = result.bedShape;
  const minLen = activeShape === 'u-shape' ? 6 : activeShape === 'l-shape' ? 4 : 2;
  const minWid = activeShape === 'rectangle' ? 1.5 : 4;
  const maxWid = activeShape === 'rectangle' ? 8 : 16;
  const maxArm =
    activeShape === 'l-shape'
      ? Math.max(1.5, Math.min(4.5, input.lengthFt - 2, input.widthFt - 2))
      : Math.max(1.5, Math.min(4, (input.lengthFt - 2) / 2, input.widthFt - 2));

  const handleSetLengthFt = useCallback(
    (nextFt: number) => {
      setInput((prev) => {
        const shape = prev.bedShape ?? 'rectangle';
        const b = getDripDimensionBounds(shape, nextFt, prev.widthFt);
        const clampedL = Math.min(b.maxLen, Math.max(b.minLen, nextFt));
        const nextBounds = getDripDimensionBounds(shape, clampedL, prev.widthFt);
        const currentArm = prev.armWidthFt ?? 3;
        return {
          ...prev,
          lengthFt: clampedL,
          armWidthFt: shape === 'rectangle' ? prev.armWidthFt : Math.min(currentArm, nextBounds.maxArm),
        };
      });
    },
    [setInput]
  );

  const handleSetWidthFt = useCallback(
    (nextFt: number) => {
      setInput((prev) => {
        const shape = prev.bedShape ?? 'rectangle';
        const b = getDripDimensionBounds(shape, prev.lengthFt, nextFt);
        const clampedW = Math.min(b.maxWid, Math.max(b.minWid, nextFt));
        const nextBounds = getDripDimensionBounds(shape, prev.lengthFt, clampedW);
        const currentArm = prev.armWidthFt ?? 3;
        return {
          ...prev,
          widthFt: clampedW,
          armWidthFt: shape === 'rectangle' ? prev.armWidthFt : Math.min(currentArm, nextBounds.maxArm),
        };
      });
    },
    [setInput]
  );

  const handleSetArmWidthFt = useCallback(
    (nextFt: number) => {
      setInput((prev) => {
        const shape = prev.bedShape ?? 'rectangle';
        const b = getDripDimensionBounds(shape, prev.lengthFt, prev.widthFt);
        return {
          ...prev,
          armWidthFt: Math.min(b.maxArm, Math.max(b.minArm, nextFt)),
        };
      });
    },
    [setInput]
  );

  const handleSetHeightIn = useCallback(
    (nextIn: number) => {
      setInput((prev) => ({
        ...prev,
        heightIn: Math.round(Math.min(36, Math.max(6, nextIn))),
      }));
    },
    [setInput]
  );

  const handleShapeSelect = (nextShape: BedShape) => {
    setInput((prev) => {
      if (nextShape === 'l-shape') {
        return {
          ...prev,
          bedShape: 'l-shape',
          lengthFt: Math.max(6, prev.lengthFt),
          widthFt: prev.widthFt < 6 ? 8 : prev.widthFt,
          armWidthFt: 3,
        };
      }
      if (nextShape === 'u-shape') {
        return {
          ...prev,
          bedShape: 'u-shape',
          lengthFt: Math.max(8, prev.lengthFt),
          widthFt: prev.widthFt < 6 ? 8 : prev.widthFt,
          armWidthFt: 2.5,
        };
      }
      return {
        ...prev,
        bedShape: 'rectangle',
        widthFt: Math.min(8, prev.widthFt),
      };
    });
  };

  return (
    <div className="space-y-6">
      {/* Print-Only Architectural Header */}
      <div className="print-only border-b-2 border-[#1E3A2F] pb-3 mb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="font-[family-name:var(--font-display)] text-[22px] font-semibold text-[#1E3A2F]">
              RaisedBedGrid — Raised Bed Drip Irrigation Schematic
            </div>
            <p className="text-[12px] text-[#5A645E] font-mono-num">
              Bed: {formatDimensionFeetInches(input.widthFt, unit)} ×{' '}
              {formatDimensionFeetInches(input.lengthFt, unit)} • Depth:{' '}
              {formatInches(input.heightIn, unit)} • Soil: {SOIL_SPECS[input.soilType].label} (
              {formatInches(result.soilSpreadDiameterIn, unit)} spread)
            </p>
          </div>
          <div className="text-right font-mono-num text-[12px]">
            <div className="font-semibold text-[#1C2520]">
              {result.rowCount} Rows • {result.totalEmitters} Emitters •{' '}
              {formatFlow(result.totalFlowGph, unit)}
            </div>
            <div className="text-[#5A645E]">
              Wetting Coverage: {result.wettingCoveragePct}% | Est. Total: $
              {result.estimatedCostUsd.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Blueprint Workbench */}
      <section aria-label="Drip Grid Calculator Workbench" className="grid grid-cols-1 lg:grid-cols-[336px_minmax(0,1fr)] gap-6 items-start">
        {/* Left Controls Sidebar */}
        <aside className="no-print rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-5 space-y-5">
          {/* BED DIMENSIONS */}
          <div>
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520] mb-3.5">
              Bed Dimensions
            </h2>

            {/* Bed Shape Selector */}
            <div className="mb-4">
              <div className="text-[13px] font-medium text-[#1C2520] mb-1.5">Bed Shape:</div>
              <div className="grid grid-cols-3 rounded-[8px] border border-[#DDD7CC] bg-white p-0.5 gap-0.5">
                {(
                  [
                    { id: 'rectangle', label: 'Rect' },
                    { id: 'l-shape', label: 'L-Shape' },
                    { id: 'u-shape', label: 'U-Shape' },
                  ] as const
                ).map((opt) => {
                  const selected = activeShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleShapeSelect(opt.id)}
                      className={`rounded-[6px] py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#1E3A2F] text-white'
                          : 'text-[#5A645E] hover:text-[#1C2520]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Kit Presets (Wood & Popular Modular Metal Kits) */}
            <div className="mb-4">
              <div className="text-[12px] font-medium text-[#5A645E] mb-1.5">Quick Kit Presets:</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    {
                      label: '4×8 Wood',
                      patch: {
                        bedShape: 'rectangle' as const,
                        lengthFt: 8,
                        widthFt: 4,
                        heightIn: 12,
                        wallThicknessIn: 1.5,
                      },
                    },
                    {
                      label: 'Vego 17" (3.5×6.5)',
                      patch: {
                        bedShape: 'rectangle' as const,
                        lengthFt: 6.5,
                        widthFt: 3.5,
                        heightIn: 17,
                        wallThicknessIn: 0.1,
                      },
                    },
                    {
                      label: 'Vego U (7×8.5)',
                      patch: {
                        bedShape: 'u-shape' as const,
                        lengthFt: 8.5,
                        widthFt: 7,
                        armWidthFt: 2.5,
                        heightIn: 17,
                        wallThicknessIn: 0.1,
                      },
                    },
                    {
                      label: 'Birdies 15" (3×6)',
                      patch: {
                        bedShape: 'rectangle' as const,
                        lengthFt: 6,
                        widthFt: 3,
                        heightIn: 15,
                        wallThicknessIn: 0.1,
                      },
                    },
                  ] as const
                ).map((preset) => {
                  const active =
                    activeShape === preset.patch.bedShape &&
                    input.lengthFt === preset.patch.lengthFt &&
                    input.widthFt === preset.patch.widthFt &&
                    input.heightIn === preset.patch.heightIn;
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

            <div className="space-y-4">
              {/* Length Slider */}
              <div>
                <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                  <label htmlFor="bed-length" className="font-medium text-[#1C2520]">
                    Length:
                  </label>
                  <EditableSidebarValue
                    testId="sidebar-edit-length"
                    ariaLabel="Edit bed length"
                    displayLabel={formatLength(input.lengthFt, unit)}
                    rawEditValue={formatEditableFeetValue(input.lengthFt, unit)}
                    unitSuffix={unit === 'metric' ? 'cm' : 'ft'}
                    onCommit={(raw) => {
                      const parsed = parseEditableFeetInput(raw, unit, minLen, 24);
                      if (parsed !== null) handleSetLengthFt(parsed);
                    }}
                  />
                </div>
                <input
                  id="bed-length"
                  type="range"
                  min={minLen}
                  max={24}
                  step={0.5}
                  value={input.lengthFt}
                  style={sliderStyle(input.lengthFt, minLen, 24)}
                  onChange={(e) => handleSetLengthFt(Number(e.target.value))}
                  className="bp-slider"
                />
              </div>

              {/* Width Slider */}
              <div>
                <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                  <label htmlFor="bed-width" className="font-medium text-[#1C2520]">
                    Width:
                  </label>
                  <EditableSidebarValue
                    testId="sidebar-edit-width"
                    ariaLabel="Edit bed width"
                    displayLabel={formatLength(input.widthFt, unit)}
                    rawEditValue={formatEditableFeetValue(input.widthFt, unit)}
                    unitSuffix={unit === 'metric' ? 'cm' : 'ft'}
                    onCommit={(raw) => {
                      const parsed = parseEditableFeetInput(raw, unit, minWid, maxWid);
                      if (parsed !== null) handleSetWidthFt(parsed);
                    }}
                  />
                </div>
                <input
                  id="bed-width"
                  type="range"
                  min={minWid}
                  max={maxWid}
                  step={0.5}
                  value={input.widthFt}
                  style={sliderStyle(input.widthFt, minWid, maxWid)}
                  onChange={(e) => handleSetWidthFt(Number(e.target.value))}
                  className="bp-slider"
                />
              </div>

              {/* Arm Width Slider (L-Shape & U-Shape) */}
              {activeShape !== 'rectangle' && (
                <div>
                  <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                    <label htmlFor="bed-arm" className="font-medium text-[#1C2520]">
                      Arm Width:
                    </label>
                    <EditableSidebarValue
                      testId="sidebar-edit-arm"
                      ariaLabel="Edit arm width"
                      displayLabel={formatLength(result.armWidthFt, unit)}
                      rawEditValue={formatEditableFeetValue(result.armWidthFt, unit)}
                      unitSuffix={unit === 'metric' ? 'cm' : 'ft'}
                      onCommit={(raw) => {
                        const parsed = parseEditableFeetInput(raw, unit, 1.5, maxArm);
                        if (parsed !== null) handleSetArmWidthFt(parsed);
                      }}
                    />
                  </div>
                  <input
                    id="bed-arm"
                    type="range"
                    min={1.5}
                    max={maxArm}
                    step={0.5}
                    value={result.armWidthFt}
                    style={sliderStyle(result.armWidthFt, 1.5, Math.max(2, maxArm))}
                    onChange={(e) => handleSetArmWidthFt(Number(e.target.value))}
                    className="bp-slider"
                  />
                  {activeShape === 'u-shape' && result.walkwayWidthFt !== null && (
                    <div className="mt-1.5 flex items-center justify-between rounded-[6px] border border-[#DDD7CC] bg-white px-2.5 py-1 text-[11.5px] font-mono-num text-[#5A645E]">
                      <span>Center Walkway:</span>
                      <span className="font-semibold text-[#1E3A2F]">
                        {formatDimensionFeetInches(result.walkwayWidthFt, unit)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Height Slider */}
              <div>
                <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                  <label htmlFor="bed-height" className="font-medium text-[#1C2520]">
                    Height:
                  </label>
                  <EditableSidebarValue
                    testId="sidebar-edit-height"
                    ariaLabel="Edit bed height"
                    displayLabel={formatInches(input.heightIn, unit)}
                    rawEditValue={formatEditableInchesValue(input.heightIn, unit)}
                    unitSuffix={unit === 'metric' ? 'cm' : 'in'}
                    onCommit={(raw) => {
                      const parsed = parseEditableInchesInput(raw, unit, 6, 36);
                      if (parsed !== null) handleSetHeightIn(parsed);
                    }}
                  />
                </div>
                <input
                  id="bed-height"
                  type="range"
                  min={6}
                  max={36}
                  step={1}
                  value={input.heightIn}
                  style={sliderStyle(input.heightIn, 6, 36)}
                  onChange={(e) => handleSetHeightIn(Number(e.target.value))}
                  className="bp-slider"
                />
              </div>
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          {/* SOIL & FLOW */}
          <div className="space-y-3.5">
            <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
              Soil &amp; Flow
            </h2>

            <div>
              <label htmlFor="soil-type" className="block text-[13px] font-medium text-[#1C2520] mb-1.5">
                Soil Type:
              </label>
              <select
                id="soil-type"
                value={input.soilType}
                onChange={(e) =>
                  setInput((prev) => ({ ...prev, soilType: e.target.value as SoilType }))
                }
                className="bp-select w-full rounded-[8px] border border-[#DDD7CC] px-3 py-2 text-[13.5px] text-[#1C2520] focus:border-[#1E3A2F] focus:outline-none"
              >
                <option value="sand">
                  {unit === 'metric' ? 'Sand (30 cm Wetting Spread)' : 'Sand (12" Wetting Spread)'}
                </option>
                <option value="loam">
                  {unit === 'metric' ? 'Loam (46 cm Wetting Spread)' : 'Loam (18" Wetting Spread)'}
                </option>
                <option value="clay">
                  {unit === 'metric' ? 'Clay (61 cm Wetting Spread)' : 'Clay (24" Wetting Spread)'}
                </option>
              </select>
              <p className="mt-1 text-[11.5px] font-mono-num text-[#5A645E]">
                Intake rate: {formatPrecipRate(result.soilIntakeRateInPerHr, unit)}
              </p>
            </div>

            <div>
              <label
                htmlFor="emitter-spacing"
                className="block text-[13px] font-medium text-[#1C2520] mb-1.5"
              >
                Emitter Spacing:
              </label>
              <select
                id="emitter-spacing"
                value={input.emitterSpacingIn}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    emitterSpacingIn: Number(e.target.value) as EmitterSpacingIn,
                  }))
                }
                className="bp-select w-full rounded-[8px] border border-[#DDD7CC] px-3 py-2 text-[13.5px] font-mono-num text-[#1C2520] focus:border-[#1E3A2F] focus:outline-none"
              >
                <option value={6}>{unit === 'metric' ? '15 cm (Dense)' : '6 in (Dense)'}</option>
                <option value={9}>{unit === 'metric' ? '23 cm (Standard)' : '9 in (Standard)'}</option>
                <option value={12}>{unit === 'metric' ? '30 cm (Loam Grid)' : '12 in'}</option>
                <option value={18}>{unit === 'metric' ? '46 cm (Clay Wide)' : '18 in'}</option>
              </select>
              <p
                className={`mt-1 text-[11.5px] font-mono-num ${
                  result.exceedsMaxRecommendedSpacing ? 'text-[#8F3E27] font-medium' : 'text-[#5A645E]'
                }`}
              >
                {result.exceedsMaxRecommendedSpacing
                  ? `Exceeds ${formatInches(result.maxRecommendedSpacingIn, unit)} max for ${SOIL_SPECS[input.soilType].label} soil`
                  : `Max recommended for ${SOIL_SPECS[input.soilType].label}: ${formatInches(result.maxRecommendedSpacingIn, unit)}`}
              </p>
            </div>

            <div>
              <div className="block text-[13px] font-medium text-[#1C2520] mb-2">Flow Rate:</div>
              <div className="flex items-center gap-5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-[13.5px] font-mono-num text-[#1C2520]">
                  <input
                    type="radio"
                    name="flow-rate"
                    value="0.5"
                    checked={input.emitterFlowGph === 0.5}
                    onChange={() =>
                      setInput((prev) => ({ ...prev, emitterFlowGph: 0.5 as EmitterFlowGph }))
                    }
                    className="bp-radio"
                  />
                  <span>{unit === 'metric' ? '1.9 L/h (0.5 GPH)' : '0.5 GPH'}</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer text-[13.5px] font-mono-num text-[#1C2520]">
                  <input
                    type="radio"
                    name="flow-rate"
                    value="1.0"
                    checked={input.emitterFlowGph === 1.0}
                    onChange={() =>
                      setInput((prev) => ({ ...prev, emitterFlowGph: 1.0 as EmitterFlowGph }))
                    }
                    className="bp-radio"
                  />
                  <span>{unit === 'metric' ? '3.8 L/h (1.0 GPH)' : '1.0 GPH'}</span>
                </label>
              </div>
            </div>
          </div>

          <hr className="border-[#DDD7CC]" />

          {/* MATERIALS & PARTS SUMMARY */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#1C2520]">
                Materials &amp; Parts Summary
              </h2>
              <span className="rounded-[5px] bg-[#C86D51] px-2 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase text-white">
                Estimate
              </span>
            </div>

            <dl className="space-y-1.5 text-[13px]">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• 1/2&quot; Manifold Poly:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {formatTubingLength(result.manifoldFeet, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• 1/4&quot; Drip Tubing:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {formatTubingLength(result.dripTubingFeet, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">
                  • Emitters ({formatFlow(input.emitterFlowGph, unit)}):
                </dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {result.totalEmitters} pcs
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• Barbed Tees &amp; Elbows:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">
                  {result.barbedTeesAndElbowsCount} pcs
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#46504A]">• 25 PSI Regulator &amp; Filter:</dt>
                <dd className="font-mono-num font-medium text-[#1C2520]">1 set</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-[#DDD7CC]/80">
                <dt className="font-medium text-[#1C2520]">• Total Flow:</dt>
                <dd
                  data-testid="total-flow-value"
                  className="font-mono-num font-semibold text-[#1E3A2F]"
                >
                  {formatFlow(result.totalFlowGph, unit)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="font-medium text-[#1C2520]">
                  {ownedCount > 0 ? `• Remaining (${ownedCount} owned):` : '• Est. Cost:'}
                </dt>
                <dd className="font-mono-num font-semibold text-[#1E3A2F]">
                  ${(ownedCount > 0 ? remainingCostUsd : result.estimatedCostUsd).toFixed(2)}
                </dd>
              </div>
            </dl>

            <a
              href="#hardware-checklist"
              className="mt-4 flex w-full items-center justify-center rounded-[8px] bg-[#1E3A2F] px-4 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#162B23] transition-colors"
            >
              View Full Hardware Checklist
            </a>
          </div>
        </aside>

        {/* Right Real-Time SVG Blueprint Card */}
        <div className="print-blueprint-wrapper rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden">
          {/* Card Header Bar */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-3.5">
            <div>
              <HeadingTag className="font-[family-name:var(--font-display)] text-[19px] sm:text-[21px] font-semibold leading-tight tracking-[-0.015em] text-[#1E3A2F]">
                {shapePrefix}Raised Bed Drip Irrigation Layout ({headerDims})
              </HeadingTag>
              <p className="mt-0.5 text-[12.5px] text-[#5A645E] font-mono-num">
                Top-Down Wetting Schematic &bull; {spacingHeaderLabel} Grid &mdash; {result.rowCount}{' '}
                {result.rowCount === 1 ? 'Row' : 'Rows'} &bull; {result.totalEmitters} Emitters
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-[8px] border border-[#1E3A2F] bg-[#1E3A2F] px-2.5 sm:px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-white hover:bg-[#162B23] transition-colors cursor-pointer whitespace-nowrap min-w-0"
              >
                <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>
                  Print PDF<span className="hidden sm:inline"> Blueprint</span>
                </span>
              </button>

              <DownloadPngButton
                containerRef={svgStageRef}
                title={`${shapePrefix}Raised Bed Drip Irrigation Layout (${headerDims})`}
                subtitle={`${spacingHeaderLabel} Grid • ${result.rowCount} ${
                  result.rowCount === 1 ? 'Row' : 'Rows'
                } • ${result.totalEmitters} Emitters • ${result.wettingCoveragePct}% Wetted`}
                filename={buildBlueprintFilename(
                  'drip-grid',
                  `${activeShape === 'rectangle' ? '' : `${activeShape}-`}${input.widthFt}x${
                    input.lengthFt
                  }-${input.soilType}`
                )}
              />

              <button
                type="button"
                onClick={handleCopyParts}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-[8px] border border-[#DDD7CC] bg-white px-2.5 sm:px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-[#1C2520] hover:border-[#1E3A2F] hover:text-[#1E3A2F] transition-colors cursor-pointer whitespace-nowrap min-w-0"
              >
                {copiedParts ? (
                  <>
                    <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1E3A2F] shrink-0" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#5A645E] shrink-0" />
                    <span>
                      Copy Parts<span className="hidden sm:inline"> List</span>
                    </span>
                  </>
                )}
              </button>

              <ShareLinkButton getShareUrl={getShareUrl} />
            </div>
          </div>

          {/* Responsive SVG Drafting Canvas */}
          <div ref={svgStageRef} className="print-svg-stage bg-white p-2 sm:p-3">
            <div className="relative">
              <BlueprintSvg result={result} unit={unit} />
              <BlueprintInteractiveOverlay
                result={result}
                unit={unit}
                onChangeLength={handleSetLengthFt}
                onChangeWidth={handleSetWidthFt}
                onChangeArmWidth={handleSetArmWidthFt}
              />
            </div>
          </div>
          <div className="no-print border-t border-[#EAE6DD] bg-[#FAF9F5]/70 px-4 py-1.5 text-[11.5px] text-[#5A645E]">
            Tip: Drag bed edges or click any dimension to enter exact measurements.
          </div>
        </div>
      </section>

      {/* Print-Only Compact 2-Column Hardware Checklist */}
      <div className="print-only mt-4 rounded-[6px] border border-[#C9C1B3] p-3">
        <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#1E3A2F] mb-2">
          {ownedCount > 0
            ? `Hardware Store Shopping Checklist (Remaining Est. $${remainingCostUsd.toFixed(
                2
              )} • Full Kit $${result.estimatedCostUsd.toFixed(2)})`
            : `Hardware Store Shopping Checklist (Est. $${result.estimatedCostUsd.toFixed(2)})`}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[11px]">
          {result.bom.map((item) => {
            const isOwned = Boolean(ownedParts[item.partId]);
            return (
              <div
                key={item.partId}
                className="flex items-center justify-between border-b border-[#EAE6DD] py-0.5"
              >
                <span className={isOwned ? 'text-[#5A645E] line-through' : 'text-[#1C2520]'}>
                  {isOwned ? '☑' : '☐'} {item.name}
                  {isOwned ? ' [Owned]' : ''}
                </span>
                <span className="font-mono-num font-semibold text-[#1C2520] ml-2">
                  {item.unit === 'ft'
                    ? formatTubingLength(item.quantity, unit)
                    : `${item.quantity} ${item.unit}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Agronomic Diagnostics Strip */}
      <section aria-label="Agronomic Diagnostics" className="no-print grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Wetting Coverage & Dry-Spot Alert */}
        {(() => {
          const hasDryZoneWarning = result.advisories.some(
            (a) => a.code === 'DRY_SPOTS_DETECTED'
          );
          return (
            <div
              className={`rounded-[10px] border p-4 ${
                hasDryZoneWarning
                  ? 'border-[#C86D51] bg-[#FDF8F6]'
                  : 'border-[#DDD7CC] bg-[#FAF9F5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#1C2520]">
                  Wetting Coverage
                </span>
                {hasDryZoneWarning ? (
                  <AlertTriangle className="w-4 h-4 text-[#C86D51] shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#1E3A2F] shrink-0" />
                )}
              </div>
              <div
                data-testid="coverage-value"
                className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]"
              >
                {result.wettingCoveragePct}%
              </div>
              {hasDryZoneWarning ? (
                <div className="mt-1.5 space-y-2">
                  <p className="text-[12.5px] leading-snug text-[#8F3E27]">
                    {result.dryAreaPct}% dry gap detected in {SOIL_SPECS[input.soilType].label}{' '}
                    soil.
                  </p>
                  {input.emitterSpacingIn !== result.recommendedSpacingIn && (
                    <button
                      type="button"
                      onClick={() =>
                        setInput((prev) => ({
                          ...prev,
                          emitterSpacingIn: result.recommendedSpacingIn,
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-[6px] bg-[#C86D51] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#B25A3F] transition-colors cursor-pointer"
                    >
                      Apply {formatInches(result.recommendedSpacingIn, unit)} Grid
                    </button>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[12.5px] text-[#5A645E]">
                  {result.dryAreaPct > 0
                    ? `Near-complete overlap (${result.dryAreaPct}% minor edge gap).`
                    : `Full lateral overlap (${result.overlapPct}% double-wetted).`}
                </p>
              )}
            </div>
          );
        })()}

        {/* 2. 1/4" Run Length & Flow Safety */}
        <div
          className={`rounded-[10px] border p-4 ${
            result.exceedsMaxRunLength || result.exceedsMaxLateralFlow
              ? 'border-[#C86D51] bg-[#FDF8F6]'
              : 'border-[#DDD7CC] bg-[#FAF9F5]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#1C2520]">
              1/4&quot; Lateral Check
            </span>
            <a
              href={runCheckHref}
              className="text-[12px] font-medium text-[#1E3A2F] hover:underline inline-flex items-center gap-0.5"
            >
              Details <ArrowRight className="w-3 h-3" />
            </a>
          </div>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {formatTubingLength(result.lateralRunLengthFt, unit)}{' '}
            <span className="text-[13px] font-normal text-[#5A645E]">
              / {formatFlow(result.flowPerLateralGph, unit)}
            </span>
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E]">
            {result.exceedsMaxRunLength || result.exceedsMaxLateralFlow
              ? 'Exceeds CSU 30 ft / 30 GPH limit. Center-feed the manifold.'
              : 'Within CSU 30 ft & 30 GPH friction-loss safety limits.'}
          </p>
        </div>

        {/* 3. Recommended Drip Runtime & Soil Intake Check */}
        <div
          className={`rounded-[10px] border p-4 ${
            result.exceedsSoilIntake
              ? 'border-[#C86D51] bg-[#FDF8F6]'
              : 'border-[#DDD7CC] bg-[#FAF9F5]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#1C2520]">
              {result.cycleSoak.mitigation === 'cycle-soak'
                ? 'Cycle-Soak Runtime'
                : result.cycleSoak.mitigation === 'reduce-rate'
                  ? 'Reduce Flow / Grid'
                  : 'Est. Timer Runtime'}
            </span>
            <a
              href={zoneGphHref}
              className="text-[12px] font-medium text-[#1E3A2F] hover:underline inline-flex items-center gap-0.5"
            >
              Zone Tool <ArrowRight className="w-3 h-3" />
            </a>
          </div>
          {result.cycleSoak.mitigation === 'cycle-soak' ? (
            <>
              <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
                {result.cycleSoak.cycleCount} &times; {result.cycleSoak.minutesPerCycle} min
                <span className="text-[13px] font-normal text-[#8F3E27]"> cycle-soak</span>
              </div>
              <p className="mt-1 text-[12px] leading-snug text-[#8F3E27]">
                {formatPrecipRate(result.applicationRateInPerHr, unit)} ponds after ~
                {result.cycleSoak.timeToRunoffMinutes} min ({formatPrecipRate(result.soilIntakeRateInPerHr, unit)}{' '}
                intake) &mdash; rest {result.cycleSoak.soakMinutesBetweenCycles} min between cycles.
              </p>
              {input.emitterFlowGph === 1.0 && (
                <button
                  type="button"
                  onClick={() =>
                    setInput((prev) => ({
                      ...prev,
                      emitterFlowGph: 0.5,
                    }))
                  }
                  className="mt-2 inline-flex items-center gap-1 rounded-[6px] bg-[#C86D51] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#B25A3F] transition-colors cursor-pointer"
                >
                  Switch to {formatFlow(0.5, unit)}
                </button>
              )}
            </>
          ) : result.cycleSoak.mitigation === 'reduce-rate' ? (
            <>
              <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
                {formatPrecipRate(result.applicationRateInPerHr, unit)}
                <span className="text-[13px] font-normal text-[#8F3E27]">
                  {' '}
                  (ponds ~{result.cycleSoak.timeToRunoffMinutes}m)
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-snug text-[#8F3E27]">
                Too fast for a &ge;3 min timer cycle ({formatPrecipRate(result.soilIntakeRateInPerHr, unit)}{' '}
                {SOIL_SPECS[input.soilType].label} intake). Lower emitter flow or widen spacing.
              </p>
              {input.emitterFlowGph === 1.0 ? (
                <button
                  type="button"
                  onClick={() =>
                    setInput((prev) => ({
                      ...prev,
                      emitterFlowGph: 0.5,
                    }))
                  }
                  className="mt-2 inline-flex items-center gap-1 rounded-[6px] bg-[#C86D51] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#B25A3F] transition-colors cursor-pointer"
                >
                  Switch to {formatFlow(0.5, unit)}
                </button>
              ) : (
                input.emitterSpacingIn < result.recommendedSpacingIn && (
                  <button
                    type="button"
                    onClick={() =>
                      setInput((prev) => ({
                        ...prev,
                        emitterSpacingIn: result.recommendedSpacingIn,
                      }))
                    }
                    className="mt-2 inline-flex items-center gap-1 rounded-[6px] bg-[#C86D51] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#B25A3F] transition-colors cursor-pointer"
                  >
                    Apply {formatInches(result.recommendedSpacingIn, unit)} Grid
                  </button>
                )
              )}
            </>
          ) : (
            <>
              <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
                {result.runtimeMinutesForQuarterInch} min
                <span className="text-[13px] font-normal text-[#5A645E]">
                  {' '}
                  / {formatDepthInches(0.25, unit)} soak
                </span>
              </div>
              <p className="mt-1 text-[12px] text-[#5A645E] font-mono-num">
                {formatPrecipRate(result.applicationRateInPerHr, unit)} vs{' '}
                {formatPrecipRate(result.soilIntakeRateInPerHr, unit)} intake &bull; ~
                {result.runtimeMinutesForOneInchWeekly} min/wk
              </p>
            </>
          )}
        </div>

        {/* 4. Interior Area & Soil Volume */}
        <div className="rounded-[10px] border border-[#DDD7CC] bg-[#FAF9F5] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#1C2520]">
              Planting Area &amp; Soil
            </span>
            <a
              href={soilMixHref}
              className="text-[12px] font-medium text-[#1E3A2F] hover:underline inline-flex items-center gap-0.5"
            >
              Soil Calc <ArrowRight className="w-3 h-3" />
            </a>
          </div>
          <div className="mt-1.5 font-mono-num text-[22px] font-semibold text-[#1C2520]">
            {formatAreaSqFt(result.interiorAreaSqFt, unit)}
          </div>
          <p className="mt-1 text-[12.5px] text-[#5A645E] font-mono-num">
            {unit === 'metric'
              ? `${Math.round(result.soilVolumeCuFt * 28.3168)} L soil volume`
              : `${result.soilVolumeCuFt} cu ft soil volume`}
          </p>
        </div>
      </section>

      {/* Interactive Hardware Store BOM Checklist */}
      <section
        id="hardware-checklist"
        aria-label="Full Hardware Bill of Materials"
        className="no-print rounded-[10px] border border-[#DDD7CC] bg-white overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD7CC] bg-[#FAF9F5] px-5 py-4">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-[19px] font-medium text-[#1C2520]">
              Hardware Store Bill of Materials (BOM)
            </h2>
            <p className="text-[13px] text-[#5A645E]">
              Check off parts you already own or edit unit prices to match your local hardware store.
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
              <div className="text-[12px] text-[#5A645E]">Remaining Est. Cost</div>
              <div className="text-[18px] font-semibold text-[#1E3A2F]">
                ${remainingCostUsd.toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[#DDD7CC] bg-[#FAF9F5]/60 text-[12px] font-semibold text-[#5A645E]">
                <th className="py-2.5 pl-5 pr-3 w-12">Have</th>
                <th className="py-2.5 px-3">Component &amp; Specification</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">Unit Est.</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7CC]/70">
              {result.bom.map((item) => {
                const isOwned = Boolean(ownedParts[item.partId]);
                const isCustomPrice = customPrices[item.partId] !== undefined;
                const displayUnitPrice = toDisplayUnitPrice(item.unitPriceUsd, item.unit, unit);
                const priceInputValue = draftPrices[item.partId] ?? displayUnitPrice.toFixed(2);
                const priceSuffix = getUnitPriceSuffix(item.unit, unit);
                return (
                  <tr
                    key={item.partId}
                    className={isOwned ? 'bg-[#FAF9F5] opacity-65' : 'hover:bg-[#FAF9F5]/50'}
                  >
                    <td className="py-3 pl-5 pr-3">
                      <input
                        type="checkbox"
                        checked={isOwned}
                        onChange={() => toggleOwned(item.partId)}
                        aria-label={`Mark ${item.shortName} as already owned`}
                        className="h-4 w-4 rounded border-[#DDD7CC] accent-[#1E3A2F] cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <div className={`font-medium text-[#1C2520] ${isOwned ? 'line-through' : ''}`}>
                        {item.name}
                      </div>
                      <div className="text-[12.5px] text-[#5A645E] flex flex-wrap items-center gap-2">
                        <span>{item.spec}</span>
                        {item.affiliateUrl && (
                          <a
                            href={item.affiliateUrl}
                            target="_blank"
                            rel="sponsored noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#1E3A2F] font-medium hover:underline"
                          >
                            View Part <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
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
          currentTool: 'drip-grid',
          unit,
          bedShape: result.bedShape,
          lengthFt: input.lengthFt,
          widthFt: input.widthFt,
          heightIn: input.heightIn,
          wallThicknessIn: result.wallThicknessIn,
          cornerStyle: result.wallThicknessIn <= 0.25 ? 'rounded' : 'square',
          interiorAreaSqFt: result.interiorAreaSqFt,
          soilType: input.soilType,
          emitterSpacingIn: input.emitterSpacingIn,
          emitterFlowGph: input.emitterFlowGph,
          lateralRunLengthFt: result.lateralRunLengthFt,
        }}
        headingLabel={`${shapePrefix}${headerDims} Bed`}
        note={
          result.bedShape !== 'rectangle'
            ? `Rectangle-only tools auto-match your ${formatAreaSqFt(result.interiorAreaSqFt, unit)} net soil cavity.`
            : undefined
        }
      />
    </div>
  );
}
