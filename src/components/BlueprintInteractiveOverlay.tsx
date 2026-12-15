import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { DripGridResult } from '../core/drip-grid';
import { formatLength } from '../core/units';
import {
  BLUEPRINT_VIEW_W,
  computeBlueprintLayout,
  computeDraggedFeetValue,
  formatEditableFeetValue,
  getDripDimensionBounds,
  parseEditableFeetInput,
  toOverlayPct,
} from '../lib/blueprint-interaction';
import type { UnitSystem } from '../lib/unit-store';

export interface BlueprintInteractiveOverlayProps {
  result: DripGridResult;
  unit: UnitSystem;
  onChangeLength: (nextFt: number) => void;
  onChangeWidth: (nextFt: number) => void;
  onChangeArmWidth: (nextFt: number) => void;
}

type EditableField = 'length' | 'width' | 'arm';

interface ActiveDragState {
  field: EditableField;
  startX: number;
  startY: number;
  startFt: number;
  currentFt: number;
  pxPerFtAtStart: number;
  minFt: number;
  maxFt: number;
}

/**
 * 蓝图纯 HTML 交互覆盖层（禁止包含任何 <svg> 元素，确保导出 PNG 与打印绝对干净）。
 */
export default function BlueprintInteractiveOverlay({
  result,
  unit,
  onChangeLength,
  onChangeWidth,
  onChangeArmWidth,
}: BlueprintInteractiveOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [editingField, setEditingField] = useState<EditableField | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const cancelledRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);
  const dragRef = useRef<ActiveDragState | null>(null);

  const layout = useMemo(() => computeBlueprintLayout(result), [result]);
  const bounds = useMemo(
    () => getDripDimensionBounds(result.bedShape, result.input.lengthFt, result.input.widthFt),
    [result.bedShape, result.input.lengthFt, result.input.widthFt]
  );

  useEffect(() => {
    if (editingField && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingField]);

  const startEditing = (field: EditableField) => {
    const currentFt =
      field === 'length'
        ? result.input.lengthFt
        : field === 'width'
          ? result.input.widthFt
          : result.armWidthFt;
    cancelledRef.current = false;
    setDraftValue(formatEditableFeetValue(currentFt, unit));
    setEditingField(field);
  };

  const commitEdit = (field: EditableField) => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setEditingField(null);
      return;
    }
    const [minFt, maxFt] =
      field === 'length'
        ? [bounds.minLen, bounds.maxLen]
        : field === 'width'
          ? [bounds.minWid, bounds.maxWid]
          : [bounds.minArm, bounds.maxArm];
    const parsed = parseEditableFeetInput(draftValue, unit, minFt, maxFt);
    if (parsed !== null) {
      if (field === 'length') onChangeLength(parsed);
      else if (field === 'width') onChangeWidth(parsed);
      else onChangeArmWidth(parsed);
    }
    setEditingField(null);
  };

  const handlePointerDown = (
    field: EditableField,
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingField(null);

    const rectWidth = overlayRef.current?.getBoundingClientRect().width || BLUEPRINT_VIEW_W;
    // 锁定按下瞬间的像素比例，防止边拖边自动缩放引起的光标反向漂移
    const pxPerFtAtStart = Math.max(4, layout.pxPerIn * 12 * (rectWidth / BLUEPRINT_VIEW_W));
    const startFt =
      field === 'length'
        ? result.input.lengthFt
        : field === 'width'
          ? result.input.widthFt
          : result.armWidthFt;
    const [minFt, maxFt] =
      field === 'length'
        ? [bounds.minLen, bounds.maxLen]
        : field === 'width'
          ? [bounds.minWid, bounds.maxWid]
          : [bounds.minArm, bounds.maxArm];

    const state: ActiveDragState = {
      field,
      startX: e.clientX,
      startY: e.clientY,
      startFt,
      currentFt: startFt,
      pxPerFtAtStart,
      minFt,
      maxFt,
    };

    dragRef.current = state;
    setActiveDrag(state);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const state = dragRef.current;
    if (!state) return;
    const deltaPx = state.field === 'width' ? e.clientY - state.startY : e.clientX - state.startX;
    const nextFt = computeDraggedFeetValue(
      state.startFt,
      deltaPx,
      state.pxPerFtAtStart,
      state.minFt,
      state.maxFt,
      0.5
    );
    if (nextFt !== state.currentFt) {
      state.currentFt = nextFt;
      setActiveDrag({ ...state });
      if (state.field === 'length') onChangeLength(nextFt);
      else if (state.field === 'width') onChangeWidth(nextFt);
      else onChangeArmWidth(nextFt);
    }
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setActiveDrag(null);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const unitSuffix = unit === 'metric' ? 'cm' : 'ft';

  const renderLabelHotspot = (
    field: EditableField,
    anchor: { x: number; y: number },
    testId: string,
    ariaLabel: string,
    currentFt: number
  ) => {
    const pos = toOverlayPct(anchor.x, anchor.y);
    const isEditing = editingField === field;
    return (
      <div
        key={testId}
        style={pos}
        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
      >
        {isEditing ? (
          <div className="z-20 inline-flex items-center gap-1 rounded-[6px] border-2 border-[#1E3A2F] bg-white px-2 py-0.5 shadow-md">
            <input
              ref={inputRef}
              type="text"
              inputMode="decimal"
              value={draftValue}
              aria-label={ariaLabel}
              onChange={(e) => setDraftValue(e.target.value)}
              onBlur={() => commitEdit(field)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitEdit(field);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  cancelledRef.current = true;
                  setEditingField(null);
                }
              }}
              className="w-14 bg-transparent text-right font-mono-num text-[12px] font-semibold text-[#1C2520] focus:outline-none"
            />
            <span className="font-mono-num text-[11px] text-[#5A645E]">{unitSuffix}</span>
          </div>
        ) : (
          <button
            type="button"
            data-testid={testId}
            aria-label={ariaLabel}
            title={`Click to type exact ${field === 'arm' ? 'arm width' : field}`}
            onClick={() => startEditing(field)}
            className="cursor-text whitespace-nowrap rounded-[5px] border border-dashed border-transparent px-2.5 py-1 font-mono-num text-[11px] font-semibold text-transparent transition-all hover:border-[#1E3A2F]/60 hover:bg-[#FAF9F5]/95 hover:text-[#1E3A2F] focus-visible:border-[#1E3A2F] focus-visible:bg-[#FAF9F5] focus-visible:text-[#1E3A2F] focus:outline-none"
          >
            {formatLength(currentFt, unit)} ✎
          </button>
        )}
      </div>
    );
  };

  const rightPos = toOverlayPct(layout.rightEdgeHandle.x, layout.rightEdgeHandle.y);
  const bottomPos = toOverlayPct(layout.bottomEdgeHandle.x, layout.bottomEdgeHandle.y);
  const armPos = layout.armEdgeHandle
    ? toOverlayPct(layout.armEdgeHandle.x, layout.armEdgeHandle.y)
    : null;

  return (
    <div
      ref={overlayRef}
      data-testid="blueprint-interactive-overlay"
      className="no-print pointer-events-none absolute inset-0 select-none"
    >
      {/* Click-to-edit dimension hotspots */}
      {renderLabelHotspot(
        'length',
        layout.lengthLabelAnchor,
        'blueprint-edit-length',
        'Edit bed length on blueprint',
        result.input.lengthFt
      )}
      {renderLabelHotspot(
        'width',
        layout.widthLabelAnchor,
        'blueprint-edit-width',
        'Edit bed width on blueprint',
        result.input.widthFt
      )}
      {layout.armLabelAnchor &&
        renderLabelHotspot(
          'arm',
          layout.armLabelAnchor,
          'blueprint-edit-arm',
          'Edit arm width on blueprint',
          result.armWidthFt
        )}

      {/* Right edge drag handle (Length) */}
      <div style={rightPos} className="absolute -translate-x-1/2 -translate-y-1/2">
        <button
          type="button"
          data-testid="blueprint-drag-length"
          aria-label="Drag right edge to resize bed length"
          title="Drag horizontally to resize length"
          onPointerDown={(e) => handlePointerDown('length', e)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className={`pointer-events-auto touch-none flex h-10 w-3.5 items-center justify-center gap-[2px] rounded-full border shadow-sm transition-colors cursor-ew-resize ${
            activeDrag?.field === 'length'
              ? 'border-[#C86D51] bg-[#C86D51]'
              : 'border-[#1E3A2F]/70 bg-white/95 hover:border-[#1E3A2F] hover:bg-[#FAF9F5]'
          }`}
        >
          <span
            className={`h-4 w-[1.5px] rounded-full ${
              activeDrag?.field === 'length' ? 'bg-white' : 'bg-[#1E3A2F]/60'
            }`}
          />
          <span
            className={`h-4 w-[1.5px] rounded-full ${
              activeDrag?.field === 'length' ? 'bg-white' : 'bg-[#1E3A2F]/60'
            }`}
          />
        </button>
        {activeDrag?.field === 'length' && (
          <div className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[5px] bg-[#1E3A2F] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-white shadow-md">
            L: {formatLength(activeDrag.currentFt, unit)}
          </div>
        )}
      </div>

      {/* Bottom edge drag handle (Width) */}
      <div style={bottomPos} className="absolute -translate-x-1/2 -translate-y-1/2">
        <button
          type="button"
          data-testid="blueprint-drag-width"
          aria-label="Drag bottom edge to resize bed width"
          title="Drag vertically to resize width"
          onPointerDown={(e) => handlePointerDown('width', e)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className={`pointer-events-auto touch-none flex h-3.5 w-10 flex-col items-center justify-center gap-[2px] rounded-full border shadow-sm transition-colors cursor-ns-resize ${
            activeDrag?.field === 'width'
              ? 'border-[#C86D51] bg-[#C86D51]'
              : 'border-[#1E3A2F]/70 bg-white/95 hover:border-[#1E3A2F] hover:bg-[#FAF9F5]'
          }`}
        >
          <span
            className={`h-[1.5px] w-4 rounded-full ${
              activeDrag?.field === 'width' ? 'bg-white' : 'bg-[#1E3A2F]/60'
            }`}
          />
          <span
            className={`h-[1.5px] w-4 rounded-full ${
              activeDrag?.field === 'width' ? 'bg-white' : 'bg-[#1E3A2F]/60'
            }`}
          />
        </button>
        {activeDrag?.field === 'width' && (
          <div className="pointer-events-none absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap rounded-[5px] bg-[#1E3A2F] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-white shadow-md">
            W: {formatLength(activeDrag.currentFt, unit)}
          </div>
        )}
      </div>

      {/* Inner arm edge drag handle (L-Shape & U-Shape) */}
      {armPos && (
        <div style={armPos} className="absolute -translate-x-1/2 -translate-y-1/2">
          <button
            type="button"
            data-testid="blueprint-drag-arm"
            aria-label="Drag inner arm edge to resize arm width"
            title="Drag horizontally to resize arm width"
            onPointerDown={(e) => handlePointerDown('arm', e)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className={`pointer-events-auto touch-none flex h-8 w-3.5 items-center justify-center gap-[2px] rounded-full border shadow-sm transition-colors cursor-ew-resize ${
              activeDrag?.field === 'arm'
                ? 'border-[#C86D51] bg-[#C86D51]'
                : 'border-[#1E3A2F]/70 bg-white/95 hover:border-[#1E3A2F] hover:bg-[#FAF9F5]'
            }`}
          >
            <span
              className={`h-3.5 w-[1.5px] rounded-full ${
                activeDrag?.field === 'arm' ? 'bg-white' : 'bg-[#1E3A2F]/60'
              }`}
            />
            <span
              className={`h-3.5 w-[1.5px] rounded-full ${
                activeDrag?.field === 'arm' ? 'bg-white' : 'bg-[#1E3A2F]/60'
              }`}
            />
          </button>
          {activeDrag?.field === 'arm' && (
            <div className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-[5px] bg-[#1E3A2F] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-white shadow-md">
              Arm: {formatLength(activeDrag.currentFt, unit)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
