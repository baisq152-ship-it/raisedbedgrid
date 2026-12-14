import { describe, expect, it } from 'vitest';
import { calculateDripGrid, formatPartsListText } from './drip-grid';

describe('calculateDripGrid', () => {
  it('computes exact layout, full wetting coverage, and BOM for default 4x8 loam bed', () => {
    const result = calculateDripGrid({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });

    expect(result.interiorLengthIn).toBe(93);
    expect(result.interiorWidthIn).toBe(45);
    expect(result.soilSpreadDiameterIn).toBe(18);
    expect(result.rowCount).toBe(4);
    expect(result.emittersPerRow).toBe(8);
    expect(result.totalEmitters).toBe(32);
    expect(result.totalFlowGph).toBe(16);
    expect(result.wettingCoveragePct).toBeGreaterThanOrEqual(99);
    expect(result.drySpots).toHaveLength(0);

    expect(result.exceedsMaxRunLength).toBe(false);
    expect(result.exceedsMaxLateralFlow).toBe(false);

    // BOM assertions matching reference schematic & CSU hardware standards
    expect(result.manifoldFeet).toBe(12);
    expect(result.dripTubingFeet).toBe(32);
    expect(result.barbedTeesAndElbowsCount).toBe(7);

    const regulator = result.bom.find((item) => item.partId === 'pressure-regulator-25psi');
    const filter = result.bom.find((item) => item.partId === 'inline-filter-200mesh');
    const plugs = result.bom.find((item) => item.partId === 'end-plug-quarter-in');
    const stakes = result.bom.find((item) => item.partId === 'tubing-stakes-6in');

    expect(regulator?.quantity).toBe(1);
    expect(filter?.quantity).toBe(1);
    expect(plugs?.quantity).toBe(4);
    expect(stakes?.quantity).toBe(12);

    const expectedTotal = Number(
      result.bom.reduce((sum, item) => sum + item.lineTotalUsd, 0).toFixed(2)
    );
    expect(result.estimatedCostUsd).toBe(expectedTotal);
    expect(result.estimatedCostUsd).toBeGreaterThan(25);
  });

  it('detects dry spots and drops coverage on sandy soil with 12-inch spacing', () => {
    const result = calculateDripGrid({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      soilType: 'sand',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });

    expect(result.soilSpreadDiameterIn).toBe(12);
    expect(result.wettingCoveragePct).toBeGreaterThan(70);
    expect(result.wettingCoveragePct).toBeLessThan(86);
    expect(result.drySpots.length).toBeGreaterThan(0);
    expect(result.advisories.some((a) => a.code === 'DRY_SPOTS_DETECTED' && a.severity === 'warning')).toBe(
      true
    );
    expect(result.recommendedSpacingIn).toBeLessThanOrEqual(9);
  });

  it('eliminates dry spots on sandy soil when emitter spacing is tightened to 6 inches', () => {
    const result = calculateDripGrid({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      soilType: 'sand',
      emitterSpacingIn: 6,
      emitterFlowGph: 0.5,
    });

    expect(result.wettingCoveragePct).toBeGreaterThanOrEqual(99);
    expect(result.drySpots).toHaveLength(0);
  });

  it('flags CSU 1/4-inch lateral max length (> 30 ft) warning on long beds', () => {
    const result = calculateDripGrid({
      lengthFt: 32,
      widthFt: 4,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });

    expect(result.lateralRunLengthFt).toBeGreaterThan(30);
    expect(result.exceedsMaxRunLength).toBe(true);
    expect(result.advisories.some((a) => a.code === 'MAX_RUN_LENGTH_EXCEEDED' && a.severity === 'danger')).toBe(
      true
    );
  });

  it('flags CSU 1/4-inch lateral max flow (> 30 GPH) when dense 1.0 GPH emitters exceed 30 GPH per row', () => {
    const result = calculateDripGrid({
      lengthFt: 32,
      widthFt: 4,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 6,
      emitterFlowGph: 1.0,
    });

    expect(result.flowPerLateralGph).toBeGreaterThan(30);
    expect(result.exceedsMaxLateralFlow).toBe(true);
    expect(result.advisories.some((a) => a.code === 'MAX_LATERAL_FLOW_EXCEEDED' && a.severity === 'danger')).toBe(
      true
    );
  });

  it('warns against 1.0 GPH emitters on slow-draining clay soil', () => {
    const result = calculateDripGrid({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      soilType: 'clay',
      emitterSpacingIn: 12,
      emitterFlowGph: 1.0,
    });

    expect(result.soilSpreadDiameterIn).toBe(24);
    expect(result.advisories.some((a) => a.code === 'CLAY_RUNOFF_RISK')).toBe(true);
  });

  it('clamps extreme or tiny dimensions without NaN and keeps emitters inside interior bounds', () => {
    const tiny = calculateDripGrid({
      lengthFt: 1,
      widthFt: 1,
      heightIn: 4,
      soilType: 'loam',
      emitterSpacingIn: 18,
      emitterFlowGph: 0.5,
    });

    expect(tiny.input.lengthFt).toBeGreaterThanOrEqual(2);
    expect(tiny.input.widthFt).toBeGreaterThanOrEqual(1.5);
    expect(tiny.rowCount).toBeGreaterThanOrEqual(1);
    expect(tiny.emittersPerRow).toBeGreaterThanOrEqual(1);
    expect(tiny.wettingCoveragePct).toBeGreaterThanOrEqual(0);
    expect(tiny.wettingCoveragePct).toBeLessThanOrEqual(100);

    for (const emitter of tiny.emitters) {
      expect(emitter.xIn).toBeGreaterThan(0);
      expect(emitter.xIn).toBeLessThan(tiny.interiorLengthIn);
      expect(emitter.yIn).toBeGreaterThan(0);
      expect(emitter.yIn).toBeLessThan(tiny.interiorWidthIn);
    }

    const huge = calculateDripGrid({
      lengthFt: 999,
      widthFt: 999,
      heightIn: 999,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });
    expect(huge.input.lengthFt).toBe(32);
    expect(huge.input.widthFt).toBe(10);
    expect(Number.isFinite(huge.estimatedCostUsd)).toBe(true);
  });
});

describe('formatPartsListText', () => {
  it('formats a clean copyable hardware checklist in US and Metric units', () => {
    const result = calculateDripGrid({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });

    const usText = formatPartsListText(result, 'us');
    expect(usText).toContain('RaisedBedGrid');
    expect(usText).toContain(`4' – 0" × 8' – 0"`);
    expect(usText).toContain('16.0 GPH');
    expect(usText).toContain('25 PSI Inline Pressure Regulator');

    const metricText = formatPartsListText(result, 'metric');
    expect(metricText).toContain('122 cm × 244 cm');
    expect(metricText).toContain('60.6 L/h');

    const ownedText = formatPartsListText(result, 'us', {
      'pressure-regulator-25psi': true,
    });
    expect(ownedText).toContain('[x]');
    expect(ownedText).toContain('[Owned]');
    expect(ownedText).toContain('Remaining Est. Cost:');
  });

  it('computes L-shape 8x8 bed geometry, zero open-bay emitters, and high wetting coverage', () => {
    const result = calculateDripGrid({
      bedShape: 'l-shape',
      lengthFt: 8,
      widthFt: 8,
      armWidthFt: 3,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });

    expect(result.bedShape).toBe('l-shape');
    expect(result.outerPolygonIn).toHaveLength(6);
    expect(result.interiorPolygonIn).toHaveLength(6);
    expect(result.walkwayWidthFt).toBeNull();
    expect(result.interiorAreaSqFt).toBeGreaterThan(30);
    expect(result.interiorAreaSqFt).toBeLessThan(40);
    expect(result.wettingCoveragePct).toBeGreaterThanOrEqual(95);

    // Ensure no emitter sits inside the open lower-right bay (x > arm, y > arm)
    const openLimit = result.armWidthFt * 12 - result.wallThicknessIn;
    for (const em of result.emitters) {
      const outerX = em.xIn + result.wallThicknessIn;
      const outerY = em.yIn + result.wallThicknessIn;
      expect(outerX > openLimit && outerY > openLimit).toBe(false);
    }

    const txt = formatPartsListText(result, 'us');
    expect(txt).toContain('L-Shape');
  });

  it('computes U-shape 8x8 bed with 3 ft center walkway and clamps extreme arm width safely', () => {
    const result = calculateDripGrid({
      bedShape: 'u-shape',
      lengthFt: 8,
      widthFt: 8,
      armWidthFt: 2.5,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });

    expect(result.bedShape).toBe('u-shape');
    expect(result.outerPolygonIn).toHaveLength(8);
    expect(result.interiorPolygonIn).toHaveLength(8);
    expect(result.walkwayWidthFt).toBe(3);
    expect(result.wettingCoveragePct).toBeGreaterThanOrEqual(95);

    // Ensure no emitter or dry spot sits inside the center walkway
    const leftInnerWall = result.armWidthFt * 12 - result.wallThicknessIn;
    const rightInnerWall = result.externalLengthIn - result.armWidthFt * 12 + result.wallThicknessIn;
    const topInnerWall = result.armWidthFt * 12 - result.wallThicknessIn;
    for (const em of result.emitters) {
      const ox = em.xIn + result.wallThicknessIn;
      const oy = em.yIn + result.wallThicknessIn;
      expect(ox > leftInnerWall && ox < rightInnerWall && oy > topInnerWall).toBe(false);
    }

    // Clamp safety: requesting armWidthFt = 4 on 8x8 clamps to 3 so walkway >= 2 ft
    const clamped = calculateDripGrid({
      bedShape: 'u-shape',
      lengthFt: 8,
      widthFt: 8,
      armWidthFt: 4,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });
    expect(clamped.armWidthFt).toBe(3);
    expect(clamped.walkwayWidthFt).toBe(2);

    const txt = formatPartsListText(result, 'us');
    expect(txt).toContain('U-Shape');
    expect(txt).toContain('Walkway');
  });

  it('models thin-wall 0.1" metal Vego 17" (3.5x6.5) and Vego U-Shape (7x8.5) beds', () => {
    const vegoRect = calculateDripGrid({
      bedShape: 'rectangle',
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 17,
      wallThicknessIn: 0.1,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });
    expect(vegoRect.wallThicknessIn).toBe(0.1);
    expect(vegoRect.interiorLengthIn).toBeCloseTo(77.8, 1);
    expect(vegoRect.interiorWidthIn).toBeCloseTo(41.8, 1);
    expect(vegoRect.wettingCoveragePct).toBeGreaterThanOrEqual(94);

    const vegoRect9In = calculateDripGrid({
      bedShape: 'rectangle',
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 17,
      wallThicknessIn: 0.1,
      soilType: 'loam',
      emitterSpacingIn: 9,
      emitterFlowGph: 0.5,
    });
    expect(vegoRect9In.wettingCoveragePct).toBe(100);

    const vegoU = calculateDripGrid({
      bedShape: 'u-shape',
      lengthFt: 8.5,
      widthFt: 7,
      armWidthFt: 2.5,
      heightIn: 17,
      wallThicknessIn: 0.1,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });
    expect(vegoU.walkwayWidthFt).toBe(3.5);
    expect(vegoU.wettingCoveragePct).toBeGreaterThanOrEqual(95);
  });
});
