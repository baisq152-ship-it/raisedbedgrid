import { describe, expect, it } from 'vitest';
import {
  buildSquareFootPreset,
  calculateSquareFootPlan,
  formatSquareFootPlanText,
  type CropId,
} from './square-foot';

describe('calculateSquareFootPlan', () => {
  it('computes 4x8 classic kitchen preset with full loam drip alignment', () => {
    const squares = buildSquareFootPreset(8, 4, 'classic-kitchen');
    const result = calculateSquareFootPlan({
      lengthFt: 8,
      widthFt: 4,
      soilType: 'loam',
      dripSpacingIn: 12,
      emitterFlowGph: 0.5,
      squares,
    });

    expect(result.cols).toBe(8);
    expect(result.rows).toBe(4);
    expect(result.totalSquares).toBe(32);
    expect(result.assignedSquares).toBe(32);
    expect(result.totalPlants).toBeGreaterThan(100);
    expect(result.dripLineCount).toBe(4);
    expect(result.plantWettingPct).toBeGreaterThanOrEqual(99);
    expect(result.dryRiskPlantsCount).toBe(0);
  });

  it('detects dry-risk plants on 16/sq carrots in sandy soil at 12" spacing and fixes at 6"', () => {
    const allCarrots: (CropId | null)[] = Array.from({ length: 32 }, () => 'carrot');
    const coarse = calculateSquareFootPlan({
      lengthFt: 8,
      widthFt: 4,
      soilType: 'sand',
      dripSpacingIn: 12,
      emitterFlowGph: 0.5,
      squares: allCarrots,
    });

    expect(coarse.totalPlants).toBe(512);
    expect(coarse.dryRiskPlantsCount).toBeGreaterThan(0);
    expect(coarse.denseSeedbedWarning).toBe(true);

    const fine = calculateSquareFootPlan({
      lengthFt: 8,
      widthFt: 4,
      soilType: 'sand',
      dripSpacingIn: 6,
      emitterFlowGph: 0.5,
      squares: allCarrots,
    });

    expect(fine.plantWettingPct).toBeGreaterThanOrEqual(99);
    expect(fine.dryRiskPlantsCount).toBe(0);
  });

  it('flags tall-crop shading warning when tomatoes sit on the south (bottom) row', () => {
    const squares: (CropId | null)[] = Array.from({ length: 32 }, () => 'lettuce');
    // Bottom row (row 3 -> indices 24..31) gets tomatoes
    squares[24] = 'tomato';
    squares[25] = 'tomato';

    const result = calculateSquareFootPlan({
      lengthFt: 8,
      widthFt: 4,
      soilType: 'loam',
      dripSpacingIn: 12,
      emitterFlowGph: 0.5,
      squares,
    });

    expect(result.tallCropShadingWarning).toBe(true);
  });

  it('clamps dimensions and formats US/Metric planting sheets', () => {
    const result = calculateSquareFootPlan({
      lengthFt: 99,
      widthFt: 1,
      soilType: 'loam',
      dripSpacingIn: 12,
      emitterFlowGph: 0.5,
      squares: ['tomato', 'basil'],
    });

    expect(result.cols).toBe(12);
    expect(result.rows).toBe(2);
    expect(result.totalSquares).toBe(24);

    const us = formatSquareFootPlanText(result, 'us');
    expect(us).toContain('RaisedBedGrid');
    expect(us).toContain('GPH');

    const metric = formatSquareFootPlanText(result, 'metric');
    expect(metric).toContain('L/h');
  });
});
