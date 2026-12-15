import { SITE_URL } from '../data/site';
import type { UnitSystem } from '../lib/unit-store';
import { NOMINAL_LUMBER_ACTUAL_IN } from './standards';
import { formatDimensionFeetInches, formatInches, formatTubingLength } from './units';

export type BoardProfile = '2x6' | '2x8' | '2x10' | '2x12';
export type JoineryType = 'butt-joint' | 'corner-post';
export type WoodSpecies = 'cedar' | 'douglas-fir' | 'redwood';

export interface LumberCutInput {
  lengthFt: number;
  widthFt: number;
  boardProfile: BoardProfile;
  tiers: 1 | 2 | 3;
  joinery: JoineryType;
  stockLengthFt: 8 | 10 | 12;
  kerfIn: number;
  woodSpecies: WoodSpecies;
}

export interface CutPiece {
  label: string;
  lengthIn: number;
  role: 'long-side' | 'short-end';
}

export interface PackedBoard {
  boardNumber: number;
  stockLengthIn: number;
  cuts: CutPiece[];
  usedIn: number;
  kerfLossIn: number;
  offcutIn: number;
}

export interface LumberHardwareItem {
  name: string;
  spec: string;
  quantity: number;
  unit: string;
  unitPriceUsd: number;
  lineTotalUsd: number;
}

export interface LumberCutResult {
  input: LumberCutInput;
  actualBoardThicknessIn: number;
  actualBoardWidthIn: number;
  finishedHeightIn: number;
  interiorLengthIn: number;
  interiorWidthIn: number;
  longCutIn: number;
  shortCutIn: number;
  requiresSplice: boolean;
  allCuts: CutPiece[];
  stockBoards: PackedBoard[];
  totalStockInches: number;
  totalUsedInches: number;
  totalWasteInches: number;
  materialEfficiencyPct: number;
  cornerPostsCount: number;
  deckScrewsCount: number;
  hardware: LumberHardwareItem[];
  estimatedCostUsd: number;
}

const SPECIES_MULTIPLIER: Record<WoodSpecies, number> = {
  cedar: 1.0,
  'douglas-fir': 0.58,
  redwood: 1.25,
};

const BASE_8FT_CEDAR_PRICES: Record<BoardProfile, number> = {
  '2x6': 16.5,
  '2x8': 22.0,
  '2x10': 28.5,
  '2x12': 36.0,
};

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function splitForStock(totalLenIn: number, stockIn: number): number[] {
  if (totalLenIn <= stockIn) return [Number(totalLenIn.toFixed(2))];
  const parts = Math.ceil(totalLenIn / stockIn);
  const each = Number((totalLenIn / parts).toFixed(2));
  return Array.from({ length: parts }, () => each);
}

export function calculateLumberCut(
  rawInput: LumberCutInput,
  unit: UnitSystem = 'us'
): LumberCutResult {
  const boardProfile: BoardProfile = (['2x6', '2x8', '2x10', '2x12'] as const).includes(
    rawInput.boardProfile
  )
    ? rawInput.boardProfile
    : '2x6';

  const input: LumberCutInput = {
    lengthFt: clamp(rawInput.lengthFt, 2, 16),
    widthFt: clamp(rawInput.widthFt, 2, 6),
    boardProfile,
    tiers: ([1, 2, 3].includes(rawInput.tiers) ? rawInput.tiers : 2) as 1 | 2 | 3,
    joinery: rawInput.joinery === 'corner-post' ? 'corner-post' : 'butt-joint',
    stockLengthFt: ([8, 10, 12].includes(rawInput.stockLengthFt)
      ? rawInput.stockLengthFt
      : 8) as 8 | 10 | 12,
    kerfIn: clamp(rawInput.kerfIn, 0, 0.25),
    woodSpecies:
      rawInput.woodSpecies === 'douglas-fir' || rawInput.woodSpecies === 'redwood'
        ? rawInput.woodSpecies
        : 'cedar',
  };

  const dims = NOMINAL_LUMBER_ACTUAL_IN[input.boardProfile];
  const actualBoardThicknessIn = dims.thicknessIn;
  const actualBoardWidthIn = dims.widthIn;
  const finishedHeightIn = Number((actualBoardWidthIn * input.tiers).toFixed(2));

  const extLenIn = input.lengthFt * 12;
  const extWidIn = input.widthFt * 12;
  const postActualIn = NOMINAL_LUMBER_ACTUAL_IN['4x4'].widthIn; // 3.5"

  const interiorLengthIn = Number((extLenIn - 2 * actualBoardThicknessIn).toFixed(2));
  const interiorWidthIn = Number((extWidIn - 2 * actualBoardThicknessIn).toFixed(2));

  const longCutIn =
    input.joinery === 'corner-post'
      ? Number((extLenIn - 2 * postActualIn).toFixed(2))
      : Number(extLenIn.toFixed(2));
  const shortCutIn =
    input.joinery === 'corner-post'
      ? Number((extWidIn - 2 * postActualIn).toFixed(2))
      : Number((extWidIn - 2 * actualBoardThicknessIn).toFixed(2));

  const stockIn = input.stockLengthFt * 12;
  const requiresSplice = longCutIn > stockIn || shortCutIn > stockIn;

  const longPieces = splitForStock(longCutIn, stockIn);
  const shortPieces = splitForStock(shortCutIn, stockIn);

  const allCuts: CutPiece[] = [];
  for (let t = 0; t < input.tiers; t += 1) {
    for (let s = 0; s < 2; s += 1) {
      longPieces.forEach((len, idx) => {
        allCuts.push({
          label: longPieces.length > 1 ? `Side T${t + 1}-${idx + 1}` : `Long Side`,
          lengthIn: len,
          role: 'long-side',
        });
      });
    }
    for (let e = 0; e < 2; e += 1) {
      shortPieces.forEach((len, idx) => {
        allCuts.push({
          label: shortPieces.length > 1 ? `End T${t + 1}-${idx + 1}` : `Short End`,
          lengthIn: len,
          role: 'short-end',
        });
      });
    }
  }

  // First-Fit Decreasing (FFD) 1D bin packing with saw kerf
  const sortedCuts = [...allCuts].sort((a, b) => b.lengthIn - a.lengthIn);
  const bins: { cuts: CutPiece[]; usedIn: number; kerfLossIn: number }[] = [];

  for (const cut of sortedCuts) {
    let placed = false;
    for (const bin of bins) {
      const kerfNeeded = bin.cuts.length > 0 ? input.kerfIn : 0;
      if (bin.usedIn + bin.kerfLossIn + kerfNeeded + cut.lengthIn <= stockIn + 0.001) {
        bin.cuts.push(cut);
        bin.usedIn = Number((bin.usedIn + cut.lengthIn).toFixed(2));
        bin.kerfLossIn = Number((bin.kerfLossIn + kerfNeeded).toFixed(3));
        placed = true;
        break;
      }
    }
    if (!placed) {
      bins.push({
        cuts: [cut],
        usedIn: cut.lengthIn,
        kerfLossIn: 0,
      });
    }
  }

  const stockBoards: PackedBoard[] = bins.map((bin, idx) => ({
    boardNumber: idx + 1,
    stockLengthIn: stockIn,
    cuts: bin.cuts,
    usedIn: bin.usedIn,
    kerfLossIn: bin.kerfLossIn,
    offcutIn: Math.max(0, Number((stockIn - bin.usedIn - bin.kerfLossIn).toFixed(2))),
  }));

  const totalStockInches = stockBoards.length * stockIn;
  const totalUsedInches = Number(allCuts.reduce((s, c) => s + c.lengthIn, 0).toFixed(2));
  const totalWasteInches = Number((totalStockInches - totalUsedInches).toFixed(2));
  const materialEfficiencyPct = Number(((totalUsedInches / Math.max(1, totalStockInches)) * 100).toFixed(1));

  const midBraces = input.lengthFt >= 8 ? 2 : 0;
  const cornerPostsCount = 4 + midBraces;
  const deckScrewsCount = input.tiers * (4 * 6 + midBraces * 3 + (requiresSplice ? 8 : 0));

  const boardUnitPrice = Number(
    (BASE_8FT_CEDAR_PRICES[input.boardProfile] * (input.stockLengthFt / 8) * SPECIES_MULTIPLIER[input.woodSpecies]).toFixed(2)
  );
  const postUnitPrice = Number((14.0 * SPECIES_MULTIPLIER[input.woodSpecies]).toFixed(2));
  const postLengthsNeeded = Math.max(1, Math.ceil((cornerPostsCount * finishedHeightIn) / 96));

  const fmtCut = (inches: number) =>
    unit === 'metric' ? `${Math.round(inches * 25.4)} mm` : `${inches.toFixed(1)}"`;
  const stockLenLabel =
    unit === 'metric'
      ? formatTubingLength(input.stockLengthFt, 'metric')
      : `${input.stockLengthFt}'`;
  const postStockLenLabel = unit === 'metric' ? formatTubingLength(8, 'metric') : '8 ft';
  const speciesLabel =
    input.woodSpecies === 'douglas-fir'
      ? 'Douglas Fir'
      : input.woodSpecies === 'redwood'
        ? 'Redwood'
        : 'Western Red Cedar';
  const actualDimsLabel =
    unit === 'metric'
      ? `${Math.round(actualBoardThicknessIn * 25.4)} × ${Math.round(actualBoardWidthIn * 25.4)} mm`
      : `${actualBoardThicknessIn}" × ${actualBoardWidthIn}"`;
  const joineryCutRole =
    input.joinery === 'corner-post' ? 'flush corner/brace cuts' : 'interior corner/brace cuts';
  const screwTierLabel = input.tiers === 1 ? 'tier' : 'tiers';

  const hardware: LumberHardwareItem[] = [
    {
      name: `${input.boardProfile} × ${stockLenLabel} ${speciesLabel}`,
      spec: `Actual ${actualDimsLabel} • Cuts: ${fmtCut(longCutIn)} & ${fmtCut(shortCutIn)}`,
      quantity: stockBoards.length,
      unit: stockBoards.length === 1 ? 'board' : 'boards',
      unitPriceUsd: boardUnitPrice,
      lineTotalUsd: Number((stockBoards.length * boardUnitPrice).toFixed(2)),
    },
    {
      name: `4×4 × ${postStockLenLabel} Structural Posts`,
      spec: `${cornerPostsCount} ${joineryCutRole} @ ${fmtCut(finishedHeightIn)}`,
      quantity: postLengthsNeeded,
      unit: postLengthsNeeded === 1 ? 'stock post' : 'stock posts',
      unitPriceUsd: postUnitPrice,
      lineTotalUsd: Number((postLengthsNeeded * postUnitPrice).toFixed(2)),
    },
    {
      name: `${unit === 'metric' ? '76 mm' : '3"'} Exterior Structural Deck Screws`,
      spec: `Coated Torx T-25 (${input.tiers} ${screwTierLabel}${requiresSplice ? ', incl. splices' : ''})`,
      quantity: deckScrewsCount,
      unit: 'pcs',
      unitPriceUsd: 0.14,
      lineTotalUsd: Number((deckScrewsCount * 0.14).toFixed(2)),
    },
  ];

  const estimatedCostUsd = Number(
    hardware.reduce((s, h) => s + h.lineTotalUsd, 0).toFixed(2)
  );

  return {
    input,
    actualBoardThicknessIn,
    actualBoardWidthIn,
    finishedHeightIn,
    interiorLengthIn,
    interiorWidthIn,
    longCutIn,
    shortCutIn,
    requiresSplice,
    allCuts,
    stockBoards,
    totalStockInches,
    totalUsedInches,
    totalWasteInches,
    materialEfficiencyPct,
    cornerPostsCount,
    deckScrewsCount,
    hardware,
    estimatedCostUsd,
  };
}

export function formatCutListText(result: LumberCutResult, unit: UnitSystem): string {
  const { input } = result;
  const fmtCut = (inches: number) =>
    unit === 'metric' ? `${Math.round(inches * 25.4)} mm` : `${inches.toFixed(1)}"`;

  return [
    `RaisedBedGrid — Raised Bed Lumber Cut List`,
    `Bed: ${formatDimensionFeetInches(input.widthFt, unit)} × ${formatDimensionFeetInches(input.lengthFt, unit)} | Height: ${formatInches(result.finishedHeightIn, unit)} (${input.tiers}× ${input.boardProfile})`,
    `Joinery: ${input.joinery === 'corner-post' ? '4×4 Flush Corner Post' : 'Butt-Joint'} | Yield: ${result.materialEfficiencyPct}%`,
    ``,
    `CUTS PER TIER: 2× Long (${fmtCut(result.longCutIn)}) + 2× Short (${fmtCut(result.shortCutIn)})`,
    `STOCK NESTING (${result.stockBoards.length} boards @ ${input.stockLengthFt} ft):`,
    ...result.stockBoards.map(
      (b) =>
        `- Board #${b.boardNumber}: ${b.cuts.map((c) => fmtCut(c.lengthIn)).join(' + ')} (Offcut: ${fmtCut(b.offcutIn)})`
    ),
    ``,
    `Posts: ${result.cornerPostsCount} pcs @ ${fmtCut(result.finishedHeightIn)} | Screws: ${result.deckScrewsCount} pcs`,
    `Est. Lumber Cost: ~$${result.estimatedCostUsd.toFixed(2)}`,
    `Generated free at ${SITE_URL}/lumber-cut/`,
  ].join('\n');
}
