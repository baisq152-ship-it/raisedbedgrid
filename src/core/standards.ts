export type SoilType = 'sand' | 'loam' | 'clay';

export interface SoilSpec {
  id: SoilType;
  label: string;
  wettingDiameterIn: number;
  wettingRadiusIn: number;
  maxRecommendedSpacingIn: number;
  intakeRateInPerHr: number;
  notes: string;
}

/**
 * Agronomic lateral wetting spread standards adapted from Colorado State University (CSU)
 * Extension Drip Irrigation guides and USDA soil texture intake references.
 */
export const SOIL_SPECS: Record<SoilType, SoilSpec> = {
  sand: {
    id: 'sand',
    label: 'Sand',
    wettingDiameterIn: 12,
    wettingRadiusIn: 6,
    maxRecommendedSpacingIn: 9,
    intakeRateInPerHr: 2.0,
    notes: 'Water drains vertically fast; requires 6"–9" emitter spacing to prevent dry spots.',
  },
  loam: {
    id: 'loam',
    label: 'Loam',
    wettingDiameterIn: 18,
    wettingRadiusIn: 9,
    maxRecommendedSpacingIn: 12,
    intakeRateInPerHr: 0.8,
    notes: 'Balanced lateral & vertical capillary spread; 12" emitter grid achieves near-100% overlap.',
  },
  clay: {
    id: 'clay',
    label: 'Clay',
    wettingDiameterIn: 24,
    wettingRadiusIn: 12,
    maxRecommendedSpacingIn: 18,
    intakeRateInPerHr: 0.35,
    notes: 'Wide horizontal spread; prefer 0.5 GPH emitters to avoid surface pooling or runoff.',
  },
};

export const QUARTER_INCH_LIMITS = {
  maxLengthFt: 30,
  maxFlowGph: 30,
  operatingPressurePsi: 25,
} as const;

export const NOMINAL_LUMBER_ACTUAL_IN = {
  '2x4': { thicknessIn: 1.5, widthIn: 3.5 },
  '2x6': { thicknessIn: 1.5, widthIn: 5.5 },
  '2x8': { thicknessIn: 1.5, widthIn: 7.25 },
  '2x10': { thicknessIn: 1.5, widthIn: 9.25 },
  '2x12': { thicknessIn: 1.5, widthIn: 11.25 },
  '4x4': { thicknessIn: 3.5, widthIn: 3.5 },
} as const;

export const DEFAULT_WALL_THICKNESS_IN = 1.5;

/** 1 inch of water over 1 sq ft = 0.623377 US gallons */
export const GALLONS_PER_SQFT_INCH = 0.623377;

/** Transient surface micro-storage depth (inches) in raised-bed soil before runoff/pooling begins */
export const SOIL_SURFACE_STORAGE_IN: Record<SoilType, number> = {
  sand: 0.15,
  loam: 0.12,
  clay: 0.08,
};

export const MIN_PRACTICAL_CYCLE_MINUTES = 3;
export const MAX_PRACTICAL_CYCLES = 4;

export const SOIL_SOAK_MINUTES: Record<SoilType, number> = {
  sand: 15,
  loam: 20,
  clay: 30,
};

export type RunoffMitigation = 'none' | 'cycle-soak' | 'reduce-rate';

export interface CycleSoakRecommendation {
  applicationRateInPerHr: number;
  soilIntakeRateInPerHr: number;
  intakeRatio: number;
  timeToRunoffMinutes: number | null;
  exceedsSoilIntake: boolean;
  mitigation: RunoffMitigation;
  cycleCount: number;
  minutesPerCycle: number;
  soakMinutesBetweenCycles: number;
}

/**
 * 基于“地表蓄水深度 ÷ (施水速率 − 入渗率)”估算开始积水/径流前的连续灌溉上限，
 * 仅当单次浇水时长超过该上限时触发处置建议；若分段后单段不足 3 分钟或超过 4 段，
 * 则建议改用 0.5 GPH 滴头或加大间距而非给出不可执行的极短分段。
 */
export function evaluateSoilRunoff(
  applicationRateInPerHr: number,
  soilType: SoilType,
  sessionMinutes: number
): CycleSoakRecommendation {
  const soilIntakeRateInPerHr = SOIL_SPECS[soilType].intakeRateInPerHr;
  const intakeRatio = Number((applicationRateInPerHr / soilIntakeRateInPerHr).toFixed(2));
  const safeSessionMinutes = Math.max(1, Math.round(sessionMinutes));

  if (applicationRateInPerHr <= soilIntakeRateInPerHr) {
    return {
      applicationRateInPerHr,
      soilIntakeRateInPerHr,
      intakeRatio,
      timeToRunoffMinutes: null,
      exceedsSoilIntake: false,
      mitigation: 'none',
      cycleCount: 1,
      minutesPerCycle: safeSessionMinutes,
      soakMinutesBetweenCycles: 0,
    };
  }

  const rawTimeToRunoff =
    (SOIL_SURFACE_STORAGE_IN[soilType] / (applicationRateInPerHr - soilIntakeRateInPerHr)) * 60;
  const timeToRunoffMinutes = Number(rawTimeToRunoff.toFixed(1));

  if (safeSessionMinutes <= rawTimeToRunoff) {
    return {
      applicationRateInPerHr,
      soilIntakeRateInPerHr,
      intakeRatio,
      timeToRunoffMinutes,
      exceedsSoilIntake: false,
      mitigation: 'none',
      cycleCount: 1,
      minutesPerCycle: safeSessionMinutes,
      soakMinutesBetweenCycles: 0,
    };
  }

  const requiredCycles = Math.ceil(safeSessionMinutes / rawTimeToRunoff);
  const canCycleSoak =
    rawTimeToRunoff >= MIN_PRACTICAL_CYCLE_MINUTES &&
    requiredCycles <= MAX_PRACTICAL_CYCLES &&
    safeSessionMinutes / requiredCycles >= MIN_PRACTICAL_CYCLE_MINUTES;

  if (canCycleSoak) {
    return {
      applicationRateInPerHr,
      soilIntakeRateInPerHr,
      intakeRatio,
      timeToRunoffMinutes,
      exceedsSoilIntake: true,
      mitigation: 'cycle-soak',
      cycleCount: requiredCycles,
      minutesPerCycle: Math.round(safeSessionMinutes / requiredCycles),
      soakMinutesBetweenCycles: SOIL_SOAK_MINUTES[soilType],
    };
  }

  return {
    applicationRateInPerHr,
    soilIntakeRateInPerHr,
    intakeRatio,
    timeToRunoffMinutes,
    exceedsSoilIntake: true,
    mitigation: 'reduce-rate',
    cycleCount: 1,
    minutesPerCycle: safeSessionMinutes,
    soakMinutesBetweenCycles: 0,
  };
}
