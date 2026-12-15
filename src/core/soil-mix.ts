import { SITE_URL } from '../data/site';
import type { UnitSystem } from '../lib/unit-store';
import {
  formatBagSize,
  formatBulkSoilVolume,
  formatDimensionFeetInches,
  formatInches,
  formatVolumeSoil,
  formatWeightLbs,
} from './units';

export type SoilRecipeId = 'mels-mix' | 'topsoil-compost' | 'container-light';
export type BedCornerStyle = 'square' | 'rounded';

export interface SoilMixInput {
  lengthFt: number;
  widthFt: number;
  heightIn: number;
  bedCount: number;
  wallThicknessIn: number;
  topHeadspaceIn: number;
  bottomFillerIn: number;
  recipe: SoilRecipeId;
  bagSizeCuFt: 1.0 | 1.5 | 2.0;
  includeSettlingBuffer: boolean;
  cornerStyle?: BedCornerStyle;
}

export interface SoilIngredientBreakdown {
  name: string;
  ratioPct: number;
  volumeCuFt: number;
  cubicYards: number;
  bagCount: number;
  colorHex: string;
  costUsd: number;
}

export interface SoilMixResult {
  input: SoilMixInput;
  interiorLengthIn: number;
  interiorWidthIn: number;
  usableSoilDepthIn: number;
  cornerCutoutCuFt: number;
  fillerVolumeCuFt: number;
  rawVolumePerBedCuFt: number;
  totalNetVolumeCuFt: number;
  totalWithSettlingCuFt: number;
  totalCubicYards: number;
  retailBagCount: number;
  bulkDeliveryRecommended: boolean;
  estimatedWetWeightLbs: number;
  ingredients: SoilIngredientBreakdown[];
  estimatedCostUsd: number;
}

interface RecipeDef {
  label: string;
  wetLbsPerCuFt: number;
  parts: { name: string; ratio: number; colorHex: string; pricePerCuFt: number }[];
}

export const SOIL_RECIPES: Record<SoilRecipeId, RecipeDef> = {
  'mels-mix': {
    label: "Mel's Mix (1/3 Compost, 1/3 Peat/Coir, 1/3 Vermiculite)",
    wetLbsPerCuFt: 35,
    parts: [
      { name: 'Blended Organic Compost', ratio: 1 / 3, colorHex: '#5A4A3A', pricePerCuFt: 5.0 },
      { name: 'Peat Moss / Coco Coir', ratio: 1 / 3, colorHex: '#7D6650', pricePerCuFt: 7.3 },
      { name: 'Coarse Vermiculite', ratio: 1 / 3, colorHex: '#A8967A', pricePerCuFt: 12.0 },
    ],
  },
  'topsoil-compost': {
    label: '60/40 Screened Topsoil & Compost',
    wetLbsPerCuFt: 72,
    parts: [
      { name: 'Screened Garden Topsoil', ratio: 0.6, colorHex: '#6F5843', pricePerCuFt: 3.4 },
      { name: 'Aged Leaf / Manure Compost', ratio: 0.4, colorHex: '#47392C', pricePerCuFt: 5.0 },
    ],
  },
  'container-light': {
    label: '50/30/20 Lightweight Potting Blend',
    wetLbsPerCuFt: 38,
    parts: [
      { name: 'Aged Pine Bark Fines / Loam', ratio: 0.5, colorHex: '#6A533E', pricePerCuFt: 4.5 },
      { name: 'Blended Compost', ratio: 0.3, colorHex: '#493B2D', pricePerCuFt: 5.0 },
      { name: 'Perlite / Pumice Aeration', ratio: 0.2, colorHex: '#B8B0A0', pricePerCuFt: 9.2 },
    ],
  },
};

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function calculateSoilMix(rawInput: SoilMixInput): SoilMixResult {
  const heightIn = clamp(rawInput.heightIn, 6, 36);
  const topHeadspaceIn = clamp(rawInput.topHeadspaceIn, 0, 4);
  const maxBottomFillerIn = Math.max(
    0,
    Math.min(16, Number((heightIn - topHeadspaceIn - 2).toFixed(1)))
  );

  const input: SoilMixInput = {
    lengthFt: clamp(rawInput.lengthFt, 2, 24),
    widthFt: clamp(rawInput.widthFt, 1.5, 8),
    heightIn,
    bedCount: Math.round(clamp(rawInput.bedCount, 1, 12)),
    wallThicknessIn: clamp(rawInput.wallThicknessIn, 0.1, 3.5),
    topHeadspaceIn,
    bottomFillerIn: clamp(rawInput.bottomFillerIn, 0, maxBottomFillerIn),
    recipe: rawInput.recipe in SOIL_RECIPES ? rawInput.recipe : 'mels-mix',
    bagSizeCuFt: ([1.0, 1.5, 2.0].includes(rawInput.bagSizeCuFt) ? rawInput.bagSizeCuFt : 1.5) as
      | 1.0
      | 1.5
      | 2.0,
    includeSettlingBuffer: Boolean(rawInput.includeSettlingBuffer),
    cornerStyle: rawInput.cornerStyle === 'rounded' ? 'rounded' : 'square',
  };

  const interiorLengthIn = Math.max(
    6,
    Number((input.lengthFt * 12 - 2 * input.wallThicknessIn).toFixed(2))
  );
  const interiorWidthIn = Math.max(
    6,
    Number((input.widthFt * 12 - 2 * input.wallThicknessIn).toFixed(2))
  );

  const usableSoilDepthIn = Math.max(
    2,
    Number((input.heightIn - input.topHeadspaceIn - input.bottomFillerIn).toFixed(2))
  );

  const cornerRadiusIn =
    input.cornerStyle === 'rounded'
      ? Math.min(12, interiorLengthIn / 2, interiorWidthIn / 2)
      : 0;
  const cornerCutoutSqIn =
    cornerRadiusIn > 0 ? (4 - Math.PI) * cornerRadiusIn * cornerRadiusIn : 0;
  const areaSqIn = Math.max(36, interiorLengthIn * interiorWidthIn - cornerCutoutSqIn);
  const cornerCutoutCuFt = Number(
    (((cornerCutoutSqIn * usableSoilDepthIn) / 1728) * input.bedCount).toFixed(2)
  );
  const fillerVolumeCuFt = Number(
    (((areaSqIn * input.bottomFillerIn) / 1728) * input.bedCount).toFixed(2)
  );
  const rawVolumePerBedCuFt = Number(((areaSqIn * usableSoilDepthIn) / 1728).toFixed(2));
  const totalNetVolumeCuFt = Number((rawVolumePerBedCuFt * input.bedCount).toFixed(2));
  const multiplier = input.includeSettlingBuffer ? 1.1 : 1.0;
  const totalWithSettlingCuFt = Number((totalNetVolumeCuFt * multiplier).toFixed(2));
  const totalCubicYards = Number((totalWithSettlingCuFt / 27).toFixed(2));
  const retailBagCount = Math.ceil(totalWithSettlingCuFt / input.bagSizeCuFt);
  const bulkDeliveryRecommended = totalCubicYards >= 1.5;

  const recipeDef = SOIL_RECIPES[input.recipe];
  const estimatedWetWeightLbs = Math.round(totalWithSettlingCuFt * recipeDef.wetLbsPerCuFt);

  const ingredients: SoilIngredientBreakdown[] = recipeDef.parts.map((part) => {
    const vol = Number((totalWithSettlingCuFt * part.ratio).toFixed(2));
    return {
      name: part.name,
      ratioPct: Number((part.ratio * 100).toFixed(1)),
      volumeCuFt: vol,
      cubicYards: Number((vol / 27).toFixed(2)),
      bagCount: Math.ceil(vol / input.bagSizeCuFt),
      colorHex: part.colorHex,
      costUsd: Number((vol * part.pricePerCuFt).toFixed(2)),
    };
  });

  const estimatedCostUsd = Number(
    ingredients.reduce((s, ing) => s + ing.costUsd, 0).toFixed(2)
  );

  return {
    input,
    interiorLengthIn,
    interiorWidthIn,
    usableSoilDepthIn,
    cornerCutoutCuFt,
    fillerVolumeCuFt,
    rawVolumePerBedCuFt,
    totalNetVolumeCuFt,
    totalWithSettlingCuFt,
    totalCubicYards,
    retailBagCount,
    bulkDeliveryRecommended,
    estimatedWetWeightLbs,
    ingredients,
    estimatedCostUsd,
  };
}

export function formatSoilMixText(result: SoilMixResult, unit: UnitSystem): string {
  const { input } = result;
  const styleTag = input.cornerStyle === 'rounded' ? ' (Metal Oval)' : '';
  return [
    `RaisedBedGrid — Raised Bed Soil Mix & Bag Calculator`,
    `Bed: ${input.bedCount}× (${formatDimensionFeetInches(input.widthFt, unit)} × ${formatDimensionFeetInches(input.lengthFt, unit)} × ${formatInches(input.heightIn, unit)})${styleTag}`,
    `Recipe: ${SOIL_RECIPES[input.recipe].label}`,
    `Total Soil Needed: ${formatVolumeSoil(result.totalWithSettlingCuFt, unit)} (${formatBulkSoilVolume(result.totalWithSettlingCuFt, unit)}) • ${result.retailBagCount} bags @ ${formatBagSize(input.bagSizeCuFt, unit)}`,
    `Est. Saturated Weight: ${formatWeightLbs(result.estimatedWetWeightLbs, unit)}`,
    ``,
    `INGREDIENT BREAKDOWN:`,
    ...result.ingredients.map(
      (i) => `- ${i.name} (${i.ratioPct}%): ${formatVolumeSoil(i.volumeCuFt, unit)} (~${i.bagCount} bags)`
    ),
    ``,
    `Est. Material Total: ~$${result.estimatedCostUsd.toFixed(2)}`,
    `Generated free at ${SITE_URL}/soil-mix/`,
  ].join('\n');
}
