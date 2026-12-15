import { PARTS_CATALOG, type PartId } from '../data/parts-catalog';
import { resolvePartUnitPriceUsd, type CustomPartPrices } from '../lib/price-store';
import { SITE_URL } from '../data/site';
import type { UnitSystem } from '../lib/unit-store';
import { calculateDripGrid, type EmitterFlowGph, type EmitterSpacingIn } from './drip-grid';
import {
  GALLONS_PER_SQFT_INCH,
  MAX_PRACTICAL_CYCLES,
  MIN_PRACTICAL_CYCLE_MINUTES,
  SOIL_SPECS,
  evaluateSoilRunoff,
  type CycleSoakRecommendation,
  type RunoffMitigation,
  type SoilType,
} from './standards';
import {
  formatDepthInches,
  formatDimensionFeetInches,
  formatFlow,
  formatPrecipRate,
  formatTubingLength,
  formatVolumeGallons,
} from './units';

export type MainlineSizeIn = 0.5 | 0.75;

export interface ZoneBedInput {
  id: string;
  name: string;
  lengthFt: number;
  widthFt: number;
  soilType: SoilType;
  emitterSpacingIn: EmitterSpacingIn;
  emitterFlowGph: EmitterFlowGph;
}

export interface ZoneRuntimeInput {
  spigotGpm: number;
  mainlineSizeIn: MainlineSizeIn;
  weeklyTargetInches: number;
  wateringDaysPerWeek: number;
  beds: ZoneBedInput[];
}

export interface ZoneBedBreakdown {
  id: string;
  name: string;
  lengthFt: number;
  widthFt: number;
  soilType: SoilType;
  emitterSpacingIn: EmitterSpacingIn;
  emitterFlowGph: EmitterFlowGph;
  areaSqFt: number;
  emitterCount: number;
  flowGph: number;
  applicationRateInPerHr: number;
  soilIntakeRateInPerHr: number;
  exceedsSoilIntake: boolean;
  cycleSoak: CycleSoakRecommendation;
  minutesPerSession: number;
  weeklyGallons: number;
}

export interface ZoneScheduleDay {
  day: string;
  shortDay: string;
  active: boolean;
  minutes: number;
}

export type ZoneStatus = 'ok' | 'near-limit' | 'split-required';

export interface ZoneAdvisory {
  code:
    | 'ZONE_SPLIT_REQUIRED'
    | 'NEAR_CAPACITY_LIMIT'
    | 'HYDROZONE_MISMATCH'
    | 'SOIL_RUNOFF_CYCLE_SOAK';
  severity: 'warning' | 'danger';
  title: string;
  message: string;
}

export interface ZoneCycleSoakSummary {
  recommended: boolean;
  mitigation: RunoffMitigation;
  cycleCount: number;
  minutesPerCycle: number;
  soakMinutesBetweenCycles: number;
}

export interface ZoneBomItem {
  partId: PartId;
  name: string;
  shortName: string;
  quantity: number;
  unit: 'ft' | 'pcs' | 'unit';
  unitPriceUsd: number;
  lineTotalUsd: number;
}

export interface ZoneRuntimeResult {
  input: ZoneRuntimeInput;
  beds: ZoneBedBreakdown[];
  totalAreaSqFt: number;
  totalEmitters: number;
  totalZoneFlowGph: number;
  totalZoneFlowGpm: number;
  spigotCapacityGph: number;
  safeSpigotBudgetGph: number;
  mainlineCapacityGph: number;
  limitingCapacityGph: number;
  limitingFactor: 'mainline' | 'spigot';
  utilizationPct: number;
  zoneStatus: ZoneStatus;
  recommendedZoneCount: number;
  avgApplicationRateInPerHr: number;
  zoneMinutesPerSession: number;
  weeklyTotalGallons: number;
  hydrozoneMismatch: boolean;
  hasRunoffRisk: boolean;
  runoffBedNames: string[];
  zoneCycleSoak: ZoneCycleSoakSummary;
  scheduleDays: ZoneScheduleDay[];
  advisories: ZoneAdvisory[];
  bom: ZoneBomItem[];
  estimatedCostUsd: number;
}

const WEEKDAYS: { day: string; shortDay: string }[] = [
  { day: 'Monday', shortDay: 'MON' },
  { day: 'Tuesday', shortDay: 'TUE' },
  { day: 'Wednesday', shortDay: 'WED' },
  { day: 'Thursday', shortDay: 'THU' },
  { day: 'Friday', shortDay: 'FRI' },
  { day: 'Saturday', shortDay: 'SAT' },
  { day: 'Sunday', shortDay: 'SUN' },
];

const DAY_PATTERNS: Record<number, number[]> = {
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 2, 4, 6],
  5: [0, 1, 3, 4, 6],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function calculateZoneRuntime(
  rawInput: ZoneRuntimeInput,
  customPrices?: CustomPartPrices
): ZoneRuntimeResult {
  const safeBedsInput: ZoneBedInput[] =
    rawInput.beds && rawInput.beds.length > 0
      ? rawInput.beds.slice(0, 8)
      : [
          {
            id: 'bed-1',
            name: 'Raised Bed 1',
            lengthFt: 8,
            widthFt: 4,
            soilType: 'loam',
            emitterSpacingIn: 12,
            emitterFlowGph: 0.5,
          },
        ];

  const input: ZoneRuntimeInput = {
    spigotGpm: clamp(rawInput.spigotGpm, 1.5, 15),
    mainlineSizeIn: rawInput.mainlineSizeIn === 0.75 ? 0.75 : 0.5,
    weeklyTargetInches: clamp(rawInput.weeklyTargetInches, 0.25, 3.0),
    wateringDaysPerWeek: Math.round(clamp(rawInput.wateringDaysPerWeek, 1, 7)),
    beds: safeBedsInput,
  };

  const depthPerSessionIn = input.weeklyTargetInches / input.wateringDaysPerWeek;

  const beds: ZoneBedBreakdown[] = input.beds.map((bed, idx) => {
    const grid = calculateDripGrid({
      lengthFt: bed.lengthFt,
      widthFt: bed.widthFt,
      heightIn: 12,
      soilType: bed.soilType,
      emitterSpacingIn: bed.emitterSpacingIn,
      emitterFlowGph: bed.emitterFlowGph,
    });

    const areaSqFt = grid.interiorAreaSqFt;
    const flowGph = grid.totalFlowGph;
    // Application rate (in/hr) = GPH / (Area sq ft * 0.623377)
    const applicationRateInPerHr = Number(
      (flowGph / Math.max(0.5, areaSqFt * GALLONS_PER_SQFT_INCH)).toFixed(2)
    );
    const minutesPerSession = Math.max(
      1,
      Math.round((depthPerSessionIn / Math.max(0.05, applicationRateInPerHr)) * 60)
    );
    const weeklyGallons = Number(
      (areaSqFt * input.weeklyTargetInches * GALLONS_PER_SQFT_INCH).toFixed(1)
    );
    const cycleSoak = evaluateSoilRunoff(
      applicationRateInPerHr,
      grid.input.soilType,
      minutesPerSession
    );

    return {
      id: bed.id || `bed-${idx + 1}`,
      name: bed.name?.trim() || `Bed ${idx + 1}`,
      lengthFt: grid.input.lengthFt,
      widthFt: grid.input.widthFt,
      soilType: grid.input.soilType,
      emitterSpacingIn: grid.input.emitterSpacingIn,
      emitterFlowGph: grid.input.emitterFlowGph,
      areaSqFt,
      emitterCount: grid.totalEmitters,
      flowGph,
      applicationRateInPerHr,
      soilIntakeRateInPerHr: cycleSoak.soilIntakeRateInPerHr,
      exceedsSoilIntake: cycleSoak.exceedsSoilIntake,
      cycleSoak,
      minutesPerSession,
      weeklyGallons,
    };
  });

  const totalAreaSqFt = Number(beds.reduce((s, b) => s + b.areaSqFt, 0).toFixed(2));
  const totalEmitters = beds.reduce((s, b) => s + b.emitterCount, 0);
  const totalZoneFlowGph = Number(beds.reduce((s, b) => s + b.flowGph, 0).toFixed(2));
  const totalZoneFlowGpm = Number((totalZoneFlowGph / 60).toFixed(2));

  const spigotCapacityGph = Number((input.spigotGpm * 60).toFixed(1));
  // Keep <= 75% of raw spigot capacity to preserve dynamic pressure under load
  const safeSpigotBudgetGph = Number((spigotCapacityGph * 0.75).toFixed(1));
  const mainlineCapacityGph = input.mainlineSizeIn === 0.75 ? 480 : 200;

  const limitingCapacityGph = Math.min(safeSpigotBudgetGph, mainlineCapacityGph);
  const limitingFactor: 'mainline' | 'spigot' =
    mainlineCapacityGph <= safeSpigotBudgetGph ? 'mainline' : 'spigot';

  const utilizationPct = Number(
    ((totalZoneFlowGph / Math.max(1, limitingCapacityGph)) * 100).toFixed(1)
  );

  let zoneStatus: ZoneStatus = 'ok';
  if (totalZoneFlowGph > limitingCapacityGph) {
    zoneStatus = 'split-required';
  } else if (utilizationPct >= 80) {
    zoneStatus = 'near-limit';
  }

  const recommendedZoneCount = Math.max(1, Math.ceil(totalZoneFlowGph / limitingCapacityGph));

  const avgApplicationRateInPerHr = Number(
    (totalZoneFlowGph / Math.max(0.5, totalAreaSqFt * GALLONS_PER_SQFT_INCH)).toFixed(2)
  );
  const zoneMinutesPerSession = Math.max(
    1,
    Math.round((depthPerSessionIn / Math.max(0.05, avgApplicationRateInPerHr)) * 60)
  );
  const weeklyTotalGallons = Number(
    (totalAreaSqFt * input.weeklyTargetInches * GALLONS_PER_SQFT_INCH).toFixed(1)
  );

  const rates = beds.map((b) => b.applicationRateInPerHr);
  const minRate = Math.min(...rates);
  const maxRate = Math.max(...rates);
  const hydrozoneMismatch = beds.length > 1 && maxRate / Math.max(0.05, minRate) > 1.5;

  const runoffBeds = beds.filter((b) => b.exceedsSoilIntake);
  const hasRunoffRisk = runoffBeds.length > 0;
  const runoffBedNames = runoffBeds.map((b) => b.name);
  const zoneCycleSoak: ZoneCycleSoakSummary = hasRunoffRisk
    ? (() => {
        const hasReduceRateBed = runoffBeds.some(
          (b) => b.cycleSoak.mitigation === 'reduce-rate'
        );
        const pondingTimes = runoffBeds
          .map((b) => b.cycleSoak.timeToRunoffMinutes)
          .filter((t): t is number => t !== null && t > 0);
        const minTimeToRunoff =
          pondingTimes.length > 0 ? Math.min(...pondingTimes) : zoneMinutesPerSession;
        const requiredCycles = Math.max(2, Math.ceil(zoneMinutesPerSession / minTimeToRunoff));
        const canCycleSoak =
          !hasReduceRateBed &&
          minTimeToRunoff >= MIN_PRACTICAL_CYCLE_MINUTES &&
          requiredCycles <= MAX_PRACTICAL_CYCLES &&
          zoneMinutesPerSession / requiredCycles >= MIN_PRACTICAL_CYCLE_MINUTES;

        if (!canCycleSoak) {
          return {
            recommended: false,
            mitigation: 'reduce-rate',
            cycleCount: 1,
            minutesPerCycle: zoneMinutesPerSession,
            soakMinutesBetweenCycles: 0,
          };
        }

        const soakMinutesBetweenCycles = Math.max(
          ...runoffBeds.map((b) => b.cycleSoak.soakMinutesBetweenCycles)
        );
        return {
          recommended: true,
          mitigation: 'cycle-soak',
          cycleCount: requiredCycles,
          minutesPerCycle: Math.round(zoneMinutesPerSession / requiredCycles),
          soakMinutesBetweenCycles,
        };
      })()
    : {
        recommended: false,
        mitigation: 'none',
        cycleCount: 1,
        minutesPerCycle: zoneMinutesPerSession,
        soakMinutesBetweenCycles: 0,
      };

  const activeIndices = DAY_PATTERNS[input.wateringDaysPerWeek] ?? DAY_PATTERNS[4];
  const scheduleDays: ZoneScheduleDay[] = WEEKDAYS.map((d, idx) => {
    const active = activeIndices.includes(idx);
    return {
      day: d.day,
      shortDay: d.shortDay,
      active,
      minutes: active ? zoneMinutesPerSession : 0,
    };
  });

  const advisories: ZoneAdvisory[] = [];
  if (zoneStatus === 'split-required') {
    advisories.push({
      code: 'ZONE_SPLIT_REQUIRED',
      severity: 'danger',
      title: `Split Into ${recommendedZoneCount} Irrigation Zones`,
      message: `Zone demand (${totalZoneFlowGph} GPH) exceeds the ${limitingCapacityGph} GPH ${limitingFactor} capacity. Split into ${recommendedZoneCount} timed zones or upgrade to 3/4" mainline.`,
    });
  } else if (zoneStatus === 'near-limit') {
    advisories.push({
      code: 'NEAR_CAPACITY_LIMIT',
      severity: 'warning',
      title: 'Approaching Zone Flow Limit',
      message: `Zone uses ${utilizationPct}% of your ${limitingCapacityGph} GPH ${limitingFactor} budget. Leave headroom for future beds.`,
    });
  }

  if (hydrozoneMismatch) {
    advisories.push({
      code: 'HYDROZONE_MISMATCH',
      severity: 'warning',
      title: 'Hydrozone Application Rate Mismatch',
      message: `Fastest bed applies ${maxRate.toFixed(2)} in/hr vs ${minRate.toFixed(2)} in/hr in slowest bed. Match emitter spacing/GPH or add inline shutoffs.`,
    });
  }

  if (hasRunoffRisk) {
    const worstBed = runoffBeds.reduce((prev, cur) =>
      cur.cycleSoak.intakeRatio > prev.cycleSoak.intakeRatio ? cur : prev
    );
    if (zoneCycleSoak.mitigation === 'cycle-soak') {
      advisories.push({
        code: 'SOIL_RUNOFF_CYCLE_SOAK',
        severity: 'warning',
        title: 'Application Rate Exceeds Soil Intake (Cycle-Soak Recommended)',
        message: `${runoffBedNames.join(', ')} (${SOIL_SPECS[worstBed.soilType].label} absorbs ${worstBed.soilIntakeRateInPerHr.toFixed(2)} in/hr vs ${worstBed.applicationRateInPerHr.toFixed(2)} in/hr applied). Split timer into ${zoneCycleSoak.cycleCount} × ${zoneCycleSoak.minutesPerCycle} min cycles with ${zoneCycleSoak.soakMinutesBetweenCycles} min soak between cycles.`,
      });
    } else {
      advisories.push({
        code: 'SOIL_RUNOFF_CYCLE_SOAK',
        severity: 'warning',
        title: 'Application Rate Too Fast for Cycle-Soak',
        message: `${runoffBedNames.join(', ')} (${SOIL_SPECS[worstBed.soilType].label} absorbs ${worstBed.soilIntakeRateInPerHr.toFixed(2)} in/hr vs ${worstBed.applicationRateInPerHr.toFixed(2)} in/hr applied) ponds too quickly for a practical ≥3 min timer cycle. Switch to 0.5 GPH emitters or widen emitter spacing.`,
      });
    }
  }

  const trunkLengthFt = Math.max(15, beds.length * 10 + 10);
  const bomSpecs: { partId: PartId; quantity: number }[] = [
    { partId: 'hose-timer-single-zone', quantity: 1 },
    { partId: 'inline-filter-200mesh', quantity: 1 },
    { partId: 'pressure-regulator-25psi', quantity: 1 },
    { partId: 'fht-to-poly-adapter', quantity: 1 },
    { partId: 'poly-manifold-half-in', quantity: trunkLengthFt },
    { partId: 'mainline-tee-half-in', quantity: Math.max(1, beds.length) },
    { partId: 'shutoff-valve-half-in', quantity: beds.length },
  ];

  const bom: ZoneBomItem[] = bomSpecs.map(({ partId, quantity }) => {
    const part = PARTS_CATALOG[partId];
    const unitPriceUsd = resolvePartUnitPriceUsd(partId, customPrices);
    return {
      partId,
      name: part.name,
      shortName: part.shortName,
      quantity,
      unit: part.unit,
      unitPriceUsd,
      lineTotalUsd: Number((quantity * unitPriceUsd).toFixed(2)),
    };
  });

  const estimatedCostUsd = Number(
    bom.reduce((sum, item) => sum + item.lineTotalUsd, 0).toFixed(2)
  );

  return {
    input,
    beds,
    totalAreaSqFt,
    totalEmitters,
    totalZoneFlowGph,
    totalZoneFlowGpm,
    spigotCapacityGph,
    safeSpigotBudgetGph,
    mainlineCapacityGph,
    limitingCapacityGph,
    limitingFactor,
    utilizationPct,
    zoneStatus,
    recommendedZoneCount,
    avgApplicationRateInPerHr,
    zoneMinutesPerSession,
    weeklyTotalGallons,
    hydrozoneMismatch,
    hasRunoffRisk,
    runoffBedNames,
    zoneCycleSoak,
    scheduleDays,
    advisories,
    bom,
    estimatedCostUsd,
  };
}

export function formatZoneScheduleText(result: ZoneRuntimeResult, unit: UnitSystem): string {
  const activeDays = result.scheduleDays
    .filter((d) => d.active)
    .map((d) => d.shortDay)
    .join(', ');

  const timerLine =
    result.zoneCycleSoak.mitigation === 'cycle-soak'
      ? `Timer Setting: ${result.zoneMinutesPerSession} min/session on ${activeDays} (Cycle-Soak: ${result.zoneCycleSoak.cycleCount} × ${result.zoneCycleSoak.minutesPerCycle} min, ${result.zoneCycleSoak.soakMinutesBetweenCycles} min soak between cycles)`
      : result.zoneCycleSoak.mitigation === 'reduce-rate'
        ? `Timer Setting: ${result.zoneMinutesPerSession} min/session on ${activeDays} (Runoff Warning: switch to 0.5 GPH emitters or wider spacing)`
        : `Timer Setting: ${result.zoneMinutesPerSession} min/session on ${activeDays}`;

  const lines = [
    `RaisedBedGrid — Zone GPH & Drip Timer Schedule`,
    `Zone Summary: ${result.beds.length} Beds | ${result.totalEmitters} Emitters | ${formatFlow(result.totalZoneFlowGph, unit)}`,
    timerLine,
    `Weekly Target: ${formatDepthInches(result.input.weeklyTargetInches, unit)} (${formatVolumeGallons(result.weeklyTotalGallons, unit)}/week) | Avg Rate: ${formatPrecipRate(result.avgApplicationRateInPerHr, unit)}`,
    ``,
    `BEDS IN ZONE:`,
    ...result.beds.map((b) => {
      const soakTag =
        b.cycleSoak.mitigation === 'cycle-soak'
          ? ` [Cycle-Soak: ${formatPrecipRate(b.applicationRateInPerHr, unit)} > ${formatPrecipRate(b.soilIntakeRateInPerHr, unit)} intake]`
          : b.cycleSoak.mitigation === 'reduce-rate'
            ? ` [Reduce Flow/Spacing: ${formatPrecipRate(b.applicationRateInPerHr, unit)} > ${formatPrecipRate(b.soilIntakeRateInPerHr, unit)} intake]`
            : '';
      return `- ${b.name} (${formatDimensionFeetInches(b.widthFt, unit)} × ${formatDimensionFeetInches(b.lengthFt, unit)}): ${formatFlow(b.flowGph, unit)} | ${b.minutesPerSession} min/session${soakTag}`;
    }),
    ``,
    `Mainline Trunk: ${formatTubingLength(Math.max(15, result.beds.length * 10 + 10), unit)} (${result.input.mainlineSizeIn}" Poly)`,
    `Generated free at ${SITE_URL}/zone-gph-runtime/`,
  ];

  return lines.join('\n');
}
