import { describe, expect, it } from 'vitest';
import { calculateDripGrid } from '../core/drip-grid';
import { calculateSoilMix } from '../core/soil-mix';
import {
  buildCrossToolLinks,
  computeEquivalentRectForArea,
  inferLumberHeightSpec,
  parseDripGridParams,
  parseLumberCutParams,
  parseRunCheckParams,
  parseSoilMixParams,
  parseSquareFootParams,
  parseZoneRuntimeParams,
  serializeDripGridParams,
  serializeLumberCutParams,
  serializeRunCheckParams,
  serializeSoilMixParams,
  serializeSquareFootParams,
  serializeZoneRuntimeParams,
} from './tool-params';

describe('tool-params round-trip serialization', () => {
  it('round-trips DripGrid params including shape and unit=metric', () => {
    const input = {
      bedShape: 'l-shape' as const,
      lengthFt: 10,
      widthFt: 8,
      armWidthFt: 3,
      heightIn: 18,
      soilType: 'clay' as const,
      emitterSpacingIn: 9 as const,
      emitterFlowGph: 1.0 as const,
    };
    const qs = serializeDripGridParams(input, 'metric');
    expect(qs.get('unit')).toBe('metric');
    const parsed = parseDripGridParams(qs);
    expect(parsed.hasParams).toBe(true);
    expect(parsed.unit).toBe('metric');
    expect(parsed.patch).toEqual(input);

    const usQs = serializeDripGridParams({ ...input, bedShape: 'rectangle' }, 'us');
    expect(usQs.has('unit')).toBe(false);
    expect(usQs.has('shape')).toBe(false);
  });

  it('round-trips RunCheck params', () => {
    const input = {
      totalRunLengthFt: 38,
      emitterSpacingIn: 9 as const,
      emitterFlowGph: 1.0 as const,
      feedTopology: 'center-feed' as const,
      inletPressurePsi: 28,
      elevationChangeFt: 2,
      emitterType: 'pc' as const,
    };
    const qs = serializeRunCheckParams(input, 'metric');
    const parsed = parseRunCheckParams(qs);
    expect(parsed.unit).toBe('metric');
    expect(parsed.patch).toEqual(input);
  });

  it('round-trips ZoneRuntime params and supports single-bed shortcut', () => {
    const input = {
      spigotGpm: 6.5,
      mainlineSizeIn: 0.75 as const,
      weeklyTargetInches: 1.5,
      wateringDaysPerWeek: 3,
      beds: [
        {
          id: 'b1',
          name: 'Tomatoes & Peppers',
          lengthFt: 10,
          widthFt: 4,
          soilType: 'loam' as const,
          emitterSpacingIn: 12 as const,
          emitterFlowGph: 0.5 as const,
        },
      ],
    };
    const qs = serializeZoneRuntimeParams(input, 'us');
    const parsed = parseZoneRuntimeParams(qs);
    expect(parsed.patch.spigotGpm).toBe(6.5);
    expect(parsed.patch.mainlineSizeIn).toBe(0.75);
    expect(parsed.patch.beds?.[0]?.name).toBe('Tomatoes & Peppers');

    const shortcut = parseZoneRuntimeParams('?l=11&w=3.5&soil=clay&spacing=9&flow=1&from=l-shape&origArea=35.06&unit=metric');
    expect(shortcut.unit).toBe('metric');
    expect(shortcut.fromShape).toBe('l-shape');
    expect(shortcut.origAreaSqFt).toBe(35.06);
    expect(shortcut.patch.beds?.[0]?.lengthFt).toBe(11);
    expect(shortcut.patch.beds?.[0]?.widthFt).toBe(3.5);
    expect(shortcut.patch.beds?.[0]?.name).toContain('L-Shape');
  });

  it('round-trips SquareFoot params with compact crop grid', () => {
    const squares = ['tomato', 'pepper', null, 'carrot', 'basil', 'radish', 'lettuce', 'spinach'] as const;
    const qs = serializeSquareFootParams(
      {
        lengthFt: 4,
        widthFt: 2,
        soilType: 'sand',
        dripSpacingIn: 6,
        squares: [...squares],
      },
      'metric'
    );
    const parsed = parseSquareFootParams(qs);
    expect(parsed.unit).toBe('metric');
    expect(parsed.patch.lengthFt).toBe(4);
    expect(parsed.patch.widthFt).toBe(2);
    expect(parsed.patch.soilType).toBe('sand');
    expect(parsed.patch.dripSpacingIn).toBe(6);
    expect(parsed.patch.squares).toEqual([...squares]);
  });

  it('round-trips LumberCut and SoilMix params', () => {
    const lumber = {
      lengthFt: 10,
      widthFt: 3.5,
      boardProfile: '2x8' as const,
      tiers: 3 as const,
      joinery: 'corner-post' as const,
      stockLengthFt: 10 as const,
      kerfIn: 0.125,
      woodSpecies: 'redwood' as const,
    };
    const parsedLumber = parseLumberCutParams(serializeLumberCutParams(lumber, 'us'));
    expect(parsedLumber.patch).toEqual(lumber);

    const soil = {
      lengthFt: 12,
      widthFt: 4,
      heightIn: 18,
      bedCount: 2,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 2,
      bottomFillerIn: 4,
      recipe: 'topsoil-compost' as const,
      bagSizeCuFt: 2.0 as const,
      includeSettlingBuffer: false,
    };
    const parsedSoil = parseSoilMixParams(serializeSoilMixParams(soil, 'metric'));
    expect(parsedSoil.unit).toBe('metric');
    expect(parsedSoil.patch).toEqual(soil);
  });

  it('ignores malformed or invalid query params safely', () => {
    const drip = parseDripGridParams('?l=abc&w=999&soil=lava&spacing=99&flow=5&unit=bogus');
    expect(drip.patch.lengthFt).toBeUndefined();
    expect(drip.patch.widthFt).toBe(8);
    expect(drip.patch.soilType).toBeUndefined();
    expect(drip.patch.emitterSpacingIn).toBeUndefined();
    expect(drip.unit).toBeUndefined();

    expect(parseDripGridParams('?shape=l-shape&w=999').patch.widthFt).toBe(16);
    expect(parseDripGridParams('?shape=u-shape&w=999').patch.widthFt).toBe(16);

    const sf = parseSquareFootParams('?l=4&w=2&grid=invalid!');
    expect(sf.patch.squares).toBeUndefined();
  });
});

describe('L/U-shape equivalent rectangle solver & cross-tool handoff', () => {
  it('converts 8x8 L-Shape (35.06 sq ft cavity) into an area-matched soil-mix rectangle', () => {
    const lBed = calculateDripGrid({
      bedShape: 'l-shape',
      lengthFt: 8,
      widthFt: 8,
      armWidthFt: 3,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });
    expect(lBed.interiorAreaSqFt).toBeCloseTo(35.06, 2);

    const rect = computeEquivalentRectForArea(lBed.interiorAreaSqFt, {
      minLengthFt: 2,
      maxLengthFt: 24,
      lengthStep: 1,
      minWidthFt: 1.5,
      maxWidthFt: 8,
      widthStep: 0.5,
    });
    expect(Math.abs(rect.actualInteriorAreaSqFt - lBed.interiorAreaSqFt)).toBeLessThanOrEqual(0.5);

    const soilRes = calculateSoilMix({
      lengthFt: rect.lengthFt,
      widthFt: rect.widthFt,
      heightIn: 12,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 0,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: false,
    });
    const soilAreaSqFt = (soilRes.interiorLengthIn * soilRes.interiorWidthIn) / 144;
    expect(Math.abs(soilAreaSqFt - lBed.interiorAreaSqFt)).toBeLessThanOrEqual(0.5);
  });

  it('converts 10x8 U-Shape (54.31 sq ft cavity) into an area-matched rectangle', () => {
    const uBed = calculateDripGrid({
      bedShape: 'u-shape',
      lengthFt: 10,
      widthFt: 8,
      armWidthFt: 3,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });
    expect(uBed.interiorAreaSqFt).toBeCloseTo(54.31, 2);

    const rect = computeEquivalentRectForArea(uBed.interiorAreaSqFt, {
      minLengthFt: 2,
      maxLengthFt: 24,
      lengthStep: 1,
      minWidthFt: 1.5,
      maxWidthFt: 8,
      widthStep: 0.5,
    });
    expect(Math.abs(rect.actualInteriorAreaSqFt - uBed.interiorAreaSqFt)).toBeLessThanOrEqual(0.5);
  });

  it('builds cross-tool links with L-Shape conversion metadata and unit=metric', () => {
    const links = buildCrossToolLinks({
      currentTool: 'drip-grid',
      unit: 'metric',
      bedShape: 'l-shape',
      lengthFt: 8,
      widthFt: 8,
      heightIn: 16,
      interiorAreaSqFt: 35.06,
      soilType: 'clay',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      lateralRunLengthFt: 7.75,
    });

    expect(links).toHaveLength(5);
    const soilLink = links.find((l) => l.id === 'soil-mix');
    expect(soilLink?.href).toContain('from=l-shape');
    expect(soilLink?.href).toContain('origArea=35.06');
    expect(soilLink?.href).toContain('unit=metric');

    const runLink = links.find((l) => l.id === 'run-check');
    expect(runLink?.href).toContain('run=8');
    expect(runLink?.href).toContain('unit=metric');
    expect(runLink?.href).not.toContain('from=');

    for (const link of links) {
      expect(link.subtitle).not.toContain(`' × `);
      expect(link.subtitle).not.toContain('sq ft');
      expect(link.subtitle).not.toContain(' ft ');
      expect(link.subtitle).toMatch(/cm|m²|\bm\b/);
    }

    expect(inferLumberHeightSpec(16)).toEqual({ boardProfile: '2x6', tiers: 3 });
  });

  it('round-trips 6.5ft thin-wall 0.1" rounded metal beds and propagates across links', () => {
    const metalSoil = {
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 17,
      bedCount: 1,
      wallThicknessIn: 0.1,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix' as const,
      bagSizeCuFt: 1.5 as const,
      includeSettlingBuffer: true,
      cornerStyle: 'rounded' as const,
    };
    const parsed = parseSoilMixParams(serializeSoilMixParams(metalSoil, 'us'));
    expect(parsed.patch).toEqual(metalSoil);

    const links = buildCrossToolLinks({
      currentTool: 'drip-grid',
      unit: 'us',
      bedShape: 'rectangle',
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 17,
      wallThicknessIn: 0.1,
      cornerStyle: 'rounded',
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    });
    const soilLink = links.find((l) => l.id === 'soil-mix');
    expect(soilLink?.href).toContain('l=6.5');
    expect(soilLink?.href).toContain('wall=0.1');
    expect(soilLink?.href).toContain('corner=rounded');
  });
});
