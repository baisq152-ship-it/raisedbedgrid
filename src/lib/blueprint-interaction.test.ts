import { describe, expect, it } from 'vitest';
import { calculateDripGrid } from '../core/drip-grid';
import {
  BLUEPRINT_VIEW_H,
  BLUEPRINT_VIEW_W,
  computeBlueprintLayout,
  computeDraggedFeetValue,
  formatEditableFeetValue,
  formatEditableInchesValue,
  getDripDimensionBounds,
  parseEditableFeetInput,
  parseEditableInchesInput,
} from './blueprint-interaction';

describe('blueprint-interaction geometry and layout', () => {
  it('computes exact layout handles for rectangle, l-shape, and u-shape beds', () => {
    const rect = calculateDripGrid({
      bedShape: 'rectangle',
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });
    const rectLayout = computeBlueprintLayout(rect);
    expect(rectLayout.bedPxW).toBeGreaterThan(0);
    expect(rectLayout.bedPxH).toBeGreaterThan(0);
    expect(rectLayout.pxPerIn).toBeGreaterThan(0);
    expect(rectLayout.rightEdgeHandle.x).toBeCloseTo(rectLayout.bedX + rectLayout.bedPxW, 4);
    expect(rectLayout.bottomEdgeHandle.y).toBeCloseTo(rectLayout.bedY + rectLayout.bedPxH, 4);
    expect(rectLayout.armLabelAnchor).toBeNull();
    expect(rectLayout.armEdgeHandle).toBeNull();

    for (const shape of ['l-shape', 'u-shape'] as const) {
      const custom = calculateDripGrid({
        bedShape: shape,
        lengthFt: 8,
        widthFt: 8,
        armWidthFt: shape === 'l-shape' ? 3 : 2.5,
        heightIn: 12,
        soilType: 'loam',
        emitterSpacingIn: 12,
        emitterFlowGph: 0.5,
      });
      const layout = computeBlueprintLayout(custom);
      expect(layout.armLabelAnchor).not.toBeNull();
      expect(layout.armEdgeHandle).not.toBeNull();
      expect(layout.armLabelAnchor!.x).toBeGreaterThan(0);
      expect(layout.armLabelAnchor!.x).toBeLessThan(BLUEPRINT_VIEW_W);
      expect(layout.armLabelAnchor!.y).toBeGreaterThan(0);
      expect(layout.armLabelAnchor!.y).toBeLessThan(BLUEPRINT_VIEW_H);
      expect(layout.armEdgeHandle!.x).toBeGreaterThan(0);
      expect(layout.armEdgeHandle!.x).toBeLessThan(BLUEPRINT_VIEW_W);
    }
  });
});

describe('getDripDimensionBounds', () => {
  it('returns valid bounds for rectangle, l-shape, and u-shape', () => {
    expect(getDripDimensionBounds('rectangle', 8, 4)).toEqual({
      minLen: 2,
      maxLen: 24,
      minWid: 1.5,
      maxWid: 8,
      minArm: 1.5,
      maxArm: 1.5,
    });

    expect(getDripDimensionBounds('l-shape', 8, 8)).toEqual({
      minLen: 4,
      maxLen: 24,
      minWid: 4,
      maxWid: 16,
      minArm: 1.5,
      maxArm: 4.5,
    });

    expect(getDripDimensionBounds('u-shape', 8, 8)).toEqual({
      minLen: 6,
      maxLen: 24,
      minWid: 4,
      maxWid: 16,
      minArm: 1.5,
      maxArm: 3,
    });
  });
});

describe('editable dimension formatting and parsing', () => {
  it('formats and parses feet in US and cm in Metric with clamping', () => {
    expect(formatEditableFeetValue(8, 'us')).toBe('8');
    expect(formatEditableFeetValue(6.5, 'us')).toBe('6.5');
    expect(parseEditableFeetInput('7.5', 'us', 2, 24)).toBe(7.5);
    expect(parseEditableFeetInput('99', 'us', 2, 24)).toBe(24);
    expect(parseEditableFeetInput('0.5', 'us', 2, 24)).toBe(2);
    expect(parseEditableFeetInput('', 'us', 2, 24)).toBeNull();
    expect(parseEditableFeetInput('abc', 'us', 2, 24)).toBeNull();
    expect(parseEditableFeetInput('-3', 'us', 2, 24)).toBeNull();
    expect(parseEditableFeetInput('0', 'us', 2, 24)).toBeNull();

    expect(formatEditableFeetValue(8, 'metric')).toBe('244');
    const parsed250 = parseEditableFeetInput('250', 'metric', 2, 24);
    expect(parsed250).toBe(8.2);
    expect(formatEditableFeetValue(parsed250!, 'metric')).toBe('250');
    expect(parseEditableFeetInput('1000', 'metric', 2, 24)).toBe(24);
  });

  it('formats and parses inches in US and cm in Metric with clamping', () => {
    expect(formatEditableInchesValue(12, 'us')).toBe('12');
    expect(parseEditableInchesInput('17', 'us', 6, 36)).toBe(17);
    expect(parseEditableInchesInput('4', 'us', 6, 36)).toBe(6);
    expect(parseEditableInchesInput('50', 'us', 6, 36)).toBe(36);
    expect(parseEditableInchesInput('abc', 'us', 6, 36)).toBeNull();

    expect(formatEditableInchesValue(12, 'metric')).toBe('30');
    expect(parseEditableInchesInput('45', 'metric', 6, 36)).toBe(18);
    expect(parseEditableInchesInput('200', 'metric', 6, 36)).toBe(36);
  });
});

describe('computeDraggedFeetValue', () => {
  it('snaps to 0.5 ft steps, clamps to bounds, and handles invalid scale safely', () => {
    expect(computeDraggedFeetValue(8, 100, 50, 2, 24, 0.5)).toBe(10);
    expect(computeDraggedFeetValue(8, 30, 50, 2, 24, 0.5)).toBe(8.5);
    expect(computeDraggedFeetValue(8, 2000, 50, 2, 24, 0.5)).toBe(24);
    expect(computeDraggedFeetValue(8, -2000, 50, 2, 24, 0.5)).toBe(2);
    expect(computeDraggedFeetValue(8, 100, 0, 2, 24, 0.5)).toBe(8);
    expect(computeDraggedFeetValue(8, 100, -10, 2, 24, 0.5)).toBe(8);
  });
});
