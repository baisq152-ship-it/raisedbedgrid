import { describe, expect, it } from 'vitest';
import {
  buildBlueprintFilename,
  buildStandaloneBlueprintSvg,
  parseSvgViewBox,
} from './export-blueprint-png';

describe('export-blueprint-png helpers', () => {
  it('parses valid viewBox dimensions and falls back safely on invalid input', () => {
    expect(parseSvgViewBox('0 0 920 560')).toEqual({ width: 920, height: 560 });
    expect(parseSvgViewBox('0, 0, 800, 480')).toEqual({ width: 800, height: 480 });
    expect(parseSvgViewBox(null)).toEqual({ width: 920, height: 560 });
    expect(parseSvgViewBox('invalid')).toEqual({ width: 920, height: 560 });
    expect(parseSvgViewBox('0 0 0 560')).toEqual({ width: 920, height: 560 });
  });

  it('builds sanitized kebab-case PNG filenames', () => {
    expect(buildBlueprintFilename('drip-grid', "4'x8'-loam")).toBe(
      'raisedbedgrid-drip-grid-4-x8-loam.png'
    );
    expect(buildBlueprintFilename('Lumber Cut', '4x8 2x6')).toBe(
      'raisedbedgrid-lumber-cut-4x8-2x6.png'
    );
    expect(buildBlueprintFilename('soil-mix', '')).toBe('raisedbedgrid-soil-mix.png');
  });

  it('injects xmlns, explicit size, and standalone font styles into SVG markup', () => {
    const raw = '<svg viewBox="0 0 920 560" class="w-full"><text class="font-mono-num">8 ft</text></svg>';
    const standalone = buildStandaloneBlueprintSvg(raw, 920, 560);
    expect(standalone).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(standalone).toContain('width="920" height="560"');
    expect(standalone).toContain('<style>');
    expect(standalone).toContain('.font-mono-num');
    expect(standalone).toContain('<text class="font-mono-num">8 ft</text>');
  });
});
