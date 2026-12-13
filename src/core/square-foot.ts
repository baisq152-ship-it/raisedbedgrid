import { SITE_URL } from '../data/site';
import type { UnitSystem } from '../lib/unit-store';
import { calculateDripGrid, type DripGridResult, type EmitterFlowGph } from './drip-grid';
import { SOIL_SPECS, type SoilType } from './standards';
import { formatDimensionFeetInches, formatFlow, formatInches } from './units';

export type CropId =
  | 'tomato'
  | 'pepper'
  | 'lettuce'
  | 'basil'
  | 'bush-bean'
  | 'spinach'
  | 'carrot'
  | 'radish';

export interface CropSpec {
  id: CropId;
  name: string;
  shortCode: string;
  perSquare: 1 | 4 | 9 | 16;
  heightClass: 'tall' | 'medium' | 'short';
  colorHex: string;
}

export const CROP_CATALOG: Record<CropId, CropSpec> = {
  tomato: {
    id: 'tomato',
    name: 'Tomato',
    shortCode: 'TOM',
    perSquare: 1,
    heightClass: 'tall',
    colorHex: '#C86D51',
  },
  pepper: {
    id: 'pepper',
    name: 'Bell Pepper',
    shortCode: 'PEP',
    perSquare: 1,
    heightClass: 'tall',
    colorHex: '#D1824B',
  },
  lettuce: {
    id: 'lettuce',
    name: 'Head Lettuce',
    shortCode: 'LET',
    perSquare: 4,
    heightClass: 'short',
    colorHex: '#4E7A65',
  },
  basil: {
    id: 'basil',
    name: 'Sweet Basil',
    shortCode: 'BAS',
    perSquare: 4,
    heightClass: 'medium',
    colorHex: '#2E5B48',
  },
  'bush-bean': {
    id: 'bush-bean',
    name: 'Bush Beans',
    shortCode: 'BEN',
    perSquare: 9,
    heightClass: 'medium',
    colorHex: '#557B54',
  },
  spinach: {
    id: 'spinach',
    name: 'Spinach',
    shortCode: 'SPN',
    perSquare: 9,
    heightClass: 'short',
    colorHex: '#35664F',
  },
  carrot: {
    id: 'carrot',
    name: 'Carrots',
    shortCode: 'CAR',
    perSquare: 16,
    heightClass: 'short',
    colorHex: '#D87C44',
  },
  radish: {
    id: 'radish',
    name: 'Radish',
    shortCode: 'RAD',
    perSquare: 16,
    heightClass: 'short',
    colorHex: '#B94E48',
  },
};

export type SquareFootPresetId = 'classic-kitchen' | 'salsa-bed' | 'salad-greens' | 'clear';

export interface SquareFootInput {
  lengthFt: number;
  widthFt: number;
  soilType: SoilType;
  dripSpacingIn: 6 | 12;
  emitterFlowGph: EmitterFlowGph;
  squares: (CropId | null)[];
}

export interface SquareCellResult {
  index: number;
  row: number;
  col: number;
  cropId: CropId | null;
  crop: CropSpec | null;
  plantCount: number;
  wettedPlants: number;
  dryPlants: number;
  plantOffsetsIn: { xIn: number; yIn: number; wetted: boolean }[];
}

export interface CropTally {
  crop: CropSpec;
  squareCount: number;
  totalPlants: number;
}

export interface SquareFootResult {
  input: SquareFootInput;
  cols: number;
  rows: number;
  totalSquares: number;
  assignedSquares: number;
  totalPlants: number;
  wettedPlantsCount: number;
  dryRiskPlantsCount: number;
  plantWettingPct: number;
  dripGrid: DripGridResult;
  dripLineCount: number;
  cells: SquareCellResult[];
  cropTallies: CropTally[];
  denseSeedbedWarning: boolean;
  tallCropShadingWarning: boolean;
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

export function buildSquareFootPreset(
  lengthFt: number,
  widthFt: number,
  preset: SquareFootPresetId
): (CropId | null)[] {
  const cols = clampInt(lengthFt, 2, 12);
  const rows = clampInt(widthFt, 2, 4);
  const total = cols * rows;
  if (preset === 'clear') {
    return Array.from({ length: total }, () => null);
  }

  const cells: (CropId | null)[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (preset === 'classic-kitchen') {
        if (r === 0) {
          cells.push(c % 2 === 0 ? 'tomato' : 'pepper');
        } else if (r === 1) {
          cells.push(c % 2 === 0 ? 'bush-bean' : 'basil');
        } else if (r === 2) {
          cells.push(c % 2 === 0 ? 'lettuce' : 'spinach');
        } else {
          cells.push(c % 2 === 0 ? 'carrot' : 'radish');
        }
      } else if (preset === 'salsa-bed') {
        if (r === 0) {
          cells.push('tomato');
        } else if (r === 1) {
          cells.push(c % 2 === 0 ? 'pepper' : 'basil');
        } else {
          cells.push(c % 2 === 0 ? 'radish' : 'lettuce');
        }
      } else {
        // salad-greens
        cells.push((r + c) % 3 === 0 ? 'lettuce' : (r + c) % 3 === 1 ? 'spinach' : 'radish');
      }
    }
  }
  return cells;
}

function subgridOffsets(perSquare: 1 | 4 | 9 | 16): { dx: number; dy: number }[] {
  const n = Math.sqrt(perSquare);
  const step = 12 / n;
  const offsets: { dx: number; dy: number }[] = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      offsets.push({
        dx: (c + 0.5) * step,
        dy: (r + 0.5) * step,
      });
    }
  }
  return offsets;
}

export function calculateSquareFootPlan(rawInput: SquareFootInput): SquareFootResult {
  const cols = clampInt(rawInput.lengthFt, 2, 12);
  const rows = clampInt(rawInput.widthFt, 2, 4);
  const totalSquares = cols * rows;
  const soilType: SoilType = rawInput.soilType in SOIL_SPECS ? rawInput.soilType : 'loam';
  const dripSpacingIn: 6 | 12 = rawInput.dripSpacingIn === 6 ? 6 : 12;
  const emitterFlowGph: EmitterFlowGph = rawInput.emitterFlowGph === 1.0 ? 1.0 : 0.5;

  const normalizedSquares: (CropId | null)[] = Array.from({ length: totalSquares }, (_, idx) => {
    const id = rawInput.squares[idx];
    return id && id in CROP_CATALOG ? id : null;
  });

  const input: SquareFootInput = {
    lengthFt: cols,
    widthFt: rows,
    soilType,
    dripSpacingIn,
    emitterFlowGph,
    squares: normalizedSquares,
  };

  const dripGrid = calculateDripGrid({
    lengthFt: cols,
    widthFt: rows,
    heightIn: 12,
    soilType,
    emitterSpacingIn: dripSpacingIn,
    emitterFlowGph,
  });

  const rSq = dripGrid.soilSpreadRadiusIn * dripGrid.soilSpreadRadiusIn;
  const scaleX = dripGrid.interiorLengthIn / (cols * 12);
  const scaleY = dripGrid.interiorWidthIn / (rows * 12);

  let assignedSquares = 0;
  let totalPlants = 0;
  let wettedPlantsCount = 0;
  let dryRiskPlantsCount = 0;
  let hasDenseSeedbed = false;
  let hasTallOnSouth = false;
  let hasShortBehind = false;

  const tallyMap = new Map<CropId, CropTally>();

  const cells: SquareCellResult[] = normalizedSquares.map((cropId, index) => {
    const row = Math.floor(index / cols);
    const col = index % cols;
    const crop = cropId ? CROP_CATALOG[cropId] : null;

    if (!crop) {
      return {
        index,
        row,
        col,
        cropId: null,
        crop: null,
        plantCount: 0,
        wettedPlants: 0,
        dryPlants: 0,
        plantOffsetsIn: [],
      };
    }

    assignedSquares += 1;
    if (crop.perSquare === 16) hasDenseSeedbed = true;
    if (crop.heightClass === 'tall' && row === rows - 1) hasTallOnSouth = true;
    if (crop.heightClass === 'short' && row < rows - 1) hasShortBehind = true;

    const existing = tallyMap.get(crop.id);
    if (existing) {
      existing.squareCount += 1;
      existing.totalPlants += crop.perSquare;
    } else {
      tallyMap.set(crop.id, { crop, squareCount: 1, totalPlants: crop.perSquare });
    }

    const offsets = subgridOffsets(crop.perSquare);
    let wetted = 0;
    let dry = 0;

    const plantOffsetsIn = offsets.map(({ dx, dy }) => {
      const pxIn = (col * 12 + dx) * scaleX;
      const pyIn = (row * 12 + dy) * scaleY;
      const isWetted = dripGrid.emitters.some((e) => {
        const ex = pxIn - e.xIn;
        const ey = pyIn - e.yIn;
        return ex * ex + ey * ey <= rSq;
      });
      if (isWetted) wetted += 1;
      else dry += 1;
      return { xIn: Number((col * 12 + dx).toFixed(2)), yIn: Number((row * 12 + dy).toFixed(2)), wetted: isWetted };
    });

    totalPlants += crop.perSquare;
    wettedPlantsCount += wetted;
    dryRiskPlantsCount += dry;

    return {
      index,
      row,
      col,
      cropId: crop.id,
      crop,
      plantCount: crop.perSquare,
      wettedPlants: wetted,
      dryPlants: dry,
      plantOffsetsIn,
    };
  });

  const plantWettingPct =
    totalPlants > 0 ? Number(((wettedPlantsCount / totalPlants) * 100).toFixed(1)) : 100;

  return {
    input,
    cols,
    rows,
    totalSquares,
    assignedSquares,
    totalPlants,
    wettedPlantsCount,
    dryRiskPlantsCount,
    plantWettingPct,
    dripGrid,
    dripLineCount: dripGrid.rowCount,
    cells,
    cropTallies: Array.from(tallyMap.values()),
    denseSeedbedWarning: hasDenseSeedbed && dryRiskPlantsCount > 0,
    tallCropShadingWarning: hasTallOnSouth && hasShortBehind,
  };
}

export function formatSquareFootPlanText(result: SquareFootResult, unit: UnitSystem): string {
  const { input } = result;
  return [
    `RaisedBedGrid — Square Foot & Drip Alignment Plan`,
    `Bed: ${formatDimensionFeetInches(input.widthFt, unit)} × ${formatDimensionFeetInches(input.lengthFt, unit)} (${result.totalSquares} Squares)`,
    `Drip Alignment: ${formatInches(input.dripSpacingIn, unit)} grid • ${result.dripLineCount} lateral rows • ${formatFlow(result.dripGrid.totalFlowGph, unit)}`,
    `Plant Coverage: ${result.wettedPlantsCount}/${result.totalPlants} plants wetted (${result.plantWettingPct}%)`,
    ``,
    `CROP & SEED COUNT:`,
    ...result.cropTallies.map(
      (t) => `- ${t.crop.name} (${t.crop.perSquare}/sq): ${t.squareCount} sq -> ${t.totalPlants} plants`
    ),
    ``,
    `Generated free at ${SITE_URL}/square-foot-grid/`,
  ].join('\n');
}
