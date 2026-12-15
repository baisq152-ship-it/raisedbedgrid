import { describe, expect, it } from 'vitest';
import { calculateRunCheck, formatRunCheckReportText } from './run-check';

describe('calculateRunCheck', () => {
  it('passes safely for standard 24 ft end-feed 0.5 GPH run at 25 PSI', () => {
    const result = calculateRunCheck({
      totalRunLengthFt: 24,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 0,
      emitterType: 'non-pc',
    });

    expect(result.emitterCount).toBe(24);
    expect(result.totalRunFlowGph).toBe(12);
    expect(result.effectiveBranchLengthFt).toBe(24);
    expect(result.branchFlowGph).toBe(12);
    expect(result.status).toBe('pass');
    expect(result.lengthOk).toBe(true);
    expect(result.flowOk).toBe(true);
    expect(result.tailPressurePsi).toBeGreaterThan(22);
    expect(result.flowVariationPct).toBeLessThan(10);
    expect(result.profilePoints).toHaveLength(25);
  });

  it('fails for 44 ft dense 1.0 GPH end-feed run exceeding CSU 30 ft and 30 GPH limits', () => {
    const result = calculateRunCheck({
      totalRunLengthFt: 44,
      emitterSpacingIn: 6,
      emitterFlowGph: 1.0,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 0,
      emitterType: 'non-pc',
    });

    expect(result.emitterCount).toBe(88);
    expect(result.branchFlowGph).toBe(88);
    expect(result.status).toBe('fail');
    expect(result.lengthOk).toBe(false);
    expect(result.flowOk).toBe(false);
    expect(result.tailPressurePsi).toBeLessThan(10);
    expect(result.advisories.some((a) => a.code === 'RUN_LENGTH_EXCEEDED')).toBe(true);
    expect(result.advisories.some((a) => a.code === 'BRANCH_FLOW_EXCEEDED')).toBe(true);
  });

  it('rescues a 40 ft run when switched from end-feed to center-feed manifold', () => {
    const endFeed = calculateRunCheck({
      totalRunLengthFt: 40,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 0,
      emitterType: 'non-pc',
    });
    expect(endFeed.lengthOk).toBe(false);
    expect(endFeed.status).toBe('fail');
    expect(endFeed.centerFeedWouldPass).toBe(true);

    const centerFeed = calculateRunCheck({
      totalRunLengthFt: 40,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'center-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 0,
      emitterType: 'non-pc',
    });
    expect(centerFeed.effectiveBranchLengthFt).toBe(20);
    expect(centerFeed.branchFlowGph).toBe(10);
    expect(centerFeed.lengthOk).toBe(true);
    expect(centerFeed.flowOk).toBe(true);
    expect(centerFeed.status).toBe('pass');
  });

  it('applies hydrostatic head penalty uphill and gain downhill (~0.4333 PSI/ft)', () => {
    const flat = calculateRunCheck({
      totalRunLengthFt: 24,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 0,
      emitterType: 'non-pc',
    });
    const uphill = calculateRunCheck({
      totalRunLengthFt: 24,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 4,
      emitterType: 'non-pc',
    });
    const downhill = calculateRunCheck({
      totalRunLengthFt: 24,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: -4,
      emitterType: 'non-pc',
    });

    expect(flat.tailPressurePsi - uphill.tailPressurePsi).toBeCloseTo(1.73, 1);
    expect(downhill.tailPressurePsi - flat.tailPressurePsi).toBeCloseTo(1.73, 1);
  });

  it('keeps pressure-compensating (PC) emitters uniform above 10 PSI while non-PC drops', () => {
    const nonPc = calculateRunCheck({
      totalRunLengthFt: 30,
      emitterSpacingIn: 6,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 4,
      emitterType: 'non-pc',
    });
    const pc = calculateRunCheck({
      totalRunLengthFt: 30,
      emitterSpacingIn: 6,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 4,
      emitterType: 'pc',
    });

    expect(nonPc.tailPressurePsi).toBeGreaterThan(10);
    expect(nonPc.flowVariationPct).toBeGreaterThan(10);
    expect(pc.flowVariationPct).toBe(0);
  });

  it('clamps out-of-range inputs and formats US/Metric hydraulic reports', () => {
    const clamped = calculateRunCheck({
      totalRunLengthFt: 999,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 100,
      elevationChangeFt: -50,
      emitterType: 'non-pc',
    });
    expect(clamped.input.totalRunLengthFt).toBe(60);
    expect(clamped.input.inletPressurePsi).toBe(35);
    expect(clamped.input.elevationChangeFt).toBe(-6);
    expect(Number.isFinite(clamped.tailPressurePsi)).toBe(true);

    const usReport = formatRunCheckReportText(clamped, 'us');
    expect(usReport).toContain('RaisedBedGrid');
    expect(usReport).toContain('PSI');
    expect(usReport).toContain('GPH');

    const metricReport = formatRunCheckReportText(clamped, 'metric');
    expect(metricReport).toContain('bar');
    expect(metricReport).toContain('L/h');
  });

  it('applies custom BOM unit prices to run-check BOM and estimatedCostUsd', () => {
    const base = calculateRunCheck({
      totalRunLengthFt: 20,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 0,
      emitterType: 'non-pc',
    });

    const custom = calculateRunCheck(
      {
        totalRunLengthFt: 20,
        emitterSpacingIn: 12,
        emitterFlowGph: 0.5,
        feedTopology: 'end-feed',
        inletPressurePsi: 25,
        elevationChangeFt: 0,
        emitterType: 'non-pc',
      },
      {
        'drip-tubing-quarter-in': 1.0,
      }
    );

    const tubing = custom.bom.find((i) => i.partId === 'drip-tubing-quarter-in');
    expect(tubing?.unitPriceUsd).toBe(1.0);
    expect(tubing?.lineTotalUsd).toBe(20.0);
    expect(custom.estimatedCostUsd).toBeGreaterThan(base.estimatedCostUsd);
  });
});
