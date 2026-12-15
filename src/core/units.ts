import type { UnitSystem } from '../lib/unit-store';

export function feetToInches(feet: number): number {
  return feet * 12;
}

export function inchesToCm(inches: number): number {
  return inches * 2.54;
}

export function gphToLph(gph: number): number {
  return gph * 3.785411784;
}

export function psiToBar(psi: number): number {
  return psi * 0.0689476;
}

export function cuFtToLiters(cuFt: number): number {
  return cuFt * 28.3168466;
}

export function formatDimensionFeetInches(feet: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const cm = Math.round(inchesToCm(feetToInches(feet)));
    return `${cm} cm`;
  }
  const totalInches = Math.round(feetToInches(feet));
  const wholeFeet = Math.floor(totalInches / 12);
  const remInches = totalInches % 12;
  return `${wholeFeet}' – ${remInches}"`;
}

export function formatLength(feet: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const cm = Math.round(inchesToCm(feetToInches(feet)));
    return `${cm} cm`;
  }
  const display = Number.isInteger(feet) ? String(feet) : feet.toFixed(1);
  return `${display} ft`;
}

export function formatInches(inches: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const cm = Math.round(inchesToCm(inches));
    return `${cm} cm`;
  }
  const display = Number.isInteger(inches) ? String(inches) : inches.toFixed(1);
  return `${display} in`;
}

export function formatTubingLength(feet: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const meters = feet * 0.3048;
    return `${meters.toFixed(1)} m`;
  }
  return `${Math.round(feet)} ft`;
}

export function formatFlow(gph: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${gphToLph(gph).toFixed(1)} L/h`;
  }
  return `${gph.toFixed(1)} GPH`;
}

export function formatNominalLumberLabel(heightIn: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    if (heightIn <= 6) return '38 × 140 mm Cedar';
    if (heightIn <= 8) return '38 × 184 mm Cedar';
    if (heightIn <= 10) return '38 × 235 mm Cedar';
    if (heightIn <= 12) return '38 × 286 mm Cedar';
    if (heightIn <= 16) return '2-Tier 38 × 184 mm Cedar';
    return '2-Tier 38 × 235 mm Cedar';
  }
  if (heightIn <= 6) return `2" × 6" Cedar Timber`;
  if (heightIn <= 8) return `2" × 8" Cedar Timber`;
  if (heightIn <= 10) return `2" × 10" Cedar Timber`;
  if (heightIn <= 12) return `2" × 12" Cedar Timber`;
  if (heightIn <= 16) return `2" × 8" (2-Tier) Cedar`;
  if (heightIn <= 20) return `2" × 10" + 2" × 8" Cedar`;
  return `2" × 12" Stacked Cedar`;
}

export function formatPressure(psi: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${psiToBar(psi).toFixed(2)} bar`;
  }
  return `${psi.toFixed(1)} PSI`;
}

export function formatVolumeGallons(gallons: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const liters = gallons * 3.785411784;
    return `${liters.toFixed(1)} L`;
  }
  return `${gallons.toFixed(1)} gal`;
}

export function formatDepthInches(inches: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const mm = Math.round(inches * 25.4);
    return `${mm} mm`;
  }
  return `${inches.toFixed(2)} in`;
}

export function formatPrecipRate(inPerHr: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const mmPerHr = inPerHr * 25.4;
    return `${mmPerHr.toFixed(1)} mm/hr`;
  }
  return `${inPerHr.toFixed(2)} in/hr`;
}

export function formatVolumeSoil(cuFt: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${Math.round(cuFtToLiters(cuFt))} L`;
  }
  return `${cuFt.toFixed(1)} cu ft`;
}

export function formatWeightLbs(lbs: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const kg = Math.round(lbs * 0.45359237);
    return `${kg} kg`;
  }
  return `${Math.round(lbs)} lbs`;
}

export function formatAreaSqFt(sqFt: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${(sqFt * 0.09290304).toFixed(1)} m²`;
  }
  return `${Number.isInteger(sqFt) ? sqFt : Number(sqFt.toFixed(2))} sq ft`;
}

export function formatBulkSoilVolume(cuFt: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${(cuFt * 0.0283168466).toFixed(2)} m³`;
  }
  return `${Number((cuFt / 27).toFixed(2))} cu yd`;
}

export function formatBagSize(bagSizeCuFt: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return `${Math.round(cuFtToLiters(bagSizeCuFt))} L`;
  }
  return `${bagSizeCuFt} cu ft`;
}

export function formatBedDims(widthFt: number, lengthFt: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    const wCm = Math.round(inchesToCm(feetToInches(widthFt)));
    const lCm = Math.round(inchesToCm(feetToInches(lengthFt)));
    return `${wCm} × ${lCm} cm`;
  }
  return `${widthFt}' × ${lengthFt}'`;
}
