import { describe, expect, it } from 'vitest';
import {
  applyCustomPricesToBom,
  fromDisplayUnitPrice,
  getUnitPriceSuffix,
  resolvePartUnitPriceUsd,
  sanitizeCustomPrices,
  sanitizeUnitPrice,
  toDisplayUnitPrice,
} from './price-store';

describe('price-store helpers', () => {
  it('sanitizes valid unit prices, rejects invalid values, and clamps upper bounds', () => {
    expect(sanitizeUnitPrice(0)).toBe(0);
    expect(sanitizeUnitPrice(0.45)).toBe(0.45);
    expect(sanitizeUnitPrice('12.50')).toBe(12.5);
    expect(sanitizeUnitPrice(' 1.23456 ')).toBe(1.2346);
    expect(sanitizeUnitPrice(25000)).toBe(9999.99);

    expect(sanitizeUnitPrice('')).toBeNull();
    expect(sanitizeUnitPrice('   ')).toBeNull();
    expect(sanitizeUnitPrice('abc')).toBeNull();
    expect(sanitizeUnitPrice(-1)).toBeNull();
    expect(sanitizeUnitPrice(Number.NaN)).toBeNull();
    expect(sanitizeUnitPrice(Number.POSITIVE_INFINITY)).toBeNull();
    expect(sanitizeUnitPrice(null)).toBeNull();
  });

  it('sanitizes custom price maps by keeping valid PartIds and stripping unknown or invalid entries', () => {
    const cleaned = sanitizeCustomPrices({
      'poly-manifold-half-in': 0.75,
      'pressure-regulator-25psi': '15.25',
      'inline-filter-200mesh': -5,
      'unknown-part-id': 12.0,
      'end-plug-quarter-in': 'not-a-number',
    });

    expect(cleaned).toEqual({
      'poly-manifold-half-in': 0.75,
      'pressure-regulator-25psi': 15.25,
    });
    expect(sanitizeCustomPrices(null)).toEqual({});
    expect(sanitizeCustomPrices([])).toEqual({});
  });

  it('resolves overridden unit prices including $0 and falls back to PARTS_CATALOG defaults', () => {
    expect(resolvePartUnitPriceUsd('poly-manifold-half-in')).toBe(0.45);
    expect(resolvePartUnitPriceUsd('poly-manifold-half-in', { 'poly-manifold-half-in': 0 })).toBe(
      0
    );
    expect(
      resolvePartUnitPriceUsd('pressure-regulator-25psi', { 'pressure-regulator-25psi': 14.5 })
    ).toBe(14.5);
  });

  it('converts ft-priced items cleanly between $/ft and $/m without 2-decimal round-trip drift', () => {
    const usdPerFt = fromDisplayUnitPrice(2.0, 'ft', 'metric');
    expect(toDisplayUnitPrice(usdPerFt, 'ft', 'metric')).toBeCloseTo(2.0, 2);
    expect(toDisplayUnitPrice(0.45, 'ft', 'us')).toBe(0.45);
    expect(toDisplayUnitPrice(10.0, 'pcs', 'metric')).toBe(10.0);

    expect(getUnitPriceSuffix('ft', 'us')).toBe('/ft');
    expect(getUnitPriceSuffix('ft', 'metric')).toBe('/m');
    expect(getUnitPriceSuffix('pcs', 'metric')).toBe('/pc');
    expect(getUnitPriceSuffix('unit', 'us')).toBe('/ea');
  });

  it('recomputes BOM line totals and overall estimatedCostUsd from custom prices', () => {
    const { bom, estimatedCostUsd } = applyCustomPricesToBom(
      [
        {
          partId: 'poly-manifold-half-in',
          quantity: 10,
          unitPriceUsd: 0.45,
          lineTotalUsd: 4.5,
        },
        {
          partId: 'pressure-regulator-25psi',
          quantity: 1,
          unitPriceUsd: 9.5,
          lineTotalUsd: 9.5,
        },
      ],
      {
        'poly-manifold-half-in': 1.0,
        'pressure-regulator-25psi': 0,
      }
    );

    expect(bom[0].unitPriceUsd).toBe(1.0);
    expect(bom[0].lineTotalUsd).toBe(10.0);
    expect(bom[1].unitPriceUsd).toBe(0);
    expect(bom[1].lineTotalUsd).toBe(0);
    expect(estimatedCostUsd).toBe(10.0);
  });
});
