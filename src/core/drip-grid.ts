import { PARTS_CATALOG, type PartId } from '../data/parts-catalog';
import { resolvePartUnitPriceUsd, type CustomPartPrices } from '../lib/price-store';
import { SITE_URL } from '../data/site';
import type { UnitSystem } from '../lib/unit-store';
import {
  DEFAULT_WALL_THICKNESS_IN,
  GALLONS_PER_SQFT_INCH,
  QUARTER_INCH_LIMITS,
  SOIL_SPECS,
  evaluateSoilRunoff,
  type CycleSoakRecommendation,
  type SoilType,
} from './standards';
import {
  formatDimensionFeetInches,
  formatFlow,
  formatInches,
  formatTubingLength,
} from './units';

export type BedShape = 'rectangle' | 'l-shape' | 'u-shape';
export type EmitterSpacingIn = 6 | 9 | 12 | 18;
export type EmitterFlowGph = 0.5 | 1.0;

export interface DripGridInput {
  bedShape?: BedShape;
  lengthFt: number;
  widthFt: number;
  armWidthFt?: number;
  heightIn: number;
  wallThicknessIn?: number;
  soilType: SoilType;
  emitterSpacingIn: EmitterSpacingIn;
  emitterFlowGph: EmitterFlowGph;
}

export interface LineSegmentIn {
  x1In: number;
  y1In: number;
  x2In: number;
  y2In: number;
}

export interface DripLateralLine {
  id: string;
  x1In: number;
  y1In: number;
  x2In: number;
  y2In: number;
  lengthFt: number;
  emitters: { xIn: number; yIn: number }[];
}

export interface EmitterPoint {
  rowIndex: number;
  colIndex: number;
  xIn: number;
  yIn: number;
}

export interface DrySpotPoint {
  xIn: number;
  yIn: number;
  radiusIn: number;
}

export type AdvisorySeverity = 'info' | 'warning' | 'danger';

export interface AgronomicAdvisory {
  code:
    | 'DRY_SPOTS_DETECTED'
    | 'MAX_RUN_LENGTH_EXCEEDED'
    | 'MAX_LATERAL_FLOW_EXCEEDED'
    | 'SOIL_RUNOFF_RISK';
  severity: AdvisorySeverity;
  title: string;
  message: string;
}

export interface BomLineItem {
  partId: PartId;
  name: string;
  shortName: string;
  spec: string;
  quantity: number;
  unit: 'ft' | 'pcs' | 'unit';
  unitPriceUsd: number;
  lineTotalUsd: number;
  affiliateUrl: string | null;
}

export interface DripGridResult {
  input: DripGridInput;
  bedShape: BedShape;
  armWidthFt: number;
  walkwayWidthFt: number | null;
  wallThicknessIn: number;
  externalLengthIn: number;
  externalWidthIn: number;
  interiorLengthIn: number;
  interiorWidthIn: number;
  interiorAreaSqFt: number;
  soilVolumeCuFt: number;
  soilSpreadDiameterIn: number;
  soilSpreadRadiusIn: number;
  outerPolygonIn: [number, number][];
  interiorPolygonIn: [number, number][];
  manifoldLineIn: LineSegmentIn;
  supplyEntryIn: { xIn: number; yIn: number };
  laterals: DripLateralLine[];
  rowCount: number;
  emittersPerRow: number;
  totalEmitters: number;
  rowYPositions: number[];
  emitterXPositions: number[];
  emitters: EmitterPoint[];
  wettingCoveragePct: number;
  dryAreaPct: number;
  overlapPct: number;
  drySpots: DrySpotPoint[];
  recommendedSpacingIn: EmitterSpacingIn;
  recommendedFlowGph: EmitterFlowGph;
  maxRecommendedSpacingIn: number;
  exceedsMaxRecommendedSpacing: boolean;
  lateralRunLengthFt: number;
  flowPerLateralGph: number;
  totalFlowGph: number;
  applicationRateInPerHr: number;
  soilIntakeRateInPerHr: number;
  exceedsSoilIntake: boolean;
  cycleSoak: CycleSoakRecommendation;
  exceedsMaxRunLength: boolean;
  exceedsMaxLateralFlow: boolean;
  runtimeMinutesForQuarterInch: number;
  runtimeMinutesForOneInchWeekly: number;
  manifoldFeet: number;
  dripTubingFeet: number;
  barbedTeesAndElbowsCount: number;
  bom: BomLineItem[];
  estimatedCostUsd: number;
  advisories: AgronomicAdvisory[];
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function buildCenteredPositions(spanIn: number, count: number, spacingIn: number): number[] {
  if (count <= 1) {
    return [Number((spanIn / 2).toFixed(2))];
  }
  const usedSpan = (count - 1) * spacingIn;
  const start = (spanIn - usedSpan) / 2;
  const positions: number[] = [];
  for (let i = 0; i < count; i += 1) {
    positions.push(Number((start + i * spacingIn).toFixed(2)));
  }
  return positions;
}

function getRecommendedEmitterConfig(soilType: SoilType): {
  spacingIn: EmitterSpacingIn;
  flowGph: EmitterFlowGph;
} {
  const spec = SOIL_SPECS[soilType];
  // 黏土入渗极慢，优先采用最大推荐间距（18"）配 0.5 GPH 以避免径流；沙土/壤土在限值内取全覆盖间距
  if (soilType === 'clay') {
    const clayCandidates: EmitterSpacingIn[] = [18, 12, 9, 6];
    const spacingIn = clayCandidates.find((sp) => sp <= spec.maxRecommendedSpacingIn) ?? 18;
    return { spacingIn, flowGph: 0.5 };
  }
  const fullOverlapTarget = Math.floor(spec.wettingDiameterIn / Math.SQRT2);
  const candidates: EmitterSpacingIn[] = [18, 12, 9, 6];
  const spacingIn =
    candidates.find((sp) => sp <= spec.maxRecommendedSpacingIn && sp <= fullOverlapTarget) ??
    (spec.maxRecommendedSpacingIn <= 9 ? 6 : 12);
  return { spacingIn, flowGph: 0.5 };
}

export function calculateDripGrid(
  rawInput: DripGridInput,
  customPrices?: CustomPartPrices
): DripGridResult {
  const bedShape: BedShape =
    rawInput.bedShape === 'l-shape' || rawInput.bedShape === 'u-shape'
      ? rawInput.bedShape
      : 'rectangle';

  const lengthFt =
    bedShape === 'u-shape'
      ? clamp(rawInput.lengthFt, 6, 24)
      : bedShape === 'l-shape'
        ? clamp(rawInput.lengthFt, 4, 24)
        : clamp(rawInput.lengthFt, 2, 32);

  const widthFt =
    bedShape === 'rectangle'
      ? clamp(rawInput.widthFt, 1.5, 10)
      : clamp(rawInput.widthFt, 4, 16);

  const armWidthFt =
    bedShape === 'l-shape'
      ? Number(
          clamp(
            rawInput.armWidthFt ?? 3,
            1.5,
            Math.max(1.5, Math.min(4.5, lengthFt - 2, widthFt - 2))
          ).toFixed(2)
        )
      : bedShape === 'u-shape'
        ? Number(
            clamp(
              rawInput.armWidthFt ?? 2.5,
              1.5,
              Math.max(1.5, Math.min(4, (lengthFt - 2) / 2, widthFt - 2))
            ).toFixed(2)
          )
        : widthFt;

  const walkwayWidthFt =
    bedShape === 'u-shape' ? Number((lengthFt - 2 * armWidthFt).toFixed(2)) : null;

  const wallThicknessIn = Number(
    clamp(rawInput.wallThicknessIn ?? DEFAULT_WALL_THICKNESS_IN, 0.1, 3.5).toFixed(2)
  );

  const input: DripGridInput = {
    bedShape,
    lengthFt,
    widthFt,
    armWidthFt,
    heightIn: clamp(rawInput.heightIn, 6, 36),
    wallThicknessIn,
    soilType: rawInput.soilType in SOIL_SPECS ? rawInput.soilType : 'loam',
    emitterSpacingIn: ([6, 9, 12, 18].includes(rawInput.emitterSpacingIn)
      ? rawInput.emitterSpacingIn
      : 12) as EmitterSpacingIn,
    emitterFlowGph: rawInput.emitterFlowGph === 1.0 ? 1.0 : 0.5,
  };

  const externalLengthIn = Number((input.lengthFt * 12).toFixed(2));
  const externalWidthIn = Number((input.widthFt * 12).toFixed(2));
  const armWidthIn = Number((armWidthFt * 12).toFixed(2));
  const interiorLengthIn = Math.max(6, Number((externalLengthIn - 2 * wallThicknessIn).toFixed(2)));
  const interiorWidthIn = Math.max(6, Number((externalWidthIn - 2 * wallThicknessIn).toFixed(2)));

  const soilSpec = SOIL_SPECS[input.soilType];
  const soilSpreadDiameterIn = soilSpec.wettingDiameterIn;
  const soilSpreadRadiusIn = soilSpec.wettingRadiusIn;
  const spacing = input.emitterSpacingIn;
  const minInset = Math.min(3.5, spacing * 0.25);

  let interiorAreaSqFt = 0;
  let outerPolygonIn: [number, number][] = [];
  let interiorPolygonIn: [number, number][] = [];
  let manifoldLineIn: LineSegmentIn = { x1In: 0, y1In: 0, x2In: 0, y2In: 0 };
  let supplyEntryIn = { xIn: 0, yIn: 0 };
  let laterals: DripLateralLine[] = [];
  let rowYPositions: number[] = [];
  let emitterXPositions: number[] = [];
  const emitters: EmitterPoint[] = [];
  let rowCount = 0;
  let emittersPerRow = 0;
  let totalEmitters = 0;
  let lateralRunLengthFt = 0;
  let flowPerLateralGph = 0;
  let isInsideOuterSoil: (xOuterIn: number, yOuterIn: number) => boolean;

  if (bedShape === 'rectangle') {
    const t = wallThicknessIn;
    interiorAreaSqFt = Number(((interiorLengthIn * interiorWidthIn) / 144).toFixed(2));
    outerPolygonIn = [
      [0, 0],
      [externalLengthIn, 0],
      [externalLengthIn, externalWidthIn],
      [0, externalWidthIn],
    ];
    interiorPolygonIn = [
      [t, t],
      [externalLengthIn - t, t],
      [externalLengthIn - t, externalWidthIn - t],
      [t, externalWidthIn - t],
    ];
    isInsideOuterSoil = (x, y) =>
      x >= t && x <= externalLengthIn - t && y >= t && y <= externalWidthIn - t;

    rowCount = Math.max(1, Math.floor((interiorWidthIn - 2 * minInset) / spacing) + 1);
    emittersPerRow = Math.max(1, Math.floor((interiorLengthIn - 2 * minInset) / spacing) + 1);
    totalEmitters = rowCount * emittersPerRow;

    rowYPositions = buildCenteredPositions(interiorWidthIn, rowCount, spacing);
    emitterXPositions = buildCenteredPositions(interiorLengthIn, emittersPerRow, spacing);

    for (let r = 0; r < rowCount; r += 1) {
      for (let c = 0; c < emittersPerRow; c += 1) {
        emitters.push({
          rowIndex: r,
          colIndex: c,
          xIn: emitterXPositions[c],
          yIn: rowYPositions[r],
        });
      }
    }

    const firstEmitterX = emitterXPositions[0] ?? interiorLengthIn * 0.1;
    const lastEmitterX = emitterXPositions[emitterXPositions.length - 1] ?? interiorLengthIn * 0.9;
    const manifoldXOuter = t + Math.max(2, firstEmitterX - 3);
    const firstRowYOuter = t + (rowYPositions[0] ?? interiorWidthIn / 2);
    const lastRowYOuter = t + (rowYPositions[rowYPositions.length - 1] ?? interiorWidthIn / 2);
    const midYOuter = externalWidthIn / 2;

    manifoldLineIn = {
      x1In: manifoldXOuter,
      y1In: Math.min(firstRowYOuter, midYOuter),
      x2In: manifoldXOuter,
      y2In: Math.max(lastRowYOuter, midYOuter),
    };
    supplyEntryIn = { xIn: 0, yIn: midYOuter };

    laterals = rowYPositions.map((rowYIn, rIdx) => {
      const yOuter = t + rowYIn;
      const xEndOuter = Math.min(externalLengthIn - t - 1.5, t + lastEmitterX + 3);
      return {
        id: `lat-${rIdx}`,
        x1In: manifoldXOuter,
        y1In: yOuter,
        x2In: xEndOuter,
        y2In: yOuter,
        lengthFt: Number((interiorLengthIn / 12).toFixed(2)),
        emitters: emitterXPositions.map((exIn) => ({ xIn: t + exIn, yIn: yOuter })),
      };
    });

    lateralRunLengthFt = Number((interiorLengthIn / 12).toFixed(2));
    flowPerLateralGph = Number((emittersPerRow * input.emitterFlowGph).toFixed(2));
  } else if (bedShape === 'l-shape') {
    const t = wallThicknessIn;
    const L = externalLengthIn;
    const W = externalWidthIn;
    const A = armWidthIn;

    outerPolygonIn = [
      [0, 0],
      [L, 0],
      [L, A],
      [A, A],
      [A, W],
      [0, W],
    ];
    interiorPolygonIn = [
      [t, t],
      [L - t, t],
      [L - t, A - t],
      [A - t, A - t],
      [A - t, W - t],
      [t, W - t],
    ];

    const areaSqIn = (L - 2 * t) * (A - 2 * t) + (A - 2 * t) * (W - A);
    interiorAreaSqFt = Number((areaSqIn / 144).toFixed(2));

    isInsideOuterSoil = (x, y) =>
      (x >= t && x <= L - t && y >= t && y <= A - t) ||
      (x >= t && x <= A - t && y >= A - t && y <= W - t);

    const colCount = Math.max(2, Math.floor((interiorLengthIn - 2 * minInset) / spacing) + 1);
    const colPositionsSoil = buildCenteredPositions(interiorLengthIn, colCount, spacing);
    emitterXPositions = colPositionsSoil;

    const topManifoldYOuter = t + 2.5;
    laterals = colPositionsSoil.map((colSoilX, cIdx) => {
      const xOuter = t + colSoilX;
      const inFullLeg = xOuter <= A - t - 1.5;
      const wingSpanIn = inFullLeg ? W - 2 * t : A - 2 * t;
      const emCount = Math.max(1, Math.floor((wingSpanIn - 2 * minInset) / spacing) + 1);
      const yOffsets = buildCenteredPositions(wingSpanIn, emCount, spacing);
      const wingEmitters = yOffsets.map((ySoil) => ({
        xIn: xOuter,
        yIn: Number((t + ySoil).toFixed(2)),
      }));
      const lastEmY = wingEmitters[wingEmitters.length - 1]?.yIn ?? t + wingSpanIn - 2;
      const yEndOuter = Math.min(t + wingSpanIn - 1.5, lastEmY + 2.5);

      wingEmitters.forEach((em, rIdx) => {
        emitters.push({
          rowIndex: cIdx,
          colIndex: rIdx,
          xIn: Number((em.xIn - t).toFixed(2)),
          yIn: Number((em.yIn - t).toFixed(2)),
        });
      });

      return {
        id: `lat-${cIdx}`,
        x1In: xOuter,
        y1In: topManifoldYOuter,
        x2In: xOuter,
        y2In: yEndOuter,
        lengthFt: Number((wingSpanIn / 12).toFixed(2)),
        emitters: wingEmitters,
      };
    });

    const firstColX = laterals[0]?.x1In ?? t + 4;
    const lastColX = laterals[laterals.length - 1]?.x1In ?? L - t - 4;
    manifoldLineIn = {
      x1In: Math.min(t + 2.5, firstColX),
      y1In: topManifoldYOuter,
      x2In: lastColX,
      y2In: topManifoldYOuter,
    };
    supplyEntryIn = { xIn: 0, yIn: topManifoldYOuter };

    rowCount = laterals.length;
    totalEmitters = emitters.length;
    emittersPerRow = Math.max(...laterals.map((l) => l.emitters.length));
    rowYPositions = laterals[0]?.emitters.map((e) => Number((e.yIn - t).toFixed(2))) ?? [];
    lateralRunLengthFt = Number(Math.max(...laterals.map((l) => l.lengthFt)).toFixed(2));
    flowPerLateralGph = Number((emittersPerRow * input.emitterFlowGph).toFixed(2));
  } else {
    // u-shape: Top crossbar + Left vertical leg + Right vertical leg
    const t = wallThicknessIn;
    const L = externalLengthIn;
    const W = externalWidthIn;
    const A = armWidthIn;

    outerPolygonIn = [
      [0, 0],
      [L, 0],
      [L, W],
      [L - A, W],
      [L - A, A],
      [A, A],
      [A, W],
      [0, W],
    ];
    interiorPolygonIn = [
      [t, t],
      [L - t, t],
      [L - t, W - t],
      [L - A + t, W - t],
      [L - A + t, A - t],
      [A - t, A - t],
      [A - t, W - t],
      [t, W - t],
    ];

    const areaSqIn = (L - 2 * t) * (A - 2 * t) + 2 * (A - 2 * t) * (W - A);
    interiorAreaSqFt = Number((areaSqIn / 144).toFixed(2));

    isInsideOuterSoil = (x, y) =>
      (x >= t && x <= L - t && y >= t && y <= A - t) ||
      (x >= t && x <= A - t && y >= A - t && y <= W - t) ||
      (x >= L - A + t && x <= L - t && y >= A - t && y <= W - t);

    const colCount = Math.max(3, Math.floor((interiorLengthIn - 2 * minInset) / spacing) + 1);
    const colPositionsSoil = buildCenteredPositions(interiorLengthIn, colCount, spacing);
    emitterXPositions = colPositionsSoil;

    const topManifoldYOuter = t + 2.5;
    laterals = colPositionsSoil.map((colSoilX, cIdx) => {
      const xOuter = t + colSoilX;
      const inLeftLeg = xOuter <= A - t - 1.25;
      const inRightLeg = xOuter >= L - A + t + 1.25;
      const wingSpanIn = inLeftLeg || inRightLeg ? W - 2 * t : A - 2 * t;
      const emCount = Math.max(1, Math.floor((wingSpanIn - 2 * minInset) / spacing) + 1);
      const yOffsets = buildCenteredPositions(wingSpanIn, emCount, spacing);
      const wingEmitters = yOffsets.map((ySoil) => ({
        xIn: xOuter,
        yIn: Number((t + ySoil).toFixed(2)),
      }));
      const lastEmY = wingEmitters[wingEmitters.length - 1]?.yIn ?? t + wingSpanIn - 2;
      const yEndOuter = Math.min(t + wingSpanIn - 1.5, lastEmY + 2.5);

      wingEmitters.forEach((em, rIdx) => {
        emitters.push({
          rowIndex: cIdx,
          colIndex: rIdx,
          xIn: Number((em.xIn - t).toFixed(2)),
          yIn: Number((em.yIn - t).toFixed(2)),
        });
      });

      return {
        id: `lat-${cIdx}`,
        x1In: xOuter,
        y1In: topManifoldYOuter,
        x2In: xOuter,
        y2In: yEndOuter,
        lengthFt: Number((wingSpanIn / 12).toFixed(2)),
        emitters: wingEmitters,
      };
    });

    const firstColX = laterals[0]?.x1In ?? t + 4;
    const lastColX = laterals[laterals.length - 1]?.x1In ?? L - t - 4;
    manifoldLineIn = {
      x1In: Math.min(t + 2.5, firstColX),
      y1In: topManifoldYOuter,
      x2In: lastColX,
      y2In: topManifoldYOuter,
    };
    supplyEntryIn = { xIn: 0, yIn: topManifoldYOuter };

    rowCount = laterals.length;
    totalEmitters = emitters.length;
    emittersPerRow = Math.max(...laterals.map((l) => l.emitters.length));
    rowYPositions = laterals[0]?.emitters.map((e) => Number((e.yIn - t).toFixed(2))) ?? [];
    lateralRunLengthFt = Number(Math.max(...laterals.map((l) => l.lengthFt)).toFixed(2));
    flowPerLateralGph = Number((emittersPerRow * input.emitterFlowGph).toFixed(2));
  }

  const soilVolumeCuFt = Number((interiorAreaSqFt * (input.heightIn / 12)).toFixed(1));

  // Deterministic fine-grid wetting coverage evaluation strictly inside actual soil polygon
  const cols = Math.min(140, Math.max(48, Math.round(interiorLengthIn)));
  const rows = Math.min(120, Math.max(32, Math.round(interiorWidthIn)));
  const rSq = soilSpreadRadiusIn * soilSpreadRadiusIn;
  const stepX = interiorLengthIn / cols;
  const stepY = interiorWidthIn / rows;

  let validSamples = 0;
  let coveredSamples = 0;
  let overlapSamples = 0;
  const dryCandidates: { xIn: number; yIn: number }[] = [];

  for (let iy = 0; iy < rows; iy += 1) {
    const sy = (iy + 0.5) * stepY;
    for (let ix = 0; ix < cols; ix += 1) {
      const sx = (ix + 0.5) * stepX;
      if (!isInsideOuterSoil(wallThicknessIn + sx, wallThicknessIn + sy)) {
        continue;
      }
      validSamples += 1;
      let hitCount = 0;
      for (let e = 0; e < emitters.length; e += 1) {
        const dx = sx - emitters[e].xIn;
        const dy = sy - emitters[e].yIn;
        if (dx * dx + dy * dy <= rSq) {
          hitCount += 1;
          if (hitCount >= 2) break;
        }
      }
      if (hitCount >= 1) {
        coveredSamples += 1;
        if (hitCount >= 2) overlapSamples += 1;
      } else {
        dryCandidates.push({ xIn: sx, yIn: sy });
      }
    }
  }

  const totalSamples = Math.max(1, validSamples);
  const wettingCoveragePct = Number(((coveredSamples / totalSamples) * 100).toFixed(1));
  const dryAreaPct = Number((100 - wettingCoveragePct).toFixed(1));
  const overlapPct = Number(((overlapSamples / totalSamples) * 100).toFixed(1));

  // Deduplicate representative dry-spot markers for uncluttered SVG rendering
  const drySpots: DrySpotPoint[] = [];
  const minDrySeparationSq = 7.5 * 7.5;
  for (const cand of dryCandidates) {
    const tooClose = drySpots.some((existing) => {
      const dx = existing.xIn - cand.xIn;
      const dy = existing.yIn - cand.yIn;
      return dx * dx + dy * dy < minDrySeparationSq;
    });
    if (!tooClose) {
      drySpots.push({
        xIn: Number(cand.xIn.toFixed(2)),
        yIn: Number(cand.yIn.toFixed(2)),
        radiusIn: 2.2,
      });
      if (drySpots.length >= 24) break;
    }
  }

  const totalFlowGph = Number((totalEmitters * input.emitterFlowGph).toFixed(2));
  const exceedsMaxRunLength = lateralRunLengthFt > QUARTER_INCH_LIMITS.maxLengthFt;
  const exceedsMaxLateralFlow = flowPerLateralGph > QUARTER_INCH_LIMITS.maxFlowGph;

  // Irrigation runtime & soil intake evaluation
  const gallonsPerQuarterInch = interiorAreaSqFt * 0.25 * GALLONS_PER_SQFT_INCH;
  const runtimeMinutesForQuarterInch =
    totalFlowGph > 0 ? Math.max(1, Math.round((gallonsPerQuarterInch / totalFlowGph) * 60)) : 0;
  const runtimeMinutesForOneInchWeekly = runtimeMinutesForQuarterInch * 4;

  const applicationRateInPerHr = Number(
    (totalFlowGph / Math.max(0.5, interiorAreaSqFt * GALLONS_PER_SQFT_INCH)).toFixed(2)
  );
  const maxRecommendedSpacingIn = soilSpec.maxRecommendedSpacingIn;
  const exceedsMaxRecommendedSpacing = spacing > maxRecommendedSpacingIn;
  const cycleSoak = evaluateSoilRunoff(
    applicationRateInPerHr,
    input.soilType,
    runtimeMinutesForQuarterInch
  );
  const { soilIntakeRateInPerHr, exceedsSoilIntake } = cycleSoak;

  // Hardware BOM calculations
  const manifoldFeet =
    bedShape === 'rectangle'
      ? Math.max(6, Math.ceil((externalWidthIn + input.heightIn + 84) / 12))
      : Math.max(8, Math.ceil((externalLengthIn + input.heightIn + 84) / 12));
  const dripTubingFeet =
    bedShape === 'rectangle'
      ? Math.max(4, Math.ceil(rowCount * input.lengthFt))
      : Math.max(6, Math.ceil(laterals.reduce((sum, l) => sum + l.lengthFt, 0)));
  const teesCount = laterals.length;
  const elbowsAndClampsCount = bedShape === 'u-shape' ? 4 : 3;
  const barbedTeesAndElbowsCount = teesCount + elbowsAndClampsCount;
  const endPlugsCount = laterals.length;
  const stakesCount =
    bedShape === 'rectangle'
      ? rowCount * Math.max(2, Math.ceil(input.lengthFt / 3))
      : laterals.reduce((sum, l) => sum + Math.max(2, Math.ceil(l.lengthFt / 3)), 0);

  const quantities: { partId: PartId; quantity: number }[] = [
    { partId: 'poly-manifold-half-in', quantity: manifoldFeet },
    { partId: 'drip-tubing-quarter-in', quantity: dripTubingFeet },
    { partId: 'barbed-tee-quarter-in', quantity: teesCount },
    { partId: 'manifold-elbow-half-in', quantity: elbowsAndClampsCount },
    { partId: 'end-plug-quarter-in', quantity: endPlugsCount },
    { partId: 'pressure-regulator-25psi', quantity: 1 },
    { partId: 'inline-filter-200mesh', quantity: 1 },
    { partId: 'fht-to-poly-adapter', quantity: 1 },
    { partId: 'tubing-stakes-6in', quantity: stakesCount },
  ];

  const bom: BomLineItem[] = quantities.map(({ partId, quantity }) => {
    const item = PARTS_CATALOG[partId];
    const unitPriceUsd = resolvePartUnitPriceUsd(partId, customPrices);
    const lineTotalUsd = Number((quantity * unitPriceUsd).toFixed(2));
    return {
      partId,
      name: item.name,
      shortName: item.shortName,
      spec: item.spec,
      quantity,
      unit: item.unit,
      unitPriceUsd,
      lineTotalUsd,
      affiliateUrl: item.affiliateUrl,
    };
  });

  const estimatedCostUsd = Number(
    bom.reduce((sum, item) => sum + item.lineTotalUsd, 0).toFixed(2)
  );

  const { spacingIn: recommendedSpacingIn, flowGph: recommendedFlowGph } =
    getRecommendedEmitterConfig(input.soilType);
  const advisories: AgronomicAdvisory[] = [];

  if (dryAreaPct > 5 || (drySpots.length > 0 && spacing > recommendedSpacingIn)) {
    const maxSpacingNote = exceedsMaxRecommendedSpacing
      ? ` (exceeds ${maxRecommendedSpacingIn}" max recommended spacing)`
      : '';
    advisories.push({
      code: 'DRY_SPOTS_DETECTED',
      severity: 'warning',
      title: 'Dry Zones Detected Between Emitters',
      message: `${soilSpec.label} soil spreads ${soilSpreadDiameterIn}" wide, leaving ${dryAreaPct}% un-wetted at ${spacing}" spacing${maxSpacingNote}. Switch to ${recommendedSpacingIn}" spacing for full overlap.`,
    });
  }

  if (exceedsMaxRunLength) {
    advisories.push({
      code: 'MAX_RUN_LENGTH_EXCEEDED',
      severity: 'danger',
      title: '1/4" Lateral Exceeds 30 ft CSU Limit',
      message: `Each lateral is ${lateralRunLengthFt} ft long (limit: ${QUARTER_INCH_LIMITS.maxLengthFt} ft). Feed the 1/2" manifold from the center of the bed to split runs in half.`,
    });
  }

  if (exceedsMaxLateralFlow) {
    advisories.push({
      code: 'MAX_LATERAL_FLOW_EXCEEDED',
      severity: 'danger',
      title: '1/4" Lateral Flow Exceeds 30 GPH',
      message: `Each 1/4" row draws ${flowPerLateralGph} GPH (limit: ${QUARTER_INCH_LIMITS.maxFlowGph} GPH). Use 0.5 GPH emitters or center-feed the manifold.`,
    });
  }

  if (exceedsSoilIntake) {
    const pondingNote =
      cycleSoak.timeToRunoffMinutes !== null
        ? ` and begins pooling after ~${cycleSoak.timeToRunoffMinutes} min`
        : '';
    if (cycleSoak.mitigation === 'cycle-soak') {
      const flowHint = input.emitterFlowGph === 1.0 ? ' or switch to 0.5 GPH emitters' : '';
      advisories.push({
        code: 'SOIL_RUNOFF_RISK',
        severity: 'warning',
        title: 'Application Rate Exceeds Soil Intake (Cycle-Soak)',
        message: `${soilSpec.label} soil absorbs ~${soilIntakeRateInPerHr.toFixed(2)} in/hr, while this grid applies ${applicationRateInPerHr.toFixed(2)} in/hr${pondingNote}. Use cycle-soak (${cycleSoak.cycleCount} × ${cycleSoak.minutesPerCycle} min with ${cycleSoak.soakMinutesBetweenCycles} min soak)${flowHint} to prevent pooling and runoff.`,
      });
    } else {
      const actionHint =
        input.emitterFlowGph === 1.0
          ? `Switch to ${recommendedFlowGph.toFixed(1)} GPH emitters or widen spacing to ${recommendedSpacingIn}"`
          : `Widen emitter spacing to ${recommendedSpacingIn}"`;
      advisories.push({
        code: 'SOIL_RUNOFF_RISK',
        severity: 'warning',
        title: 'Application Rate Too Fast for Cycle-Soak',
        message: `${soilSpec.label} soil absorbs ~${soilIntakeRateInPerHr.toFixed(2)} in/hr, while this grid applies ${applicationRateInPerHr.toFixed(2)} in/hr${pondingNote} — too fast for a practical ≥3 min timer cycle. ${actionHint} to prevent runoff.`,
      });
    }
  }

  return {
    input,
    bedShape,
    armWidthFt,
    walkwayWidthFt,
    wallThicknessIn,
    externalLengthIn,
    externalWidthIn,
    interiorLengthIn,
    interiorWidthIn,
    interiorAreaSqFt,
    soilVolumeCuFt,
    soilSpreadDiameterIn,
    soilSpreadRadiusIn,
    outerPolygonIn,
    interiorPolygonIn,
    manifoldLineIn,
    supplyEntryIn,
    laterals,
    rowCount,
    emittersPerRow,
    totalEmitters,
    rowYPositions,
    emitterXPositions,
    emitters,
    wettingCoveragePct,
    dryAreaPct,
    overlapPct,
    drySpots,
    recommendedSpacingIn,
    recommendedFlowGph,
    maxRecommendedSpacingIn,
    exceedsMaxRecommendedSpacing,
    lateralRunLengthFt,
    flowPerLateralGph,
    totalFlowGph,
    applicationRateInPerHr,
    soilIntakeRateInPerHr,
    exceedsSoilIntake,
    cycleSoak,
    exceedsMaxRunLength,
    exceedsMaxLateralFlow,
    runtimeMinutesForQuarterInch,
    runtimeMinutesForOneInchWeekly,
    manifoldFeet,
    dripTubingFeet,
    barbedTeesAndElbowsCount,
    bom,
    estimatedCostUsd,
    advisories,
  };
}

export function formatPartsListText(
  result: DripGridResult,
  unit: UnitSystem,
  ownedParts: Record<string, boolean> = {}
): string {
  const { input, bedShape, armWidthFt, walkwayWidthFt } = result;
  const dimLabel = `${formatDimensionFeetInches(input.widthFt, unit)} × ${formatDimensionFeetInches(input.lengthFt, unit)}`;
  const shapeNote =
    bedShape === 'l-shape'
      ? ` (L-Shape, Arm ${formatDimensionFeetInches(armWidthFt, unit)})`
      : bedShape === 'u-shape'
        ? ` (U-Shape, Arm ${formatDimensionFeetInches(armWidthFt, unit)}, Walkway ${formatDimensionFeetInches(walkwayWidthFt ?? 2, unit)})`
        : '';
  const soilLabel = SOIL_SPECS[input.soilType].label;
  const spacingLabel = formatInches(input.emitterSpacingIn, unit);
  const flowLabel = formatFlow(result.totalFlowGph, unit);

  const ownedCount = result.bom.filter((item) => Boolean(ownedParts[item.partId])).length;
  const remainingCostUsd = Number(
    result.bom
      .filter((item) => !ownedParts[item.partId])
      .reduce((sum, item) => sum + item.lineTotalUsd, 0)
      .toFixed(2)
  );

  const totalLine =
    ownedCount > 0
      ? `Remaining Est. Cost: ~$${remainingCostUsd.toFixed(2)} USD (Full Kit Est.: ~$${result.estimatedCostUsd.toFixed(2)} USD • ${ownedCount} owned)`
      : `Estimated Hardware Total: ~$${result.estimatedCostUsd.toFixed(2)} USD`;

  const lines: string[] = [
    `RaisedBedGrid — Raised Bed Drip Irrigation Hardware List`,
    `Bed Size: ${dimLabel}${shapeNote} | Soil: ${soilLabel} | Grid: ${spacingLabel}`,
    `Layout: ${result.rowCount} Lateral Rows • ${result.totalEmitters} Emitters • ${flowLabel} Total Flow (${result.wettingCoveragePct}% Wetting Coverage)`,
    ``,
    `HARDWARE CHECKLIST:`,
    ...result.bom.map((item) => {
      const qtyStr =
        item.unit === 'ft'
          ? formatTubingLength(item.quantity, unit)
          : `${item.quantity} ${item.unit}`;
      const isOwned = Boolean(ownedParts[item.partId]);
      const checkBox = isOwned ? '[x]' : '[ ]';
      const ownedTag = isOwned ? ' [Owned]' : '';
      return `${checkBox} ${qtyStr.padEnd(8)} ${item.name} (~$${item.lineTotalUsd.toFixed(2)})${ownedTag}`;
    }),
    ``,
    totalLine,
    `Generated free at ${SITE_URL}/`,
  ];

  return lines.join('\n');
}
