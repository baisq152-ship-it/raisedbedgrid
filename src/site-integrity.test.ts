// @ts-expect-error @types/node is not installed in devDependencies
import fs from 'node:fs';
// @ts-expect-error @types/node is not installed in devDependencies
import path from 'node:path';
// @ts-expect-error @types/node is not installed in devDependencies
import { fileURLToPath } from 'node:url';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { calculateDripGrid } from './core/drip-grid';
import { calculateLumberCut } from './core/lumber-cut';
import { calculateRunCheck } from './core/run-check';
import { calculateSoilMix } from './core/soil-mix';
import { buildSquareFootPreset, calculateSquareFootPlan } from './core/square-foot';
import { evaluateSoilRunoff, SOIL_SOAK_MINUTES, type SoilType } from './core/standards';
import { calculateZoneRuntime } from './core/zone-runtime';

import { PARTS_CATALOG, type PartId } from './data/parts-catalog';
import { PLANS_HUB_META, PRESET_PLANS } from './data/preset-plans';
import { STATIC_ROUTES, TOOL_ROUTES } from './data/routes';
import {
  buildCrossToolLinks,
  parseDripGridParams,
  parseLumberCutParams,
  parseRunCheckParams,
  parseSoilMixParams,
  parseSquareFootParams,
  parseZoneRuntimeParams,
  type CrossToolContext,
} from './lib/tool-params';
import type { UnitSystem } from './lib/unit-store';
import { GET as getSitemap } from './pages/sitemap.xml';

import BlueprintInteractiveOverlay from './components/BlueprintInteractiveOverlay';
import BlueprintSvg from './components/BlueprintSvg';
import DripGridPlanner from './components/DripGridPlanner';
import LumberCutSvg from './components/LumberCutSvg';
import LumberCutWorkbench from './components/LumberCutWorkbench';
import RunCheckSvg from './components/RunCheckSvg';
import RunCheckWorkbench from './components/RunCheckWorkbench';
import SoilMixSvg from './components/SoilMixSvg';
import SoilMixWorkbench from './components/SoilMixWorkbench';
import SquareFootSvg from './components/SquareFootSvg';
import SquareFootWorkbench from './components/SquareFootWorkbench';
import ZoneRuntimeSvg from './components/ZoneRuntimeSvg';
import ZoneRuntimeWorkbench from './components/ZoneRuntimeWorkbench';

const SRC_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SRC_DIR, '..');

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

function assertCleanRender(html: string, label: string) {
  expect(html.length, `${label} rendered empty`).toBeGreaterThan(20);
  expect(html, `${label} contains NaN`).not.toMatch(/\bNaN\b/);
  expect(html, `${label} contains Infinity`).not.toMatch(/\bInfinity\b/);
  expect(html, `${label} contains undefined`).not.toContain('undefined');
  expect(html, `${label} contains [object Object]`).not.toContain('[object Object]');
}

describe('evaluateSoilRunoff agronomic boundaries and invariants', () => {
  it('returns mitigation="none" when application rate is at or below soil intake rate', () => {
    const cases: [SoilType, number][] = [
      ['sand', 2.0],
      ['sand', 1.2],
      ['loam', 0.8],
      ['loam', 0.5],
      ['clay', 0.35],
      ['clay', 0.2],
    ];
    for (const [soil, rate] of cases) {
      const res = evaluateSoilRunoff(rate, soil, 20);
      expect(res.exceedsSoilIntake).toBe(false);
      expect(res.mitigation).toBe('none');
      expect(res.timeToRunoffMinutes).toBeNull();
      expect(res.cycleCount).toBe(1);
    }
  });

  it('returns mitigation="none" when short session fits within transient surface storage', () => {
    // Loam intake = 0.8, storage = 0.12 in. At 1.4 in/hr, ponding time = 0.12 / 0.6 * 60 = 12 min
    const res = evaluateSoilRunoff(1.4, 'loam', 10);
    expect(res.exceedsSoilIntake).toBe(false);
    expect(res.mitigation).toBe('none');
    expect(res.timeToRunoffMinutes).toBeCloseTo(12, 1);
  });

  it('returns practical cycle-soak when session exceeds ponding time within 3-min & 4-cycle bounds', () => {
    // Loam at 1.4 in/hr ponds at 12 min; a 24-min session splits cleanly into 2 x 12 min cycles
    const res = evaluateSoilRunoff(1.4, 'loam', 24);
    expect(res.exceedsSoilIntake).toBe(true);
    expect(res.mitigation).toBe('cycle-soak');
    expect(res.cycleCount).toBeGreaterThanOrEqual(2);
    expect(res.cycleCount).toBeLessThanOrEqual(4);
    expect(res.minutesPerCycle).toBeGreaterThanOrEqual(3);
    expect(res.soakMinutesBetweenCycles).toBe(SOIL_SOAK_MINUTES.loam);
  });

  it('returns mitigation="reduce-rate" when ponding occurs under 3 min or needs >4 cycles', () => {
    // Clay intake = 0.35, storage = 0.08 in. At 3.0 in/hr, ponding time = 0.08 / 2.65 * 60 ~= 1.8 min (< 3 min)
    const fast = evaluateSoilRunoff(3.0, 'clay', 15);
    expect(fast.exceedsSoilIntake).toBe(true);
    expect(fast.mitigation).toBe('reduce-rate');
    expect(fast.cycleCount).toBe(1);

    // Many cycles (> 4)
    const longSession = evaluateSoilRunoff(1.4, 'loam', 70);
    expect(longSession.exceedsSoilIntake).toBe(true);
    expect(longSession.mitigation).toBe('reduce-rate');
    expect(longSession.cycleCount).toBe(1);
  });

  it('clamps zero or negative sessionMinutes safely without NaN', () => {
    for (const badMin of [0, -10]) {
      const res = evaluateSoilRunoff(0.5, 'loam', badMin);
      expect(Number.isFinite(res.minutesPerCycle)).toBe(true);
      expect(res.minutesPerCycle).toBeGreaterThanOrEqual(1);
      expect(res.cycleCount).toBe(1);
    }
  });
});

describe('cross-tool handoff e2e invariant matrix (16 presets x US/Metric)', () => {
  const validToolPaths = new Set(TOOL_ROUTES.map((r) => r.href));

  it('produces valid URLs, parsed params, and consistent engine outputs across all 16 presets and both unit systems', () => {
    const units: UnitSystem[] = ['us', 'metric'];

    for (const plan of PRESET_PLANS) {
      for (const unit of units) {
        let ctx: CrossToolContext;
        if (plan.toolType === 'drip-grid') {
          const res = calculateDripGrid(plan.initialInput);
          ctx = {
            currentTool: 'drip-grid',
            unit,
            bedShape: res.bedShape,
            lengthFt: plan.initialInput.lengthFt,
            widthFt: plan.initialInput.widthFt,
            heightIn: plan.initialInput.heightIn,
            wallThicknessIn: res.wallThicknessIn,
            cornerStyle: res.wallThicknessIn <= 0.25 ? 'rounded' : 'square',
            interiorAreaSqFt: res.interiorAreaSqFt,
            soilType: plan.initialInput.soilType,
            emitterSpacingIn: plan.initialInput.emitterSpacingIn,
            emitterFlowGph: plan.initialInput.emitterFlowGph,
            lateralRunLengthFt: res.lateralRunLengthFt,
          };
        } else if (plan.toolType === 'lumber-cut') {
          const res = calculateLumberCut(plan.initialInput, unit);
          ctx = {
            currentTool: 'lumber-cut',
            unit,
            lengthFt: plan.initialInput.lengthFt,
            widthFt: plan.initialInput.widthFt,
            heightIn: Math.round(res.finishedHeightIn),
            lateralRunLengthFt: plan.initialInput.lengthFt,
          };
        } else {
          const res = calculateSoilMix(plan.initialInput);
          ctx = {
            currentTool: 'soil-mix',
            unit,
            lengthFt: plan.initialInput.lengthFt,
            widthFt: plan.initialInput.widthFt,
            heightIn: plan.initialInput.heightIn,
            wallThicknessIn: plan.initialInput.wallThicknessIn,
            cornerStyle: plan.initialInput.cornerStyle,
            lateralRunLengthFt: plan.initialInput.lengthFt,
          };
        }

        const links = buildCrossToolLinks(ctx);
        expect(links).toHaveLength(5);

        for (const link of links) {
          expect(link.id).not.toBe(ctx.currentTool);
          const url = new URL(link.href, 'https://raisedbedgrid.com');
          expect(validToolPaths.has(url.pathname)).toBe(true);

          if (unit === 'metric') {
            expect(url.searchParams.get('unit')).toBe('metric');
            expect(link.subtitle).not.toContain(`' × `);
            expect(link.subtitle).not.toContain('sq ft');
            expect(link.subtitle).not.toContain(' ft ');
          }

          if (link.id === 'drip-grid') {
            const parsed = parseDripGridParams(url.searchParams);
            const res = calculateDripGrid({
              bedShape: 'rectangle',
              lengthFt: 8,
              widthFt: 4,
              heightIn: 12,
              soilType: 'loam',
              emitterSpacingIn: 12,
              emitterFlowGph: 0.5,
              ...parsed.patch,
            });
            expect(res.rowCount).toBeGreaterThanOrEqual(1);
            expect(res.totalEmitters).toBeGreaterThanOrEqual(1);
            expect(res.wettingCoveragePct).toBeGreaterThanOrEqual(0);
            expect(res.wettingCoveragePct).toBeLessThanOrEqual(100);
            if (res.bedShape === 'rectangle') {
              expect(res.input.widthFt).toBeLessThanOrEqual(8);
            } else {
              expect(res.input.widthFt).toBeLessThanOrEqual(16);
            }
            const bomSum = res.bom.reduce((s, b) => {
              expect(b.partId in PARTS_CATALOG).toBe(true);
              return s + b.lineTotalUsd;
            }, 0);
            expect(bomSum).toBeCloseTo(res.estimatedCostUsd, 1);
          } else if (link.id === 'run-check') {
            const parsed = parseRunCheckParams(url.searchParams);
            const res = calculateRunCheck({
              totalRunLengthFt: 24,
              emitterSpacingIn: 12,
              emitterFlowGph: 0.5,
              feedTopology: 'end-feed',
              inletPressurePsi: 25,
              elevationChangeFt: 0,
              emitterType: 'non-pc',
              ...parsed.patch,
            });
            expect(res.headPressurePsi).toBeGreaterThan(0);
            expect(Number.isFinite(res.tailPressurePsi)).toBe(true);
            expect(res.maxSafeLengthFt).toBeGreaterThan(0);
            const bomSum = res.bom.reduce((s, b) => {
              expect(b.partId in PARTS_CATALOG).toBe(true);
              return s + b.lineTotalUsd;
            }, 0);
            expect(bomSum).toBeCloseTo(res.estimatedCostUsd, 1);
          } else if (link.id === 'zone-gph') {
            const parsed = parseZoneRuntimeParams(url.searchParams);
            const res = calculateZoneRuntime({
              spigotGpm: 5.0,
              mainlineSizeIn: 0.5,
              weeklyTargetInches: 1.0,
              wateringDaysPerWeek: 4,
              beds: parsed.patch.beds ?? [
                {
                  id: 'b1',
                  name: 'Bed 1',
                  lengthFt: 8,
                  widthFt: 4,
                  soilType: 'loam',
                  emitterSpacingIn: 12,
                  emitterFlowGph: 0.5,
                },
              ],
              ...parsed.patch,
            });
            expect(res.beds.length).toBeGreaterThanOrEqual(1);
            expect(res.totalZoneFlowGph).toBeGreaterThan(0);
            expect(res.zoneMinutesPerSession).toBeGreaterThanOrEqual(1);
            const bomSum = res.bom.reduce((s, b) => {
              expect(b.partId in PARTS_CATALOG).toBe(true);
              return s + b.lineTotalUsd;
            }, 0);
            expect(bomSum).toBeCloseTo(res.estimatedCostUsd, 1);
          } else if (link.id === 'square-foot') {
            const parsed = parseSquareFootParams(url.searchParams);
            const l = parsed.patch.lengthFt ?? 8;
            const w = parsed.patch.widthFt ?? 4;
            const res = calculateSquareFootPlan({
              lengthFt: l,
              widthFt: w,
              soilType: parsed.patch.soilType ?? 'loam',
              dripSpacingIn: parsed.patch.dripSpacingIn ?? 12,
              emitterFlowGph: 0.5,
              squares: parsed.patch.squares ?? buildSquareFootPreset(l, w, 'classic-kitchen'),
            });
            expect(res.totalSquares).toBe(res.cols * res.rows);
            expect(res.plantWettingPct).toBeGreaterThanOrEqual(0);
            expect(res.plantWettingPct).toBeLessThanOrEqual(100);
          } else if (link.id === 'lumber-cut') {
            const parsed = parseLumberCutParams(url.searchParams);
            const res = calculateLumberCut(
              {
                lengthFt: 8,
                widthFt: 4,
                boardProfile: '2x6',
                tiers: 2,
                joinery: 'butt-joint',
                stockLengthFt: 8,
                kerfIn: 0.125,
                woodSpecies: 'cedar',
                ...parsed.patch,
              },
              unit
            );
            expect(res.stockBoards.length).toBeGreaterThanOrEqual(1);
            expect(res.materialEfficiencyPct).toBeGreaterThan(0);
            expect(res.materialEfficiencyPct).toBeLessThanOrEqual(100);
            for (const board of res.stockBoards) {
              expect(board.usedIn).toBeLessThanOrEqual(board.stockLengthIn + 0.01);
            }
            expect(res.estimatedCostUsd).toBeGreaterThan(0);
          } else if (link.id === 'soil-mix') {
            const parsed = parseSoilMixParams(url.searchParams);
            const res = calculateSoilMix({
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
              ...parsed.patch,
            });
            expect(res.usableSoilDepthIn).toBeGreaterThanOrEqual(2);
            expect(res.input.bottomFillerIn).toBeLessThanOrEqual(
              Math.max(0, res.input.heightIn - res.input.topHeadspaceIn - 2) + 0.05
            );
            const maxInteriorCuFt =
              ((res.interiorLengthIn * res.interiorWidthIn * res.input.heightIn) / 1728) *
              res.input.bedCount;
            expect(res.fillerVolumeCuFt + res.rawVolumePerBedCuFt * res.input.bedCount).toBeLessThanOrEqual(
              maxInteriorCuFt + 0.1
            );
            expect(res.retailBagCount).toBeGreaterThanOrEqual(1);
          }
        }
      }
    }
  });
});

describe('SSR smoke and Metric unit-leak guards for all SVG and Workbench components', () => {
  it('renders all 6 SVG components cleanly in US and Metric without unit leaks', () => {
    const dripShapes = [
      calculateDripGrid({
        bedShape: 'rectangle',
        lengthFt: 8,
        widthFt: 4,
        heightIn: 12,
        soilType: 'loam',
        emitterSpacingIn: 12,
        emitterFlowGph: 0.5,
      }),
      calculateDripGrid({
        bedShape: 'l-shape',
        lengthFt: 8,
        widthFt: 8,
        armWidthFt: 3,
        heightIn: 12,
        soilType: 'loam',
        emitterSpacingIn: 12,
        emitterFlowGph: 0.5,
      }),
      calculateDripGrid({
        bedShape: 'u-shape',
        lengthFt: 8,
        widthFt: 8,
        armWidthFt: 2.5,
        heightIn: 12,
        soilType: 'loam',
        emitterSpacingIn: 12,
        emitterFlowGph: 0.5,
      }),
    ];

    const runCheckRes = calculateRunCheck({
      totalRunLengthFt: 24,
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
      feedTopology: 'end-feed',
      inletPressurePsi: 25,
      elevationChangeFt: 0,
      emitterType: 'non-pc',
    });

    const zoneRes = calculateZoneRuntime({
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [
        {
          id: 'b1',
          name: 'Tomato Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'loam',
          emitterSpacingIn: 12,
          emitterFlowGph: 0.5,
        },
      ],
    });

    const sfRes = calculateSquareFootPlan({
      lengthFt: 8,
      widthFt: 4,
      soilType: 'loam',
      dripSpacingIn: 12,
      emitterFlowGph: 0.5,
      squares: buildSquareFootPreset(8, 4, 'classic-kitchen'),
    });

    const soilRes = calculateSoilMix({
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

    for (const unit of ['us', 'metric'] as UnitSystem[]) {
      for (const drip of dripShapes) {
        const html = renderToStaticMarkup(createElement(BlueprintSvg, { result: drip, unit }));
        expect(html).toContain('<svg');
        assertCleanRender(html, `BlueprintSvg-${drip.bedShape}-${unit}`);
        if (unit === 'metric') {
          expect(html).toContain('cm');
          expect(html).toContain('L/h');
          expect(html).not.toContain('GPH');
          expect(html).not.toContain('PSI');
        }
      }

      const runHtml = renderToStaticMarkup(createElement(RunCheckSvg, { result: runCheckRes, unit }));
      expect(runHtml).toContain('<svg');
      assertCleanRender(runHtml, `RunCheckSvg-${unit}`);
      if (unit === 'metric') {
        expect(runHtml).toContain('bar');
        expect(runHtml).toContain('L/h');
        expect(runHtml).not.toContain('PSI');
        expect(runHtml).not.toContain('GPH');
      }

      const zoneHtml = renderToStaticMarkup(createElement(ZoneRuntimeSvg, { result: zoneRes, unit }));
      expect(zoneHtml).toContain('<svg');
      assertCleanRender(zoneHtml, `ZoneRuntimeSvg-${unit}`);
      if (unit === 'metric') {
        expect(zoneHtml).toContain('L/h');
        expect(zoneHtml).toContain('L');
        expect(zoneHtml).not.toContain('GPH');
        expect(zoneHtml).not.toContain('GPM');
        expect(zoneHtml).not.toContain('PSI');
      }

      const sfHtml = renderToStaticMarkup(createElement(SquareFootSvg, { result: sfRes, unit }));
      expect(sfHtml).toContain('<svg');
      assertCleanRender(sfHtml, `SquareFootSvg-${unit}`);
      if (unit === 'metric') {
        expect(sfHtml).toContain('cm');
        expect(sfHtml).toContain('L/h');
        expect(sfHtml).not.toContain('GPH');
      }

      const lumberRes = calculateLumberCut(
        {
          lengthFt: 8,
          widthFt: 4,
          boardProfile: '2x6',
          tiers: 2,
          joinery: 'butt-joint',
          stockLengthFt: 8,
          kerfIn: 0.125,
          woodSpecies: 'cedar',
        },
        unit
      );
      const lumberHtml = renderToStaticMarkup(
        createElement(LumberCutSvg, { result: lumberRes, unit })
      );
      expect(lumberHtml).toContain('<svg');
      assertCleanRender(lumberHtml, `LumberCutSvg-${unit}`);
      if (unit === 'metric') {
        expect(lumberHtml).toMatch(/cm|\bm\b/);
        expect(lumberHtml).not.toContain(' ft');
      }

      const soilHtml = renderToStaticMarkup(createElement(SoilMixSvg, { result: soilRes, unit }));
      expect(soilHtml).toContain('<svg');
      assertCleanRender(soilHtml, `SoilMixSvg-${unit}`);
      if (unit === 'metric') {
        expect(soilHtml).toContain('m³');
        expect(soilHtml).toContain('L');
        expect(soilHtml).toContain('kg');
        expect(soilHtml).not.toContain('cu yd');
        expect(soilHtml).not.toContain('yd³');
        expect(soilHtml).not.toContain('cu ft');
        expect(soilHtml).not.toContain('lbs');
      }
    }
  });

  it('renders all 6 Workbench components cleanly including zero-filler SoilMix and Zone BOM', () => {
    const dripHtml = renderToStaticMarkup(createElement(DripGridPlanner));
    assertCleanRender(dripHtml, 'DripGridPlanner');
    expect(dripHtml).toContain('Hardware Store Bill of Materials');
    expect(dripHtml).toContain('data-testid="blueprint-interactive-overlay"');
    expect(dripHtml).toContain('data-testid="blueprint-drag-length"');
    expect(dripHtml).toContain('data-testid="blueprint-drag-width"');
    expect(dripHtml).toContain('data-testid="blueprint-edit-length"');
    expect(dripHtml).toContain('data-testid="blueprint-edit-width"');
    expect(dripHtml).toContain('data-testid="sidebar-edit-length"');

    const runHtml = renderToStaticMarkup(createElement(RunCheckWorkbench));
    assertCleanRender(runHtml, 'RunCheckWorkbench');

    const zoneHtml = renderToStaticMarkup(createElement(ZoneRuntimeWorkbench));
    assertCleanRender(zoneHtml, 'ZoneRuntimeWorkbench');
    expect(zoneHtml).toContain('Zone Headworks');
    expect(zoneHtml).toContain('value="18-0.5"');

    const sfHtml = renderToStaticMarkup(createElement(SquareFootWorkbench));
    assertCleanRender(sfHtml, 'SquareFootWorkbench');

    const lumberHtml = renderToStaticMarkup(createElement(LumberCutWorkbench));
    assertCleanRender(lumberHtml, 'LumberCutWorkbench');
    expect(lumberHtml).toContain('Lumberyard Shopping');

    const soilShallowHtml = renderToStaticMarkup(
      createElement(SoilMixWorkbench as ComponentType<Record<string, unknown>>, {
        initialInput: { heightIn: 6, topHeadspaceIn: 4, bottomFillerIn: 16 },
      })
    );
    assertCleanRender(soilShallowHtml, 'SoilMixWorkbench-shallow');
    expect(soilShallowHtml).not.toContain('NaN%');
  });

  it('renders BlueprintInteractiveOverlay without any <svg> tags to keep PNG export clean', () => {
    const noop = () => {};
    const shapes = [
      calculateDripGrid({
        bedShape: 'rectangle',
        lengthFt: 8,
        widthFt: 4,
        heightIn: 12,
        soilType: 'loam',
        emitterSpacingIn: 12,
        emitterFlowGph: 0.5,
      }),
      calculateDripGrid({
        bedShape: 'l-shape',
        lengthFt: 8,
        widthFt: 8,
        armWidthFt: 3,
        heightIn: 12,
        soilType: 'loam',
        emitterSpacingIn: 12,
        emitterFlowGph: 0.5,
      }),
      calculateDripGrid({
        bedShape: 'u-shape',
        lengthFt: 8,
        widthFt: 8,
        armWidthFt: 2.5,
        heightIn: 12,
        soilType: 'loam',
        emitterSpacingIn: 12,
        emitterFlowGph: 0.5,
      }),
    ];

    for (const unit of ['us', 'metric'] as UnitSystem[]) {
      for (const res of shapes) {
        const html = renderToStaticMarkup(
          createElement(BlueprintInteractiveOverlay, {
            result: res,
            unit,
            onChangeLength: noop,
            onChangeWidth: noop,
            onChangeArmWidth: noop,
          })
        );
        assertCleanRender(html, `BlueprintInteractiveOverlay-${res.bedShape}-${unit}`);
        expect(html).not.toContain('<svg');
        expect(html).toContain('data-testid="blueprint-drag-length"');
        expect(html).toContain('data-testid="blueprint-drag-width"');
        if (res.bedShape === 'rectangle') {
          expect(html).not.toContain('data-testid="blueprint-drag-arm"');
          expect(html).not.toContain('data-testid="blueprint-edit-arm"');
        } else {
          expect(html).toContain('data-testid="blueprint-drag-arm"');
          expect(html).toContain('data-testid="blueprint-edit-arm"');
        }
      }
    }
  });
});

describe('static site infrastructure, privacy, route, and catalog integrity guards', () => {
  it('enforces Cloudflare Pages security, noindex preview, and immutable asset headers', () => {
    const headersPath = path.join(ROOT_DIR, 'public', '_headers');
    const content = fs.readFileSync(headersPath, 'utf8');

    expect(content).toContain('https://raisedbedgrid.pages.dev/*');
    expect(content).toContain('X-Robots-Tag: noindex');
    expect(content).toContain('X-Content-Type-Options: nosniff');
    expect(content).toContain('Referrer-Policy: strict-origin-when-cross-origin');
    expect(content).toContain('X-Frame-Options: DENY');
    expect(content).toContain('Permissions-Policy:');
    expect(content).toContain('/_astro/*');
    expect(content).toContain('Cache-Control: public, max-age=31536000, immutable');
  });

  it('contains zero third-party font or analytics trackers in layouts and pages', () => {
    const layoutAndPageFiles = [
      ...walkFiles(path.join(SRC_DIR, 'layouts')),
      ...walkFiles(path.join(SRC_DIR, 'pages')),
    ];
    const forbidden = [
      'fonts.googleapis.com',
      'fonts.gstatic.com',
      'googletagmanager.com',
      'google-analytics.com',
      'clarity.ms',
      'plausible.io',
    ];
    for (const file of layoutAndPageFiles) {
      const text = fs.readFileSync(file, 'utf8');
      for (const domain of forbidden) {
        expect(text, `${file} must not reference ${domain}`).not.toContain(domain);
      }
    }
  });

  it('ships a noindex 404 page and valid sitemap excluding 404', async () => {
    const notFoundPath = path.join(SRC_DIR, 'pages', '404.astro');
    expect(fs.existsSync(notFoundPath)).toBe(true);
    const notFoundSrc = fs.readFileSync(notFoundPath, 'utf8');
    expect(notFoundSrc).toContain('noindex={true}');

    const response = await getSitemap({
      site: new URL('https://raisedbedgrid.com'),
    } as Parameters<typeof getSitemap>[0]);
    expect(response.status).toBe(200);
    const xml = await response.text();
    expect(xml).toContain('<urlset');
    expect(xml).not.toContain('/404');

    for (const route of [...TOOL_ROUTES, ...STATIC_ROUTES]) {
      expect(xml).toContain(`<loc>https://raisedbedgrid.com${route.href}</loc>`);
    }
    expect(xml).toContain(`<loc>https://raisedbedgrid.com${PLANS_HUB_META.href}</loc>`);
    for (const plan of PRESET_PLANS) {
      expect(xml).toContain(`<loc>https://raisedbedgrid.com${plan.href}</loc>`);
    }
  });

  it('maps every route in TOOL_ROUTES and STATIC_ROUTES to an existing Astro page', () => {
    for (const route of [...TOOL_ROUTES, ...STATIC_ROUTES]) {
      const rel = route.href === '/' ? 'index.astro' : path.join(route.href.replace(/^\/|\/$/g, ''), 'index.astro');
      const full = path.join(SRC_DIR, 'pages', rel);
      expect(fs.existsSync(full), `Missing page file for route ${route.href}: ${full}`).toBe(true);
    }
  });

  it('ensures every PARTS_CATALOG entry is referenced in src/core/ (zero dead catalog items)', () => {
    const coreFiles = walkFiles(path.join(SRC_DIR, 'core')).filter(
      (f) => f.endsWith('.ts') && !f.endsWith('.test.ts')
    );
    const coreCorpus = coreFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

    for (const partId of Object.keys(PARTS_CATALOG) as PartId[]) {
      expect(
        coreCorpus.includes(`'${partId}'`) || coreCorpus.includes(`"${partId}"`),
        `Unused PARTS_CATALOG entry: ${partId}`
      ).toBe(true);
    }
  });
});
