import { describe, expect, it } from 'vitest';
import { calculateDripGrid } from '../core/drip-grid';
import { calculateLumberCut } from '../core/lumber-cut';
import { calculateSoilMix } from '../core/soil-mix';
import { PLANS_HUB_META, PRESET_PLANS, getPresetPlanBySlug } from './preset-plans';

describe('preset-plans catalog', () => {
  it('contains 10 unique, valid golden-size plans with clean SEO bounds', () => {
    expect(PRESET_PLANS).toHaveLength(10);

    const slugs = new Set(PRESET_PLANS.map((p) => p.slug));
    const titles = new Set(PRESET_PLANS.map((p) => p.title));
    const descriptions = new Set(PRESET_PLANS.map((p) => p.description));

    expect(slugs.size).toBe(10);
    expect(titles.size).toBe(10);
    expect(descriptions.size).toBe(10);

    expect(PLANS_HUB_META.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    for (const plan of PRESET_PLANS) {
      expect(plan.href).toBe(`/plans/${plan.slug}/`);
      expect(plan.title.length).toBeLessThanOrEqual(65);
      expect(plan.description.length).toBeGreaterThanOrEqual(110);
      expect(plan.description.length).toBeLessThanOrEqual(160);
      expect(plan.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(plan.faqs.length).toBeGreaterThanOrEqual(4);
      expect(plan.relatedSlugs.length).toBeGreaterThanOrEqual(3);

      for (const rel of plan.relatedSlugs) {
        expect(rel).not.toBe(plan.slug);
        expect(getPresetPlanBySlug(rel)).toBeDefined();
      }
    }
  });

  it('produces valid agronomic and carpentry outputs for every preset', () => {
    const drip4x8 = calculateDripGrid(
      (getPresetPlanBySlug('4x8-drip-irrigation') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'drip-grid' }>).initialInput
    );
    expect(drip4x8.rowCount).toBe(4);
    expect(drip4x8.totalEmitters).toBe(32);
    expect(drip4x8.wettingCoveragePct).toBe(100);

    const drip4x4 = calculateDripGrid(
      (getPresetPlanBySlug('4x4-drip-irrigation') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'drip-grid' }>).initialInput
    );
    expect(drip4x4.rowCount).toBe(4);
    expect(drip4x4.totalEmitters).toBe(16);
    expect(drip4x4.wettingCoveragePct).toBe(100);

    const drip2x8 = calculateDripGrid(
      (getPresetPlanBySlug('2x8-drip-irrigation') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'drip-grid' }>).initialInput
    );
    expect(drip2x8.rowCount).toBe(2);
    expect(drip2x8.totalEmitters).toBe(16);

    const drip3x6 = calculateDripGrid(
      (getPresetPlanBySlug('3x6-drip-irrigation') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'drip-grid' }>).initialInput
    );
    expect(drip3x6.rowCount).toBe(3);
    expect(drip3x6.totalEmitters).toBe(18);

    const lumber4x8 = calculateLumberCut(
      (getPresetPlanBySlug('4x8-lumber-cut-list') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'lumber-cut' }>).initialInput
    );
    expect(lumber4x8.stockBoards.length).toBe(6);

    const lumber4x4 = calculateLumberCut(
      (getPresetPlanBySlug('4x4-lumber-cut-list') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'lumber-cut' }>).initialInput
    );
    expect(lumber4x4.stockBoards.length).toBe(4);

    const soil4x8 = calculateSoilMix(
      (getPresetPlanBySlug('4x8-soil-calculator') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'soil-mix' }>).initialInput
    );
    expect(soil4x8.totalWithSettlingCuFt).toBeGreaterThan(25);
    expect(soil4x8.retailBagCount).toBeGreaterThan(15);

    const soil4x4 = calculateSoilMix(
      (getPresetPlanBySlug('4x4-soil-calculator') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'soil-mix' }>).initialInput
    );
    expect(soil4x4.totalWithSettlingCuFt).toBeGreaterThan(10);
    expect(soil4x4.retailBagCount).toBeGreaterThan(7);

    const lShape = calculateDripGrid(
      (getPresetPlanBySlug('l-shaped-drip-irrigation') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'drip-grid' }>).initialInput
    );
    expect(lShape.bedShape).toBe('l-shape');
    expect(lShape.wettingCoveragePct).toBeGreaterThanOrEqual(95);

    const uShape = calculateDripGrid(
      (getPresetPlanBySlug('u-shaped-drip-irrigation') as Extract<(typeof PRESET_PLANS)[number], { toolType: 'drip-grid' }>).initialInput
    );
    expect(uShape.bedShape).toBe('u-shape');
    expect(uShape.walkwayWidthFt).toBe(3);
    expect(uShape.wettingCoveragePct).toBeGreaterThanOrEqual(95);
  });
});
