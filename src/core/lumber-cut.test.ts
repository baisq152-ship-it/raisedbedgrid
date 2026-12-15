import { describe, expect, it } from 'vitest';
import { calculateLumberCut, formatCutListText } from './lumber-cut';

describe('calculateLumberCut', () => {
  it('computes 4x8 2-tier 2x6 butt-joint cut list and packs into 6 stock 8-ft boards', () => {
    const result = calculateLumberCut({
      lengthFt: 8,
      widthFt: 4,
      boardProfile: '2x6',
      tiers: 2,
      joinery: 'butt-joint',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    });

    expect(result.actualBoardThicknessIn).toBe(1.5);
    expect(result.actualBoardWidthIn).toBe(5.5);
    expect(result.finishedHeightIn).toBe(11);
    expect(result.longCutIn).toBe(96);
    expect(result.shortCutIn).toBe(45);
    expect(result.interiorLengthIn).toBe(93);
    expect(result.interiorWidthIn).toBe(45);
    expect(result.stockBoards).toHaveLength(6);
    expect(result.materialEfficiencyPct).toBeGreaterThan(94);
    expect(result.cornerPostsCount).toBe(6);
    expect(result.deckScrewsCount).toBeGreaterThanOrEqual(48);
  });

  it('subtracts 7 inches for 4x4 flush corner-post joinery', () => {
    const result = calculateLumberCut({
      lengthFt: 8,
      widthFt: 4,
      boardProfile: '2x6',
      tiers: 2,
      joinery: 'corner-post',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    });

    expect(result.longCutIn).toBe(89);
    expect(result.shortCutIn).toBe(41);
  });

  it('splits long walls into spliced cuts when bed length exceeds stock board length', () => {
    const result = calculateLumberCut({
      lengthFt: 12,
      widthFt: 4,
      boardProfile: '2x8',
      tiers: 2,
      joinery: 'butt-joint',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    });

    expect(result.requiresSplice).toBe(true);
    for (const board of result.stockBoards) {
      for (const cut of board.cuts) {
        expect(cut.lengthIn).toBeLessThanOrEqual(96);
      }
    }
    expect(Number.isFinite(result.estimatedCostUsd)).toBe(true);
  });

  it('computes 2x12 single-tier actual height (11.25 in) and formats US/Metric cut lists', () => {
    const result = calculateLumberCut({
      lengthFt: 8,
      widthFt: 4,
      boardProfile: '2x12',
      tiers: 1,
      joinery: 'butt-joint',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    });

    expect(result.finishedHeightIn).toBe(11.25);

    const us = formatCutListText(result, 'us');
    expect(us).toContain('RaisedBedGrid');
    expect(us).toContain('96.0"');

    const metric = formatCutListText(result, 'metric');
    expect(metric).toContain('mm');
  });

  it('updates hardware cut specs on width/joinery changes and formats hardware in metric when unit is metric', () => {
    const butt4 = calculateLumberCut({
      lengthFt: 8,
      widthFt: 4,
      boardProfile: '2x6',
      tiers: 2,
      joinery: 'butt-joint',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    });
    const butt35 = calculateLumberCut({
      lengthFt: 8,
      widthFt: 3.5,
      boardProfile: '2x6',
      tiers: 2,
      joinery: 'butt-joint',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    });
    const corner4 = calculateLumberCut({
      lengthFt: 8,
      widthFt: 4,
      boardProfile: '2x6',
      tiers: 2,
      joinery: 'corner-post',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    });

    expect(butt4.hardware[0].spec).toContain('96.0" & 45.0"');
    expect(butt35.hardware[0].spec).toContain('96.0" & 39.0"');
    expect(corner4.hardware[0].spec).toContain('89.0" & 41.0"');
    expect(butt4.hardware[1].spec).toContain('interior corner/brace cuts');
    expect(corner4.hardware[1].spec).toContain('flush corner/brace cuts');
    expect(butt4.hardware[1].unit).toBe('stock post');

    const metric = calculateLumberCut(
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
      'metric'
    );
    expect(metric.hardware[0].name).toContain('2.4 m');
    expect(metric.hardware[0].spec).toContain('38 × 140 mm');
    expect(metric.hardware[0].spec).toContain('mm');
    expect(metric.hardware[1].name).toContain('2.4 m');
    expect(metric.hardware[1].spec).toContain('279 mm');
    expect(metric.hardware[2].name).toContain('76 mm');
  });
});
