import { describe, expect, it } from 'vitest';
import {
  feetToInches,
  inchesToCm,
  gphToLph,
  psiToBar,
  cuFtToLiters,
  formatDimensionFeetInches,
  formatLength,
  formatInches,
  formatFlow,
  formatTubingLength,
  formatNominalLumberLabel,
  formatPressure,
  formatVolumeGallons,
  formatDepthInches,
  formatPrecipRate,
  formatVolumeSoil,
  formatWeightLbs,
  formatAreaSqFt,
  formatBulkSoilVolume,
  formatBagSize,
  formatBedDims,
} from './units';

describe('units conversion and formatting', () => {
  it('converts imperial and metric base quantities accurately', () => {
    expect(feetToInches(8)).toBe(96);
    expect(feetToInches(4.5)).toBe(54);
    expect(inchesToCm(12)).toBeCloseTo(30.48, 2);
    expect(gphToLph(0.5)).toBeCloseTo(1.8927, 3);
    expect(gphToLph(1.0)).toBeCloseTo(3.7854, 3);
  });

  it('formats dimensions in US feet-inches and Metric cm', () => {
    expect(formatDimensionFeetInches(8, 'us')).toBe(`8' – 0"`);
    expect(formatDimensionFeetInches(4.5, 'us')).toBe(`4' – 6"`);
    expect(formatDimensionFeetInches(8, 'metric')).toBe('244 cm');
    expect(formatDimensionFeetInches(4.5, 'metric')).toBe('137 cm');
  });

  it('formats length, inches, tubing length, and flow rates for US and Metric', () => {
    expect(formatLength(8, 'us')).toBe('8 ft');
    expect(formatLength(8, 'metric')).toBe('244 cm');
    expect(formatInches(12, 'us')).toBe('12 in');
    expect(formatInches(12, 'metric')).toBe('30 cm');
    expect(formatTubingLength(32, 'us')).toBe('32 ft');
    expect(formatTubingLength(32, 'metric')).toBe('9.8 m');
    expect(formatFlow(16, 'us')).toBe('16.0 GPH');
    expect(formatFlow(16, 'metric')).toBe('60.6 L/h');
  });

  it('formats nominal cedar lumber callouts by bed height', () => {
    expect(formatNominalLumberLabel(12, 'us')).toBe(`2" × 12" Cedar Timber`);
    expect(formatNominalLumberLabel(12, 'metric')).toBe('38 × 286 mm Cedar');
    expect(formatNominalLumberLabel(18, 'us')).toBe(`2" × 10" + 2" × 8" Cedar`);
  });

  it('converts and formats pressure, volume, depth, and precipitation rate', () => {
    expect(psiToBar(25)).toBeCloseTo(1.72369, 4);
    expect(formatPressure(25, 'us')).toBe('25.0 PSI');
    expect(formatPressure(25, 'metric')).toBe('1.72 bar');
    expect(formatVolumeGallons(10, 'us')).toBe('10.0 gal');
    expect(formatVolumeGallons(10, 'metric')).toBe('37.9 L');
    expect(formatDepthInches(1, 'us')).toBe('1.00 in');
    expect(formatDepthInches(1, 'metric')).toBe('25 mm');
    expect(formatPrecipRate(0.8, 'us')).toBe('0.80 in/hr');
    expect(formatPrecipRate(0.8, 'metric')).toBe('20.3 mm/hr');
  });

  it('converts and formats soil volume and wet weight', () => {
    expect(cuFtToLiters(1)).toBeCloseTo(28.3168, 3);
    expect(formatVolumeSoil(28.5, 'us')).toBe('28.5 cu ft');
    expect(formatVolumeSoil(28.5, 'metric')).toBe('807 L');
    expect(formatWeightLbs(998, 'us')).toBe('998 lbs');
    expect(formatWeightLbs(998, 'metric')).toBe('453 kg');
  });

  it('formats area, bulk soil volume, bag sizes, and bed dimensions in US and Metric', () => {
    expect(formatAreaSqFt(32, 'us')).toBe('32 sq ft');
    expect(formatAreaSqFt(35.06, 'us')).toBe('35.06 sq ft');
    expect(formatAreaSqFt(32, 'metric')).toBe('3.0 m²');

    expect(formatBulkSoilVolume(27, 'us')).toBe('1 cu yd');
    expect(formatBulkSoilVolume(40.5, 'us')).toBe('1.5 cu yd');
    expect(formatBulkSoilVolume(27, 'metric')).toBe('0.76 m³');

    expect(formatBagSize(1.5, 'us')).toBe('1.5 cu ft');
    expect(formatBagSize(1.5, 'metric')).toBe('42 L');
    expect(formatBagSize(2.0, 'metric')).toBe('57 L');

    expect(formatBedDims(4, 8, 'us')).toBe(`4' × 8'`);
    expect(formatBedDims(4, 8, 'metric')).toBe('122 × 244 cm');
  });
});
