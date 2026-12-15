import { describe, expect, it } from 'vitest';
import { calculateSoilMix, formatSoilMixText } from './soil-mix';

describe('calculateSoilMix', () => {
  it('computes 4x8x12 Mel’s Mix volume, 1.5 cu ft bag count, and equal 1/3 breakdown', () => {
    const result = calculateSoilMix({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
    });

    expect(result.interiorLengthIn).toBe(93);
    expect(result.interiorWidthIn).toBe(45);
    expect(result.usableSoilDepthIn).toBe(10.5);
    expect(result.rawVolumePerBedCuFt).toBeCloseTo(25.43, 1);
    expect(result.totalWithSettlingCuFt).toBeCloseTo(27.97, 1);
    expect(result.retailBagCount).toBe(19);
    expect(result.ingredients).toHaveLength(3);
    expect(result.ingredients[0].ratioPct).toBeCloseTo(33.3, 0);
    const sumIng = result.ingredients.reduce((s, i) => s + i.volumeCuFt, 0);
    expect(sumIng).toBeCloseTo(result.totalWithSettlingCuFt, 1);
  });

  it('reduces soil volume and cost when 8" hugelkultur base filler is used in a 24" bed', () => {
    const noFiller = calculateSoilMix({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 24,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
    });
    const withFiller = calculateSoilMix({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 24,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 8,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
    });

    expect(withFiller.usableSoilDepthIn).toBe(14.5);
    expect(withFiller.fillerVolumeCuFt).toBeGreaterThan(19);
    expect(withFiller.totalWithSettlingCuFt).toBeLessThan(noFiller.totalWithSettlingCuFt);
    expect(withFiller.estimatedCostUsd).toBeLessThan(noFiller.estimatedCostUsd);
  });

  it('recommends bulk yard delivery when 3 beds exceed 1.5 cubic yards', () => {
    const result = calculateSoilMix({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      bedCount: 3,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
    });

    expect(result.totalCubicYards).toBeGreaterThan(1.5);
    expect(result.bulkDeliveryRecommended).toBe(true);
  });

  it('switches to topsoil-compost (heavier wet weight) and formats US/Metric lists', () => {
    const mels = calculateSoilMix({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: false,
    });
    const topsoil = calculateSoilMix({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'topsoil-compost',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: false,
    });

    expect(topsoil.ingredients).toHaveLength(2);
    expect(topsoil.estimatedWetWeightLbs).toBeGreaterThan(mels.estimatedWetWeightLbs);

    const us = formatSoilMixText(topsoil, 'us');
    expect(us).toContain('cu ft');
    expect(us).toContain('lbs');

    const metric = formatSoilMixText(topsoil, 'metric');
    expect(metric).toContain('L');
    expect(metric).toContain('kg');
    expect(metric).toContain('m³');
    expect(metric).toContain('42 L');
    expect(metric).not.toContain('cu yd');
    expect(metric).not.toContain('cu ft');
  });

  it('models thin-wall rounded-corner modular metal beds (Vego 17", Vego 32", Birdies 29")', () => {
    const vego17 = calculateSoilMix({
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 17,
      bedCount: 1,
      wallThicknessIn: 0.1,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
      cornerStyle: 'rounded',
    });
    expect(vego17.input.wallThicknessIn).toBe(0.1);
    expect(vego17.cornerCutoutCuFt).toBeGreaterThan(0);
    expect(vego17.totalWithSettlingCuFt).toBeGreaterThanOrEqual(29);
    expect(vego17.totalWithSettlingCuFt).toBeLessThanOrEqual(33);
    expect(formatSoilMixText(vego17, 'us')).toContain('(Metal Oval)');

    const vego32 = calculateSoilMix({
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 32,
      bedCount: 1,
      wallThicknessIn: 0.1,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 14,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
      cornerStyle: 'rounded',
    });
    expect(vego32.fillerVolumeCuFt).toBeGreaterThan(23);
    expect(vego32.usableSoilDepthIn).toBe(16.5);

    const birdies29 = calculateSoilMix({
      lengthFt: 6,
      widthFt: 3,
      heightIn: 29,
      bedCount: 1,
      wallThicknessIn: 0.1,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 13,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
      cornerStyle: 'rounded',
    });
    expect(birdies29.usableSoilDepthIn).toBe(14.5);
    expect(birdies29.fillerVolumeCuFt).toBeGreaterThan(16);
  });

  it('clamps bottomFillerIn on shallow beds so filler + soil never exceeds total bed cavity', () => {
    const shallow = calculateSoilMix({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 6,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 16,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: false,
    });
    expect(shallow.input.bottomFillerIn).toBe(2.5);
    expect(shallow.usableSoilDepthIn).toBe(2);
    const totalInteriorCuFt = (shallow.interiorLengthIn * shallow.interiorWidthIn * 6) / 1728;
    expect(shallow.fillerVolumeCuFt + shallow.rawVolumePerBedCuFt).toBeLessThanOrEqual(
      totalInteriorCuFt + 0.05
    );

    const zeroFiller = calculateSoilMix({
      lengthFt: 8,
      widthFt: 4,
      heightIn: 6,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 4,
      bottomFillerIn: 8,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: false,
    });
    expect(zeroFiller.input.bottomFillerIn).toBe(0);
    expect(zeroFiller.usableSoilDepthIn).toBe(2);
  });
});
