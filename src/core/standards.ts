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
