import { PARTS_CATALOG, type PartId } from '../data/parts-catalog';
import { SITE_URL } from '../data/site';
import type { UnitSystem } from '../lib/unit-store';
import {
  DEFAULT_WALL_THICKNESS_IN,
  GALLONS_PER_SQFT_INCH,
  QUARTER_INCH_LIMITS,
  SOIL_SPECS,
  type SoilType,
} from './standards';
import {
  formatDimensionFeetInches,
  formatFlow,
  formatInches,
  formatTubingLength,
} from './units';

export type EmitterSpacingIn = 6 | 9 | 12 | 18;
export type EmitterFlowGph = 0.5 | 1.0;

export interface DripGridInput {
  lengthFt: number;
  widthFt: number;
  heightIn: number;
  soilType: SoilType;
  emitterSpacingIn: EmitterSpacingIn;
  emitterFlowGph: EmitterFlowGph;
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
    | 'CLAY_RUNOFF_RISK';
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
  wallThicknessIn: number;
  externalLengthIn: number;
  externalWidthIn: number;
  interiorLengthIn: number;
  interiorWidthIn: number;
  interiorAreaSqFt: number;
  soilVolumeCuFt: number;
  soilSpreadDiameterIn: number;
  soilSpreadRadiusIn: number;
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
  lateralRunLengthFt: number;
  flowPerLateralGph: number;
  totalFlowGph: number;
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

function getRecommendedSpacing(soilType: SoilType): EmitterSpacingIn {
  if (soilType === 'sand') return 6;
  if (soilType === 'loam') return 12;
  return 18;
}

export function calculateDripGrid(rawInput: DripGridInput): DripGridResult {
  const input: DripGridInput = {
    lengthFt: clamp(rawInput.lengthFt, 2, 32),
    widthFt: clamp(rawInput.widthFt, 1.5, 10),
    heightIn: clamp(rawInput.heightIn, 6, 36),
    soilType: rawInput.soilType in SOIL_SPECS ? rawInput.soilType : 'loam',
    emitterSpacingIn: ([6, 9, 12, 18].includes(rawInput.emitterSpacingIn)
      ? rawInput.emitterSpacingIn
      : 12) as EmitterSpacingIn,
    emitterFlowGph: rawInput.emitterFlowGph === 1.0 ? 1.0 : 0.5,
  };

  const wallThicknessIn = DEFAULT_WALL_THICKNESS_IN;
  const externalLengthIn = Number((input.lengthFt * 12).toFixed(2));
  const externalWidthIn = Number((input.widthFt * 12).toFixed(2));
  const interiorLengthIn = Math.max(6, Number((externalLengthIn - 2 * wallThicknessIn).toFixed(2)));
  const interiorWidthIn = Math.max(6, Number((externalWidthIn - 2 * wallThicknessIn).toFixed(2)));

  const interiorAreaSqFt = Number(((interiorLengthIn * interiorWidthIn) / 144).toFixed(2));
  const soilVolumeCuFt = Number((interiorAreaSqFt * (input.heightIn / 12)).toFixed(1));

  const soilSpec = SOIL_SPECS[input.soilType];
  const soilSpreadDiameterIn = soilSpec.wettingDiameterIn;
  const soilSpreadRadiusIn = soilSpec.wettingRadiusIn;

  const spacing = input.emitterSpacingIn;
  const minInset = Math.min(3.5, spacing * 0.25);

  const rowCount = Math.max(1, Math.floor((interiorWidthIn - 2 * minInset) / spacing) + 1);
  const emittersPerRow = Math.max(1, Math.floor((interiorLengthIn - 2 * minInset) / spacing) + 1);
  const totalEmitters = rowCount * emittersPerRow;

  const rowYPositions = buildCenteredPositions(interiorWidthIn, rowCount, spacing);
  const emitterXPositions = buildCenteredPositions(interiorLengthIn, emittersPerRow, spacing);

  const emitters: EmitterPoint[] = [];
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

  // Deterministic fine-grid wetting coverage evaluation
  const cols = Math.min(140, Math.max(48, Math.round(interiorLengthIn)));
  const rows = Math.min(80, Math.max(32, Math.round(interiorWidthIn)));
  const rSq = soilSpreadRadiusIn * soilSpreadRadiusIn;
  const stepX = interiorLengthIn / cols;
  const stepY = interiorWidthIn / rows;

  let coveredSamples = 0;
  let overlapSamples = 0;
  const dryCandidates: { xIn: number; yIn: number }[] = [];

  for (let iy = 0; iy < rows; iy += 1) {
    const sy = (iy + 0.5) * stepY;
    for (let ix = 0; ix < cols; ix += 1) {
      const sx = (ix + 0.5) * stepX;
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

  const totalSamples = cols * rows;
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

  const lateralRunLengthFt = Number((interiorLengthIn / 12).toFixed(2));
  const flowPerLateralGph = Number((emittersPerRow * input.emitterFlowGph).toFixed(2));
  const totalFlowGph = Number((totalEmitters * input.emitterFlowGph).toFixed(2));

  const exceedsMaxRunLength = lateralRunLengthFt > QUARTER_INCH_LIMITS.maxLengthFt;
  const exceedsMaxLateralFlow = flowPerLateralGph > QUARTER_INCH_LIMITS.maxFlowGph;

  // Irrigation runtime estimates
  const gallonsPerQuarterInch = interiorAreaSqFt * 0.25 * GALLONS_PER_SQFT_INCH;
  const runtimeMinutesForQuarterInch =
    totalFlowGph > 0 ? Math.max(1, Math.round((gallonsPerQuarterInch / totalFlowGph) * 60)) : 0;
  const runtimeMinutesForOneInchWeekly = runtimeMinutesForQuarterInch * 4;

  // Hardware BOM calculations
  const manifoldFeet = Math.max(6, Math.ceil((externalWidthIn + input.heightIn + 84) / 12));
  const dripTubingFeet = Math.max(4, Math.ceil(rowCount * input.lengthFt));
  const teesCount = rowCount;
  const elbowsAndClampsCount = 3; // supply riser elbow + top header elbow + flushable figure-8 clamp
  const barbedTeesAndElbowsCount = teesCount + elbowsAndClampsCount;
  const endPlugsCount = rowCount;
  const stakesPerRow = Math.max(2, Math.ceil(input.lengthFt / 3));
  const stakesCount = rowCount * stakesPerRow;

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
    const lineTotalUsd = Number((quantity * item.unitPriceUsd).toFixed(2));
    return {
      partId,
      name: item.name,
      shortName: item.shortName,
      spec: item.spec,
      quantity,
      unit: item.unit,
      unitPriceUsd: item.unitPriceUsd,
      lineTotalUsd,
      affiliateUrl: item.affiliateUrl,
    };
  });

  const estimatedCostUsd = Number(
    bom.reduce((sum, item) => sum + item.lineTotalUsd, 0).toFixed(2)
  );

  const recommendedSpacingIn = getRecommendedSpacing(input.soilType);
  const advisories: AgronomicAdvisory[] = [];

  if (dryAreaPct > 5 || drySpots.length > 0) {
    advisories.push({
      code: 'DRY_SPOTS_DETECTED',
      severity: 'warning',
      title: 'Dry Zones Detected Between Emitters',
      message: `${soilSpec.label} soil spreads ${soilSpreadDiameterIn}" wide, leaving ${dryAreaPct}% un-wetted at ${spacing}" spacing. Switch to ${recommendedSpacingIn}" spacing for full overlap.`,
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

  if (input.soilType === 'clay' && input.emitterFlowGph === 1.0) {
    advisories.push({
      code: 'CLAY_RUNOFF_RISK',
      severity: 'warning',
      title: 'High Flow Rate for Clay Soil',
      message: 'Clay absorbs water slowly (~0.35 in/hr). Consider 0.5 GPH emitters to prevent surface pooling and edge runoff.',
    });
  }

  return {
    input,
    wallThicknessIn,
    externalLengthIn,
    externalWidthIn,
    interiorLengthIn,
    interiorWidthIn,
    interiorAreaSqFt,
    soilVolumeCuFt,
    soilSpreadDiameterIn,
    soilSpreadRadiusIn,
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
    lateralRunLengthFt,
    flowPerLateralGph,
    totalFlowGph,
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

export function formatPartsListText(result: DripGridResult, unit: UnitSystem): string {
  const { input } = result;
  const dimLabel = `${formatDimensionFeetInches(input.widthFt, unit)} × ${formatDimensionFeetInches(input.lengthFt, unit)}`;
  const soilLabel = SOIL_SPECS[input.soilType].label;
  const spacingLabel = formatInches(input.emitterSpacingIn, unit);
  const flowLabel = formatFlow(result.totalFlowGph, unit);

  const lines: string[] = [
    `RaisedBedGrid — Raised Bed Drip Irrigation Hardware List`,
    `Bed Size: ${dimLabel} | Soil: ${soilLabel} | Grid: ${spacingLabel}`,
    `Layout: ${result.rowCount} Lateral Rows • ${result.totalEmitters} Emitters • ${flowLabel} Total Flow (${result.wettingCoveragePct}% Wetting Coverage)`,
    ``,
    `HARDWARE CHECKLIST:`,
    ...result.bom.map((item) => {
      const qtyStr =
        item.unit === 'ft'
          ? formatTubingLength(item.quantity, unit)
          : `${item.quantity} ${item.unit}`;
      return `[ ] ${qtyStr.padEnd(8)} ${item.name} (~$${item.lineTotalUsd.toFixed(2)})`;
    }),
    ``,
    `Estimated Hardware Total: ~$${result.estimatedCostUsd.toFixed(2)} USD`,
    `Generated free at ${SITE_URL}/`,
  ];

  return lines.join('\n');
}
