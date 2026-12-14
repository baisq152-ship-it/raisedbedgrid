import { useEffect, useState } from 'react';

export type UnitSystem = 'us' | 'metric';

const STORAGE_KEY = 'raisedbedgrid:unit';
const EVENT_NAME = 'raisedbedgrid:unit-change';

let initialUrlUnitConsumed = false;

function readInitialUrlUnit(): UnitSystem | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('unit');
    if (raw === 'metric' || raw === 'us') return raw;
    return null;
  } catch {
    return null;
  }
}

export function getUnit(): UnitSystem {
  if (typeof window === 'undefined') return 'us';
  if (!initialUrlUnitConsumed) {
    initialUrlUnitConsumed = true;
    const urlUnit = readInitialUrlUnit();
    if (urlUnit) {
      try {
        window.localStorage.setItem(STORAGE_KEY, urlUnit);
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return urlUnit;
    }
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'metric' ? 'metric' : 'us';
  } catch {
    return 'us';
  }
}

export function setUnit(unit: UnitSystem): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, unit);
  } catch {
    // Ignore storage errors in restricted contexts
  }
  window.dispatchEvent(new CustomEvent<UnitSystem>(EVENT_NAME, { detail: unit }));
}

export function useUnitSystem(): [UnitSystem, (unit: UnitSystem) => void] {
  // Always initialize with 'us' to match static SSR markup and avoid hydration mismatch
  const [unit, setUnitState] = useState<UnitSystem>('us');

  useEffect(() => {
    setUnitState(getUnit());
    const handler = (event: Event) => {
      const custom = event as CustomEvent<UnitSystem>;
      if (custom.detail === 'us' || custom.detail === 'metric') {
        setUnitState(custom.detail);
      } else {
        setUnitState(getUnit());
      }
    };
    window.addEventListener(EVENT_NAME, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(EVENT_NAME, handler);
      window.removeEventListener('storage', handler);
    };
  }, []);

  return [unit, setUnit];
}
