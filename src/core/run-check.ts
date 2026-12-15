import { PARTS_CATALOG, type PartId } from '../data/parts-catalog';
import { resolvePartUnitPriceUsd, type CustomPartPrices } from '../lib/price-store';
import { SITE_URL } from '../data/site';
import type { UnitSystem } from '../lib/unit-store';
import { QUARTER_INCH_LIMITS } from './standards';
import { formatFlow, formatInches, formatPressure, formatTubingLength } from './units';

export type FeedTopology = 'end-feed' | 'center-feed';
export type EmitterType = 'non-pc' | 'pc';
export type RunEmitterSpacingIn = 6 | 9 | 12 | 18;
export type RunEmitterFlowGph = 0.5 | 1.0 | 2.0;

export interface RunCheckInput {
  totalRunLengthFt: number;
  emitterSpacingIn: RunEmitterSpacingIn;
  emitterFlowGph: RunEmitterFlowGph;
  feedTopology: FeedTopology;
  inletPressurePsi: number;
  elevationChangeFt: number;
  emitterType: EmitterType;
}

export interface HydraulicPoint {
  distanceFt: number;
  pressurePsi: number;
  emitterFlowGph: number;
  flowPctOfHead: number;
}

export type RunStatus = 'pass' | 'caution' | 'fail';

export interface RunAdvisory {
  code:
    | 'RUN_LENGTH_EXCEEDED'
    | 'BRANCH_FLOW_EXCEEDED'
    | 'TAIL_PRESSURE_LOW'
    | 'FLOW_VARIATION_HIGH';
  severity: 'warning' | 'danger';
  title: string;
  message: string;
}

export interface RunCheckBomItem {
  partId: PartId;
  name: string;
  shortName: string;
  quantity: number;
  unit: 'ft' | 'pcs' | 'unit';
  unitPriceUsd: number;
  lineTotalUsd: number;
}

export interface RunCheckResult {
  input: RunCheckInput;
  emitterCount: number;
  totalRunFlowGph: number;
  effectiveBranchLengthFt: number;
  branchEmitterCount: number;
  branchFlowGph: number;
  headPressurePsi: number;
  tailPressurePsi: number;
  frictionLossPsi: number;
  elevationLossPsi: number;
  totalPressureDropPsi: number;
  headEmitterFlowGph: number;
  tailEmitterFlowGph: number;
  flowVariationPct: number;
  lengthOk: boolean;
  flowOk: boolean;
  pressureOk: boolean;
  uniformityOk: boolean;
  status: RunStatus;
  maxSafeLengthFt: number;
  centerFeedWouldPass: boolean;
  profilePoints: HydraulicPoint[];
  advisories: RunAdvisory[];
  bom: RunCheckBomItem[];
  estimatedCostUsd: number;
}

const TUBING_ID_IN = 0.17;
const HAZEN_WILLIAMS_C = 140;
const PSI_PER_FT_HEAD = 0.4333;
const MIN_SAFE_TAIL_PSI = 12;
const PC_MIN_PSI = 10;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function hazenWilliamsLossPerFt(flowGph: number): number {
  if (flowGph <= 0) return 0;
  const flowGpm = flowGph / 60;
  return (
    (4.52 * Math.pow(flowGpm, 1.852)) /
    (Math.pow(HAZEN_WILLIAMS_C, 1.852) * Math.pow(TUBING_ID_IN, 4.8704))
  );
}

function emitterActualFlow(
  nominalGph: number,
  pressurePsi: number,
  inletPsi: number,
  emitterType: EmitterType
): number {
  if (pressurePsi <= 0) return 0;
  if (emitterType === 'pc') {
    if (pressurePsi >= PC_MIN_PSI) return nominalGph;
    return Number((nominalGph * Math.sqrt(pressurePsi / PC_MIN_PSI)).toFixed(3));
  }
  // Turbulent orifice exponent x = 0.5 relative to nominal inlet pressure
  return Number((nominalGph * Math.sqrt(pressurePsi / Math.max(1, inletPsi))).toFixed(3));
}

function simulateBranch(params: {
  branchLengthFt: number;
  spacingIn: RunEmitterSpacingIn;
  nominalFlowGph: RunEmitterFlowGph;
  inletPressurePsi: number;
  elevationChangeFt: number;
  emitterType: EmitterType;
}) {
  const spacingFt = params.spacingIn / 12;
  const branchEmitterCount = Math.max(1, Math.floor(params.branchLengthFt / spacingFt));
  const branchFlowGph = Number((branchEmitterCount * params.nominalFlowGph).toFixed(2));
  const elevPerFt = params.elevationChangeFt / Math.max(0.5, params.branchLengthFt);

  const profilePoints: HydraulicPoint[] = [
    {
      distanceFt: 0,
      pressurePsi: Number(params.inletPressurePsi.toFixed(2)),
      emitterFlowGph: params.nominalFlowGph,
      flowPctOfHead: 100,
    },
  ];

  let currentPsi = params.inletPressurePsi;
  let frictionSum = 0;

  for (let i = 1; i <= branchEmitterCount; i += 1) {
    const remainingEmitters = branchEmitterCount - i + 1;
    const segmentFlowGph = remainingEmitters * params.nominalFlowGph;
    const segFriction = hazenWilliamsLossPerFt(segmentFlowGph) * spacingFt;
    const segElev = elevPerFt * spacingFt * PSI_PER_FT_HEAD;

    frictionSum += segFriction;
    currentPsi = Math.max(0, currentPsi - segFriction - segElev);

    const actualFlow = emitterActualFlow(
      params.nominalFlowGph,
      currentPsi,
      params.inletPressurePsi,
      params.emitterType
    );

    profilePoints.push({
      distanceFt: Number((i * spacingFt).toFixed(2)),
      pressurePsi: Number(currentPsi.toFixed(2)),
      emitterFlowGph: actualFlow,
      flowPctOfHead: Number(((actualFlow / params.nominalFlowGph) * 100).toFixed(1)),
    });
  }

  const headPoint = profilePoints[1] ?? profilePoints[0];
  const tailPoint = profilePoints[profilePoints.length - 1];
  const tailPressurePsi = Number(tailPoint.pressurePsi.toFixed(2));
  const frictionLossPsi = Number(frictionSum.toFixed(2));
  const elevationLossPsi = Number((params.elevationChangeFt * PSI_PER_FT_HEAD).toFixed(2));
  const totalPressureDropPsi = Number((params.inletPressurePsi - tailPressurePsi).toFixed(2));

  const flowVariationPct = Number(
    Math.max(0, ((params.nominalFlowGph - tailPoint.emitterFlowGph) / params.nominalFlowGph) * 100).toFixed(1)
  );

  return {
    branchEmitterCount,
    branchFlowGph,
    headPressurePsi: headPoint.pressurePsi,
    tailPressurePsi,
    frictionLossPsi,
    elevationLossPsi,
    totalPressureDropPsi,
    headEmitterFlowGph: headPoint.emitterFlowGph,
    tailEmitterFlowGph: tailPoint.emitterFlowGph,
    flowVariationPct,
    profilePoints,
  };
}

function evaluateStatus(
  branchLengthFt: number,
  branchFlowGph: number,
  tailPressurePsi: number,
  flowVariationPct: number
) {
  const lengthOk = branchLengthFt <= QUARTER_INCH_LIMITS.maxLengthFt;
  const flowOk = branchFlowGph <= QUARTER_INCH_LIMITS.maxFlowGph;
  const pressureOk = tailPressurePsi >= MIN_SAFE_TAIL_PSI;
  const uniformityOk = flowVariationPct <= 15;

  let status: RunStatus = 'pass';
  if (!lengthOk || !flowOk || !pressureOk) {
    status = 'fail';
  } else if (!uniformityOk || branchLengthFt > 25 || branchFlowGph > 25) {
    status = 'caution';
  }

  return { lengthOk, flowOk, pressureOk, uniformityOk, status };
}

export function calculateRunCheck(
  rawInput: RunCheckInput,
  customPrices?: CustomPartPrices
): RunCheckResult {
  const input: RunCheckInput = {
    totalRunLengthFt: clamp(rawInput.totalRunLengthFt, 4, 60),
    emitterSpacingIn: ([6, 9, 12, 18].includes(rawInput.emitterSpacingIn)
      ? rawInput.emitterSpacingIn
      : 12) as RunEmitterSpacingIn,
    emitterFlowGph: ([0.5, 1.0, 2.0].includes(rawInput.emitterFlowGph)
      ? rawInput.emitterFlowGph
      : 0.5) as RunEmitterFlowGph,
    feedTopology: rawInput.feedTopology === 'center-feed' ? 'center-feed' : 'end-feed',
    inletPressurePsi: clamp(rawInput.inletPressurePsi, 15, 35),
    elevationChangeFt: clamp(rawInput.elevationChangeFt, -6, 6),
    emitterType: rawInput.emitterType === 'pc' ? 'pc' : 'non-pc',
  };

  const spacingFt = input.emitterSpacingIn / 12;
  const emitterCount = Math.max(1, Math.floor(input.totalRunLengthFt / spacingFt));
  const totalRunFlowGph = Number((emitterCount * input.emitterFlowGph).toFixed(2));

  const effectiveBranchLengthFt =
    input.feedTopology === 'center-feed'
      ? Number((input.totalRunLengthFt / 2).toFixed(2))
      : input.totalRunLengthFt;

  const sim = simulateBranch({
    branchLengthFt: effectiveBranchLengthFt,
    spacingIn: input.emitterSpacingIn,
    nominalFlowGph: input.emitterFlowGph,
    inletPressurePsi: input.inletPressurePsi,
    elevationChangeFt: input.elevationChangeFt,
    emitterType: input.emitterType,
  });

  const checks = evaluateStatus(
    effectiveBranchLengthFt,
    sim.branchFlowGph,
    sim.tailPressurePsi,
    sim.flowVariationPct
  );

  // Determine maximum safe total run length for the current configuration
  let maxSafeLengthFt = 4;
  for (let len = 4; len <= 60; len += 1) {
    const branchLen = input.feedTopology === 'center-feed' ? len / 2 : len;
    const probe = simulateBranch({
      branchLengthFt: branchLen,
      spacingIn: input.emitterSpacingIn,
      nominalFlowGph: input.emitterFlowGph,
      inletPressurePsi: input.inletPressurePsi,
      elevationChangeFt: input.elevationChangeFt,
      emitterType: input.emitterType,
    });
    const probeChecks = evaluateStatus(
      branchLen,
      probe.branchFlowGph,
      probe.tailPressurePsi,
      probe.flowVariationPct
    );
    if (probeChecks.status === 'fail') break;
    maxSafeLengthFt = len;
  }

  // Check if switching an end-feed failure to center-feed would pass
  let centerFeedWouldPass = false;
  if (input.feedTopology === 'end-feed' && checks.status !== 'pass') {
    const cfProbe = simulateBranch({
      branchLengthFt: input.totalRunLengthFt / 2,
      spacingIn: input.emitterSpacingIn,
      nominalFlowGph: input.emitterFlowGph,
      inletPressurePsi: input.inletPressurePsi,
      elevationChangeFt: input.elevationChangeFt,
      emitterType: input.emitterType,
    });
    const cfChecks = evaluateStatus(
      input.totalRunLengthFt / 2,
      cfProbe.branchFlowGph,
      cfProbe.tailPressurePsi,
      cfProbe.flowVariationPct
    );
    centerFeedWouldPass = cfChecks.status !== 'fail';
  }

  const advisories: RunAdvisory[] = [];
  if (!checks.lengthOk) {
    advisories.push({
      code: 'RUN_LENGTH_EXCEEDED',
      severity: 'danger',
      title: 'Exceeds CSU 30 ft 1/4" Run Limit',
      message: `Active branch is ${effectiveBranchLengthFt} ft (CSU limit: 30 ft). Split the run using a center-feed 1/2" poly tee.`,
    });
  }
  if (!checks.flowOk) {
    advisories.push({
      code: 'BRANCH_FLOW_EXCEEDED',
      severity: 'danger',
      title: 'Exceeds 30 GPH Micro-Tubing Capacity',
      message: `Branch draws ${sim.branchFlowGph} GPH (limit: 30 GPH). Reduce emitter GPH, widen spacing, or center-feed.`,
    });
  }
  if (!checks.pressureOk) {
    advisories.push({
      code: 'TAIL_PRESSURE_LOW',
      severity: 'danger',
      title: 'Tail Pressure Below 12 PSI Floor',
      message: `Tail pressure drops to ${sim.tailPressurePsi} PSI, risking emitter shutoff or uneven wetting.`,
    });
  }
  if (!checks.uniformityOk && checks.pressureOk) {
    advisories.push({
      code: 'FLOW_VARIATION_HIGH',
      severity: 'warning',
      title: 'High Head-to-Tail Flow Variation',
      message: `Tail emitters deliver ${sim.flowVariationPct}% less water than head emitters. Switch to Pressure-Compensating (PC) tubing.`,
    });
  }

  const bomSpecs: { partId: PartId; quantity: number }[] = [
    { partId: 'drip-tubing-quarter-in', quantity: Math.ceil(input.totalRunLengthFt) },
    {
      partId: 'barbed-tee-quarter-in',
      quantity: input.feedTopology === 'center-feed' ? 2 : 1,
    },
    {
      partId: 'end-plug-quarter-in',
      quantity: input.feedTopology === 'center-feed' ? 2 : 1,
    },
    {
      partId: 'tubing-stakes-6in',
      quantity: Math.max(2, Math.ceil(input.totalRunLengthFt / 4)),
    },
  ];
  if (input.feedTopology === 'center-feed') {
    bomSpecs.push({ partId: 'mainline-tee-half-in', quantity: 1 });
  }

  const bom: RunCheckBomItem[] = bomSpecs.map(({ partId, quantity }) => {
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
    emitterCount,
    totalRunFlowGph,
    effectiveBranchLengthFt,
    branchEmitterCount: sim.branchEmitterCount,
    branchFlowGph: sim.branchFlowGph,
    headPressurePsi: sim.headPressurePsi,
    tailPressurePsi: sim.tailPressurePsi,
    frictionLossPsi: sim.frictionLossPsi,
    elevationLossPsi: sim.elevationLossPsi,
    totalPressureDropPsi: sim.totalPressureDropPsi,
    headEmitterFlowGph: sim.headEmitterFlowGph,
    tailEmitterFlowGph: sim.tailEmitterFlowGph,
    flowVariationPct: sim.flowVariationPct,
    lengthOk: checks.lengthOk,
    flowOk: checks.flowOk,
    pressureOk: checks.pressureOk,
    uniformityOk: checks.uniformityOk,
    status: checks.status,
    maxSafeLengthFt,
    centerFeedWouldPass,
    profilePoints: sim.profilePoints,
    advisories,
    bom,
    estimatedCostUsd,
  };
}

export function formatRunCheckReportText(result: RunCheckResult, unit: UnitSystem): string {
  const { input } = result;
  return [
    `RaisedBedGrid — 1/4" Drip Tubing Hydraulic Check`,
    `Verdict: ${result.status.toUpperCase()} | Topology: ${input.feedTopology === 'center-feed' ? 'Center-Feed Split' : 'End-Feed Single'}`,
    `Total Run: ${formatTubingLength(input.totalRunLengthFt, unit)} | Effective Branch: ${formatTubingLength(result.effectiveBranchLengthFt, unit)}`,
    `Emitter Spec: ${formatInches(input.emitterSpacingIn, unit)} spacing @ ${formatFlow(input.emitterFlowGph, unit)} (${input.emitterType === 'pc' ? 'PC' : 'Non-PC'})`,
    `Branch Flow: ${formatFlow(result.branchFlowGph, unit)} (${result.branchEmitterCount} emitters/branch)`,
    `Inlet Pressure: ${formatPressure(input.inletPressurePsi, unit)} -> Tail Pressure: ${formatPressure(result.tailPressurePsi, unit)}`,
    `Flow Variation: ${result.flowVariationPct}% | Max Safe Run: ${formatTubingLength(result.maxSafeLengthFt, unit)}`,
    `Generated free at ${SITE_URL}/quarter-inch-run-check/`,
  ].join('\n');
}
