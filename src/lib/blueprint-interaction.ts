import type { BedShape, DripGridResult } from '../core/drip-grid';
import type { UnitSystem } from './unit-store';

export const BLUEPRINT_VIEW_W = 920;
export const BLUEPRINT_VIEW_H = 560;
export const BLUEPRINT_RULER_SIZE = 22;

export const BLUEPRINT_BAY_X = 204;
export const BLUEPRINT_BAY_Y = 74;
export const BLUEPRINT_BAY_W = 498;
export const BLUEPRINT_BAY_H = 382;

export interface Point2D {
  x: number;
  y: number;
}

export interface BlueprintLayoutMetrics {
  pxPerIn: number;
  bedPxW: number;
  bedPxH: number;
  bedX: number;
  bedY: number;
  ox: (xIn: number) => number;
  oy: (yIn: number) => number;
  lengthLabelAnchor: Point2D;
  widthLabelAnchor: Point2D;
  armLabelAnchor: Point2D | null;
  rightEdgeHandle: Point2D;
  bottomEdgeHandle: Point2D;
  armEdgeHandle: Point2D | null;
}

export interface DripDimensionBounds {
  minLen: number;
  maxLen: number;
  minWid: number;
  maxWid: number;
  minArm: number;
  maxArm: number;
}

/**
 * 将 SVG viewBox 坐标转换为外层容器的百分比定位，保证与响应式缩放严格 1:1 对齐。
 */
export function toOverlayPct(x: number, y: number): { left: string; top: string } {
  return {
    left: `${((x / BLUEPRINT_VIEW_W) * 100).toFixed(3)}%`,
    top: `${((y / BLUEPRINT_VIEW_H) * 100).toFixed(3)}%`,
  };
}

/**
 * 单一事实来源：计算蓝图菜床几何坐标、文字标注锚点及边缘拖动手柄位置。
 */
export function computeBlueprintLayout(result: DripGridResult): BlueprintLayoutMetrics {
  const { bedShape, armWidthFt, externalLengthIn, externalWidthIn } = result;
  const pxPerIn = Math.min(BLUEPRINT_BAY_W / externalLengthIn, BLUEPRINT_BAY_H / externalWidthIn);
  const bedPxW = externalLengthIn * pxPerIn;
  const bedPxH = externalWidthIn * pxPerIn;

  const bedX = BLUEPRINT_BAY_X + (BLUEPRINT_BAY_W - bedPxW) / 2;
  const bedY = BLUEPRINT_BAY_Y + (BLUEPRINT_BAY_H - bedPxH) / 2;

  const ox = (xIn: number) => bedX + xIn * pxPerIn;
  const oy = (yIn: number) => bedY + yIn * pxPerIn;

  const lengthLabelAnchor: Point2D = {
    x: bedX + bedPxW / 2,
    y: bedY - 29,
  };
  const widthLabelAnchor: Point2D = {
    x: bedX - 28,
    y: bedY + bedPxH / 2,
  };

  let armLabelAnchor: Point2D | null = null;
  let armEdgeHandle: Point2D | null = null;

  if (bedShape === 'l-shape') {
    armLabelAnchor = {
      x: ox(armWidthFt * 12 + (externalLengthIn - armWidthFt * 12) * 0.5),
      y: oy(armWidthFt * 12 + (externalWidthIn - armWidthFt * 12) * 0.45) - 4,
    };
    armEdgeHandle = {
      x: ox(armWidthFt * 12),
      y: oy(armWidthFt * 12 + (externalWidthIn - armWidthFt * 12) * 0.5),
    };
  } else if (bedShape === 'u-shape') {
    const wx1 = ox(armWidthFt * 12);
    const wx2 = ox(externalLengthIn - armWidthFt * 12);
    const wy = oy(armWidthFt * 12 + (externalWidthIn - armWidthFt * 12) * 0.52);
    armLabelAnchor = {
      x: (wx1 + wx2) / 2,
      y: wy + 12,
    };
    armEdgeHandle = {
      x: wx1,
      y: oy(armWidthFt * 12 + (externalWidthIn - armWidthFt * 12) * 0.5),
    };
  }

  return {
    pxPerIn,
    bedPxW,
    bedPxH,
    bedX,
    bedY,
    ox,
    oy,
    lengthLabelAnchor,
    widthLabelAnchor,
    armLabelAnchor,
    rightEdgeHandle: {
      x: bedX + bedPxW,
      y: bedY + bedPxH / 2,
    },
    bottomEdgeHandle: {
      x: bedX + bedPxW / 2,
      y: bedY + bedPxH,
    },
    armEdgeHandle,
  };
}

export function getDripDimensionBounds(
  shape: BedShape,
  lengthFt: number,
  widthFt: number
): DripDimensionBounds {
  const minLen = shape === 'u-shape' ? 6 : shape === 'l-shape' ? 4 : 2;
  const maxLen = 24;
  const minWid = shape === 'rectangle' ? 1.5 : 4;
  const maxWid = shape === 'rectangle' ? 8 : 16;
  const minArm = 1.5;
  const maxArm =
    shape === 'rectangle'
      ? 1.5
      : shape === 'l-shape'
        ? Math.max(1.5, Math.min(4.5, lengthFt - 2, widthFt - 2))
        : Math.max(1.5, Math.min(4, (lengthFt - 2) / 2, widthFt - 2));

  return { minLen, maxLen, minWid, maxWid, minArm, maxArm };
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function formatEditableFeetValue(feet: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return String(Math.round(feet * 30.48));
  }
  return Number.isInteger(feet) ? String(feet) : String(Number(feet.toFixed(1)));
}

export function parseEditableFeetInput(
  raw: string,
  unit: UnitSystem,
  minFt: number,
  maxFt: number
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return null;
  const feet = unit === 'metric' ? num / 30.48 : num;
  const rounded = Number(feet.toFixed(1));
  return clamp(rounded, minFt, maxFt);
}

export function formatEditableInchesValue(inches: number, unit: UnitSystem): string {
  if (unit === 'metric') {
    return String(Math.round(inches * 2.54));
  }
  return String(Math.round(inches));
}

export function parseEditableInchesInput(
  raw: string,
  unit: UnitSystem,
  minIn: number,
  maxIn: number
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) return null;
  const inches = unit === 'metric' ? num / 2.54 : num;
  return Math.round(clamp(inches, minIn, maxIn));
}

/**
 * 基于按下手柄瞬间锁定的像素比例计算拖拽后的英尺值，避免自动缩放引起指针漂移。
 */
export function computeDraggedFeetValue(
  startFt: number,
  deltaPx: number,
  pxPerFtAtStart: number,
  minFt: number,
  maxFt: number,
  stepFt = 0.5
): number {
  if (!Number.isFinite(pxPerFtAtStart) || pxPerFtAtStart <= 0 || !Number.isFinite(deltaPx)) {
    return clamp(startFt, minFt, maxFt);
  }
  const rawFt = startFt + deltaPx / pxPerFtAtStart;
  const snapped = Math.round(rawFt / stepFt) * stepFt;
  return Number(clamp(snapped, minFt, maxFt).toFixed(2));
}
