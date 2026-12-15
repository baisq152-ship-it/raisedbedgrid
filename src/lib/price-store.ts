import { useCallback, useEffect, useState } from 'react';
import { PARTS_CATALOG, type PartCatalogItem, type PartId } from '../data/parts-catalog';
import type { UnitSystem } from './unit-store';

export type CustomPartPrices = Partial<Record<PartId, number>>;

export const FEET_PER_METER = 1 / 0.3048;
export const MAX_PART_UNIT_PRICE_USD = 9999.99;

const STORAGE_KEY = 'raisedbedgrid:custom-prices';
const EVENT_NAME = 'raisedbedgrid:custom-prices-change';

/**
 * 校验并归一化单个配件单价，非法或负值返回 null。
 */
export function sanitizeUnitPrice(raw: unknown): number | null {
  if (typeof raw === 'string' && raw.trim() === '') return null;
  if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num) || num < 0) return null;
  const clamped = Math.min(MAX_PART_UNIT_PRICE_USD, num);
  return Number(clamped.toFixed(4));
}

/**
 * 过滤并清洗持久化或外部传入的自定义单价映射，仅保留合法 PartId 与非负数值。
 */
export function sanitizeCustomPrices(raw: unknown): CustomPartPrices {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: CustomPartPrices = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!(key in PARTS_CATALOG)) continue;
    const price = sanitizeUnitPrice(value);
    if (price !== null) {
      result[key as PartId] = price;
    }
  }
  return result;
}

/**
 * 解析配件最终使用的美元单价（优先使用自定义覆盖值，未设置时回退到目录默认价）。
 */
export function resolvePartUnitPriceUsd(partId: PartId, customPrices?: CustomPartPrices): number {
  const override = customPrices?.[partId];
  if (typeof override === 'number' && Number.isFinite(override) && override >= 0) {
    return override;
  }
  return PARTS_CATALOG[partId].unitPriceUsd;
}

/**
 * 将内部美元/英尺（或个/套）单价转换为当前单位制下的展示单价。
 */
export function toDisplayUnitPrice(
  unitPriceUsd: number,
  partUnit: PartCatalogItem['unit'],
  unitSystem: UnitSystem
): number {
  if (partUnit === 'ft' && unitSystem === 'metric') {
    return unitPriceUsd * FEET_PER_METER;
  }
  return unitPriceUsd;
}

/**
 * 将用户在当前单位制下输入的展示单价换算回内部基准单价（$/ft 或 $/pc）。
 */
export function fromDisplayUnitPrice(
  displayPrice: number,
  partUnit: PartCatalogItem['unit'],
  unitSystem: UnitSystem
): number {
  if (partUnit === 'ft' && unitSystem === 'metric') {
    return Number((displayPrice / FEET_PER_METER).toFixed(4));
  }
  return Number(displayPrice.toFixed(4));
}

export function getUnitPriceSuffix(
  partUnit: PartCatalogItem['unit'],
  unitSystem: UnitSystem
): string {
  if (partUnit === 'ft') {
    return unitSystem === 'metric' ? '/m' : '/ft';
  }
  return partUnit === 'pcs' ? '/pc' : '/ea';
}

/**
 * 根据自定义单价批量重算 BOM 行项目金额与总预算。
 */
export function applyCustomPricesToBom<
  T extends { partId: PartId; quantity: number; unitPriceUsd: number; lineTotalUsd: number },
>(bom: T[], customPrices?: CustomPartPrices): { bom: T[]; estimatedCostUsd: number } {
  const updatedBom = bom.map((item) => {
    const unitPriceUsd = resolvePartUnitPriceUsd(item.partId, customPrices);
    const lineTotalUsd = Number((item.quantity * unitPriceUsd).toFixed(2));
    return {
      ...item,
      unitPriceUsd,
      lineTotalUsd,
    };
  });
  const estimatedCostUsd = Number(
    updatedBom.reduce((sum, item) => sum + item.lineTotalUsd, 0).toFixed(2)
  );
  return { bom: updatedBom, estimatedCostUsd };
}

export function getCustomPrices(): CustomPartPrices {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return sanitizeCustomPrices(JSON.parse(raw));
  } catch {
    return {};
  }
}

function writeCustomPrices(next: CustomPartPrices): void {
  if (typeof window === 'undefined') return;
  try {
    if (Object.keys(next).length === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  window.dispatchEvent(new CustomEvent<CustomPartPrices>(EVENT_NAME, { detail: next }));
}

export function setCustomPartPrice(partId: PartId, priceUsd: number | null): void {
  if (typeof window === 'undefined') return;
  const current = getCustomPrices();
  const sanitized = sanitizeUnitPrice(priceUsd);
  const defaultPrice = PARTS_CATALOG[partId].unitPriceUsd;
  if (sanitized === null || Math.abs(sanitized - defaultPrice) < 0.0005) {
    delete current[partId];
  } else {
    current[partId] = sanitized;
  }
  writeCustomPrices(current);
}

export function resetCustomPrices(): void {
  writeCustomPrices({});
}

export function useCustomPartPrices(): {
  customPrices: CustomPartPrices;
  setPartPrice: (partId: PartId, priceUsd: number | null) => void;
  resetPartPrice: (partId: PartId) => void;
  resetAllPrices: () => void;
} {
  // Always initialize empty to match static SSR markup and avoid hydration mismatch
  const [customPrices, setCustomPricesState] = useState<CustomPartPrices>({});

  useEffect(() => {
    setCustomPricesState(getCustomPrices());
    const handler = (event: Event) => {
      const custom = event as CustomEvent<CustomPartPrices>;
      if (custom.detail && typeof custom.detail === 'object' && !Array.isArray(custom.detail)) {
        setCustomPricesState(sanitizeCustomPrices(custom.detail));
      } else {
        setCustomPricesState(getCustomPrices());
      }
    };
    window.addEventListener(EVENT_NAME, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(EVENT_NAME, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  const setPartPrice = useCallback((partId: PartId, priceUsd: number | null) => {
    setCustomPartPrice(partId, priceUsd);
  }, []);

  const resetPartPrice = useCallback((partId: PartId) => {
    setCustomPartPrice(partId, null);
  }, []);

  const resetAllPrices = useCallback(() => {
    resetCustomPrices();
  }, []);

  return { customPrices, setPartPrice, resetPartPrice, resetAllPrices };
}
