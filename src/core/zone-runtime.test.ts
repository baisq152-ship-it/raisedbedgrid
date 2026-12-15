import { describe, expect, it } from 'vitest';
import { calculateZoneRuntime, formatZoneScheduleText } from './zone-runtime';

describe('calculateZoneRuntime', () => {
  it('computes 2-bed 4x8 loam zone flow, limiting capacity, and 4-day timer schedule', () => {
    const result = calculateZoneRuntime({
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [
        {
          id: 'bed-1',
          name: 'Tomato Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'loam',
          emitterSpacingIn: 12,
          emitterFlowGph: 0.5,
        },
        {
          id: 'bed-2',
          name: 'Greens Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'loam',
          emitterSpacingIn: 12,
          emitterFlowGph: 0.5,
        },
      ],
    });

    expect(result.beds).toHaveLength(2);
    expect(result.beds[0].flowGph).toBe(16);
    expect(result.totalZoneFlowGph).toBe(32);
    expect(result.totalEmitters).toBe(64);
    expect(result.zoneStatus).toBe('ok');
    expect(result.recommendedZoneCount).toBe(1);
    expect(result.limitingCapacityGph).toBe(200);
    expect(result.scheduleDays.filter((d) => d.active)).toHaveLength(4);
    expect(result.zoneMinutesPerSession).toBeGreaterThan(10);
  });

  it('flags split-required when 6 large dense beds exceed 1/2" mainline 200 GPH limit', () => {
    const denseBeds = Array.from({ length: 6 }, (_, idx) => ({
      id: `bed-${idx + 1}`,
      name: `Bed ${idx + 1}`,
      lengthFt: 16,
      widthFt: 4,
      soilType: 'loam' as const,
      emitterSpacingIn: 6 as const,
      emitterFlowGph: 1.0 as const,
    }));

    const result = calculateZoneRuntime({
      spigotGpm: 8.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: denseBeds,
    });

    expect(result.totalZoneFlowGph).toBeGreaterThan(200);
    expect(result.zoneStatus).toBe('split-required');
    expect(result.recommendedZoneCount).toBeGreaterThanOrEqual(2);
    expect(result.advisories.some((a) => a.code === 'ZONE_SPLIT_REQUIRED')).toBe(true);
  });

  it('raises capacity when upgrading from 1/2" (200 GPH) to 3/4" (480 GPH) mainline', () => {
    // 4 beds of 4x8 with 6" spacing @ 0.5 GPH -> 256 GPH total (> 200, < 360 safe spigot)
    const beds = Array.from({ length: 4 }, (_, idx) => ({
      id: `b-${idx + 1}`,
      name: `Bed ${idx + 1}`,
      lengthFt: 8,
      widthFt: 4,
      soilType: 'loam' as const,
      emitterSpacingIn: 6 as const,
      emitterFlowGph: 0.5 as const,
    }));

    const halfInch = calculateZoneRuntime({
      spigotGpm: 8.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 3,
      beds,
    });
    const threeQuarterInch = calculateZoneRuntime({
      spigotGpm: 8.0,
      mainlineSizeIn: 0.75,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 3,
      beds,
    });

    expect(halfInch.totalZoneFlowGph).toBeGreaterThan(200);
    expect(halfInch.totalZoneFlowGph).toBeLessThan(360);
    expect(halfInch.zoneStatus).toBe('split-required');
    expect(threeQuarterInch.limitingCapacityGph).toBe(360);
    expect(threeQuarterInch.zoneStatus).toBe('ok');
  });

  it('detects hydrozone mismatch when mixing slow 0.5 GPH and fast 1.0 GPH dense beds', () => {
    const result = calculateZoneRuntime({
      spigotGpm: 6.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [
        {
          id: 'slow',
          name: 'Slow Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'loam',
          emitterSpacingIn: 12,
          emitterFlowGph: 0.5,
        },
        {
          id: 'fast',
          name: 'Fast Sandy Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'sand',
          emitterSpacingIn: 6,
          emitterFlowGph: 1.0,
        },
      ],
    });

    expect(result.hydrozoneMismatch).toBe(true);
    expect(result.advisories.some((a) => a.code === 'HYDROZONE_MISMATCH')).toBe(true);
  });

  it('evaluates per-bed soil intake rates and emits cycle-soak advisory when runoff risk is detected', () => {
    const balancedLoam = calculateZoneRuntime({
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [
        {
          id: 'loam-1',
          name: 'Loam Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'loam',
          emitterSpacingIn: 12,
          emitterFlowGph: 0.5,
        },
      ],
    });

    expect(balancedLoam.hasRunoffRisk).toBe(false);
    expect(balancedLoam.zoneCycleSoak.recommended).toBe(false);
    expect(balancedLoam.beds[0].soilIntakeRateInPerHr).toBe(0.8);
    expect(balancedLoam.beds[0].exceedsSoilIntake).toBe(false);

    const clayZone = calculateZoneRuntime({
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [
        {
          id: 'clay-1',
          name: 'Clay Tomato Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'clay',
          emitterSpacingIn: 12,
          emitterFlowGph: 0.5,
        },
        {
          id: 'loam-2',
          name: 'Loam Greens Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'loam',
          emitterSpacingIn: 12,
          emitterFlowGph: 0.5,
        },
      ],
    });

    expect(clayZone.beds[0].soilIntakeRateInPerHr).toBe(0.35);
    expect(clayZone.beds[0].exceedsSoilIntake).toBe(true);
    expect(clayZone.beds[0].cycleSoak.mitigation).toBe('cycle-soak');
    expect(clayZone.beds[0].cycleSoak.cycleCount).toBeGreaterThanOrEqual(2);
    expect(clayZone.hasRunoffRisk).toBe(true);
    expect(clayZone.runoffBedNames).toContain('Clay Tomato Bed');
    expect(clayZone.zoneCycleSoak.mitigation).toBe('cycle-soak');
    expect(clayZone.zoneCycleSoak.recommended).toBe(true);
    expect(clayZone.zoneCycleSoak.cycleCount).toBeGreaterThanOrEqual(2);
    expect(clayZone.zoneCycleSoak.minutesPerCycle).toBeGreaterThanOrEqual(3);
    expect(clayZone.zoneCycleSoak.soakMinutesBetweenCycles).toBe(30);
    expect(
      clayZone.advisories.some(
        (a) => a.code === 'SOIL_RUNOFF_CYCLE_SOAK' && a.severity === 'warning'
      )
    ).toBe(true);

    const usSchedule = formatZoneScheduleText(clayZone, 'us');
    const metricSchedule = formatZoneScheduleText(clayZone, 'metric');
    expect(usSchedule).toContain('Cycle-Soak');
    expect(metricSchedule).toContain('Cycle-Soak');

    const sandFourDay = calculateZoneRuntime({
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [
        {
          id: 'sand-1',
          name: 'Sand Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'sand',
          emitterSpacingIn: 6,
          emitterFlowGph: 0.5,
        },
      ],
    });
    expect(sandFourDay.hasRunoffRisk).toBe(false);
    expect(sandFourDay.zoneCycleSoak.mitigation).toBe('none');

    const sandTwoDay = calculateZoneRuntime({
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 2,
      beds: [
        {
          id: 'sand-1',
          name: 'Sand Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'sand',
          emitterSpacingIn: 6,
          emitterFlowGph: 0.5,
        },
      ],
    });
    expect(sandTwoDay.hasRunoffRisk).toBe(true);
    expect(sandTwoDay.zoneCycleSoak.mitigation).toBe('cycle-soak');
    expect(sandTwoDay.zoneCycleSoak.cycleCount).toBe(2);
    expect(sandTwoDay.zoneCycleSoak.minutesPerCycle).toBeGreaterThanOrEqual(3);

    const sandFast = calculateZoneRuntime({
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [
        {
          id: 'sand-fast',
          name: 'Fast Sand Bed',
          lengthFt: 8,
          widthFt: 4,
          soilType: 'sand',
          emitterSpacingIn: 6,
          emitterFlowGph: 1.0,
        },
      ],
    });
    expect(sandFast.hasRunoffRisk).toBe(true);
    expect(sandFast.zoneCycleSoak.mitigation).toBe('reduce-rate');
    expect(sandFast.zoneCycleSoak.recommended).toBe(false);
    expect(sandFast.advisories.some((a) => a.code === 'SOIL_RUNOFF_CYCLE_SOAK')).toBe(true);
    expect(formatZoneScheduleText(sandFast, 'us')).toContain('0.5 GPH');
  });

  it('handles empty bed fallback and formats US/Metric timer schedule text', () => {
    const fallback = calculateZoneRuntime({
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [],
    });

    expect(fallback.beds).toHaveLength(1);
    expect(Number.isFinite(fallback.totalZoneFlowGph)).toBe(true);

    const usText = formatZoneScheduleText(fallback, 'us');
    expect(usText).toContain('RaisedBedGrid');
    expect(usText).toContain('GPH');
    expect(usText).toContain('gal');

    const metricText = formatZoneScheduleText(fallback, 'metric');
    expect(metricText).toContain('L/h');
    expect(metricText).toContain('L');
  });

  it('applies custom BOM unit prices to zone runtime BOM and estimatedCostUsd', () => {
    const input = {
      spigotGpm: 5.0,
      mainlineSizeIn: 0.5 as const,
      weeklyTargetInches: 1.0,
      wateringDaysPerWeek: 4,
      beds: [],
    };
    const base = calculateZoneRuntime(input);
    const custom = calculateZoneRuntime(input, {
      'hose-timer-single-zone': 50.0,
    });

    const timer = custom.bom.find((i) => i.partId === 'hose-timer-single-zone');
    expect(timer?.unitPriceUsd).toBe(50.0);
    expect(timer?.lineTotalUsd).toBe(50.0);
    expect(custom.estimatedCostUsd).toBeCloseTo(base.estimatedCostUsd + 16.0, 2);
  });
});
