import type {
  BedShape,
  DripGridInput,
  EmitterFlowGph,
  EmitterSpacingIn,
} from '../core/drip-grid';
import type {
  BoardProfile,
  JoineryType,
  LumberCutInput,
  WoodSpecies,
} from '../core/lumber-cut';
import type {
  EmitterType,
  FeedTopology,
  RunCheckInput,
  RunEmitterFlowGph,
  RunEmitterSpacingIn,
} from '../core/run-check';
import type { SoilMixInput, SoilRecipeId } from '../core/soil-mix';
import type { CropId } from '../core/square-foot';
import type { SoilType } from '../core/standards';
import type { MainlineSizeIn, ZoneBedInput, ZoneRuntimeInput } from '../core/zone-runtime';
import {
  formatAreaSqFt,
  formatBedDims,
  formatInches,
  formatTubingLength,
} from '../core/units';
import { SITE_URL } from '../data/site';
import type { UnitSystem } from './unit-store';

export interface RectBounds {
  minLengthFt: number;
  maxLengthFt: number;
  lengthStep: number;
  minWidthFt: number;
  maxWidthFt: number;
  widthStep: number;
  wallThicknessIn?: number;
  preferredWidthFt?: number;
}

export interface EquivalentRectResult {
  lengthFt: number;
  widthFt: number;
  actualInteriorAreaSqFt: number;
}

export interface ParsedToolParams<T> {
  patch: Partial<T>;
  hasParams: boolean;
  fromShape?: 'l-shape' | 'u-shape';
  origAreaSqFt?: number;
  unit?: UnitSystem;
}

export interface SquareFootParamState {
  lengthFt: number;
  widthFt: number;
  soilType: SoilType;
  dripSpacingIn: 6 | 12;
  squares: (CropId | null)[];
}

export type ToolId =
  | 'drip-grid'
  | 'run-check'
  | 'zone-gph'
  | 'square-foot'
  | 'lumber-cut'
  | 'soil-mix';

export interface CrossToolContext {
  currentTool: ToolId;
  unit: UnitSystem;
  lengthFt?: number;
  widthFt?: number;
  heightIn?: number;
  wallThicknessIn?: number;
  cornerStyle?: 'square' | 'rounded';
  bedShape?: BedShape;
  interiorAreaSqFt?: number;
  soilType?: SoilType;
  emitterSpacingIn?: 6 | 9 | 12 | 18;
  emitterFlowGph?: 0.5 | 1.0 | 2.0;
  lateralRunLengthFt?: number;
}

export interface CrossToolLinkItem {
  id: ToolId;
  label: string;
  subtitle: string;
  href: string;
}

function toSearchParams(search: URLSearchParams | string): URLSearchParams {
  if (typeof search === 'string') {
    const cleaned = search.startsWith('?') ? search.slice(1) : search;
    return new URLSearchParams(cleaned);
  }
  return search;
}

function parseFiniteInRange(
  params: URLSearchParams,
  key: string,
  min: number,
  max: number
): number | undefined {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num)) return undefined;
  return Math.min(max, Math.max(min, num));
}

function parseSoil(raw: string | null): SoilType | undefined {
  if (raw === 'sand' || raw === 'loam' || raw === 'clay') return raw;
  return undefined;
}

function parseUnitParam(params: URLSearchParams): UnitSystem | undefined {
  const raw = params.get('unit');
  if (raw === 'metric' || raw === 'us') return raw;
  return undefined;
}

function parseFromMeta(params: URLSearchParams): {
  fromShape?: 'l-shape' | 'u-shape';
  origAreaSqFt?: number;
} {
  const from = params.get('from');
  const orig = parseFiniteInRange(params, 'origArea', 1, 1000);
  return {
    fromShape: from === 'l-shape' || from === 'u-shape' ? from : undefined,
    origAreaSqFt: orig,
  };
}

function appendUnit(params: URLSearchParams, unit: UnitSystem): URLSearchParams {
  if (unit === 'metric') {
    params.set('unit', 'metric');
  }
  return params;
}

/**
 * Finds the closest legal step-aligned rectangle dimensions whose interior soil
 * cavity area matches `targetInteriorAreaSqFt`.
 */
export function computeEquivalentRectForArea(
  targetInteriorAreaSqFt: number,
  bounds: RectBounds
): EquivalentRectResult {
  const wallIn = bounds.wallThicknessIn ?? 1.5;
  const prefW = bounds.preferredWidthFt ?? 4;
  const safeTarget = Number.isFinite(targetInteriorAreaSqFt) ? Math.max(1, targetInteriorAreaSqFt) : 28;

  const lengths: number[] = [];
  for (let l = bounds.minLengthFt; l <= bounds.maxLengthFt + 1e-6; l += bounds.lengthStep) {
    lengths.push(Number(l.toFixed(2)));
  }
  const widths: number[] = [];
  for (let w = bounds.minWidthFt; w <= bounds.maxWidthFt + 1e-6; w += bounds.widthStep) {
    widths.push(Number(w.toFixed(2)));
  }

  let best = {
    lengthFt: lengths[0] ?? bounds.minLengthFt,
    widthFt: widths[0] ?? bounds.minWidthFt,
    actualInteriorAreaSqFt: 0,
    diff: Number.POSITIVE_INFINITY,
  };

  for (const lengthFt of lengths) {
    for (const widthFt of widths) {
      const intLenIn = Math.max(6, lengthFt * 12 - 2 * wallIn);
      const intWidIn = Math.max(6, widthFt * 12 - 2 * wallIn);
      const areaSqFt = Number(((intLenIn * intWidIn) / 144).toFixed(2));
      const diff = Math.abs(areaSqFt - safeTarget);

      if (diff + 1e-6 < best.diff - 0.25) {
        best = { lengthFt, widthFt, actualInteriorAreaSqFt: areaSqFt, diff };
      } else if (Math.abs(diff - best.diff) <= 0.25) {
        // Near-tie preference: length >= width, then closest to preferredWidthFt, then smaller diff
        const candLandscape = lengthFt >= widthFt;
        const bestLandscape = best.lengthFt >= best.widthFt;
        if (candLandscape !== bestLandscape) {
          if (candLandscape) {
            best = { lengthFt, widthFt, actualInteriorAreaSqFt: areaSqFt, diff };
          }
          continue;
        }
        const candPrefDist = Math.abs(widthFt - prefW);
        const bestPrefDist = Math.abs(best.widthFt - prefW);
        if (candPrefDist + 1e-6 < bestPrefDist) {
          best = { lengthFt, widthFt, actualInteriorAreaSqFt: areaSqFt, diff };
        } else if (Math.abs(candPrefDist - bestPrefDist) <= 1e-6 && diff < best.diff) {
          best = { lengthFt, widthFt, actualInteriorAreaSqFt: areaSqFt, diff };
        }
      }
    }
  }

  return {
    lengthFt: best.lengthFt,
    widthFt: best.widthFt,
    actualInteriorAreaSqFt: best.actualInteriorAreaSqFt,
  };
}

export function inferLumberHeightSpec(heightIn: number): {
  boardProfile: BoardProfile;
  tiers: 1 | 2 | 3;
} {
  if (heightIn <= 7) return { boardProfile: '2x6', tiers: 1 };
  if (heightIn <= 13) return { boardProfile: '2x6', tiers: 2 };
  if (heightIn <= 18) return { boardProfile: '2x6', tiers: 3 };
  if (heightIn <= 24) return { boardProfile: '2x8', tiers: 3 };
  return { boardProfile: '2x12', tiers: 3 };
}

// ---------------------------------------------------------------------------
// 1. Drip Grid (/)
// ---------------------------------------------------------------------------
export function parseDripGridParams(
  search: URLSearchParams | string
): ParsedToolParams<DripGridInput> {
  const params = toSearchParams(search);
  const patch: Partial<DripGridInput> = {};

  const shape = params.get('shape');
  if (shape === 'rectangle' || shape === 'l-shape' || shape === 'u-shape') {
    patch.bedShape = shape;
  }
  const arm = parseFiniteInRange(params, 'arm', 1.5, 4.5);
  if (arm !== undefined) patch.armWidthFt = arm;

  const l = parseFiniteInRange(params, 'l', 2, 32);
  if (l !== undefined) patch.lengthFt = l;

  const maxWidthFt =
    patch.bedShape === 'l-shape' || patch.bedShape === 'u-shape' ? 16 : 8;
  const w = parseFiniteInRange(params, 'w', 1.5, maxWidthFt);
  if (w !== undefined) patch.widthFt = w;

  const h = parseFiniteInRange(params, 'h', 6, 36);
  if (h !== undefined) patch.heightIn = h;

  const wall = parseFiniteInRange(params, 'wall', 0.1, 3.5);
  if (wall !== undefined) patch.wallThicknessIn = Number(wall.toFixed(2));

  const soil = parseSoil(params.get('soil'));
  if (soil) patch.soilType = soil;

  const spacing = Number(params.get('spacing'));
  if (spacing === 6 || spacing === 9 || spacing === 12 || spacing === 18) {
    patch.emitterSpacingIn = spacing as EmitterSpacingIn;
  }

  const flowRaw = params.get('flow');
  if (flowRaw !== null) {
    const flow = Number(flowRaw);
    if (flow === 0.5 || flow === 1 || flow === 1.0) {
      patch.emitterFlowGph = (flow === 1 ? 1.0 : 0.5) as EmitterFlowGph;
    }
  }

  const unit = parseUnitParam(params);
  const hasParams = Object.keys(patch).length > 0 || unit !== undefined;
  return { patch, hasParams, unit };
}

export function serializeDripGridParams(
  input: DripGridInput,
  unit: UnitSystem = 'us'
): URLSearchParams {
  const params = new URLSearchParams();
  if (input.bedShape && input.bedShape !== 'rectangle') {
    params.set('shape', input.bedShape);
    if (input.armWidthFt !== undefined) {
      params.set('arm', String(input.armWidthFt));
    }
  }
  params.set('l', String(input.lengthFt));
  params.set('w', String(input.widthFt));
  params.set('h', String(input.heightIn));
  if (input.wallThicknessIn !== undefined && Math.abs(input.wallThicknessIn - 1.5) > 0.01) {
    params.set('wall', String(input.wallThicknessIn));
  }
  params.set('soil', input.soilType);
  params.set('spacing', String(input.emitterSpacingIn));
  params.set('flow', String(input.emitterFlowGph));
  return appendUnit(params, unit);
}

// ---------------------------------------------------------------------------
// 2. Quarter-Inch Run Check (/quarter-inch-run-check/)
// ---------------------------------------------------------------------------
export function parseRunCheckParams(
  search: URLSearchParams | string
): ParsedToolParams<RunCheckInput> {
  const params = toSearchParams(search);
  const patch: Partial<RunCheckInput> = {};

  const run = parseFiniteInRange(params, 'run', 4, 60);
  if (run !== undefined) patch.totalRunLengthFt = Math.round(run);

  const spacing = Number(params.get('spacing'));
  if (spacing === 6 || spacing === 9 || spacing === 12 || spacing === 18) {
    patch.emitterSpacingIn = spacing as RunEmitterSpacingIn;
  }

  const flowRaw = params.get('flow');
  if (flowRaw !== null) {
    const flow = Number(flowRaw);
    if (flow === 0.5 || flow === 1 || flow === 2) {
      patch.emitterFlowGph = flow as RunEmitterFlowGph;
    }
  }

  const feed = params.get('feed');
  if (feed === 'end-feed' || feed === 'center-feed') {
    patch.feedTopology = feed as FeedTopology;
  }

  const psi = parseFiniteInRange(params, 'psi', 15, 35);
  if (psi !== undefined) patch.inletPressurePsi = Math.round(psi);

  const elev = parseFiniteInRange(params, 'elev', -6, 10);
  if (elev !== undefined) patch.elevationChangeFt = elev;

  const etype = params.get('etype');
  if (etype === 'non-pc' || etype === 'pc') {
    patch.emitterType = etype as EmitterType;
  }

  const unit = parseUnitParam(params);
  const hasParams = Object.keys(patch).length > 0 || unit !== undefined;
  return { patch, hasParams, unit };
}

export function serializeRunCheckParams(
  input: RunCheckInput,
  unit: UnitSystem = 'us'
): URLSearchParams {
  const params = new URLSearchParams();
  params.set('run', String(input.totalRunLengthFt));
  params.set('spacing', String(input.emitterSpacingIn));
  params.set('flow', String(input.emitterFlowGph));
  params.set('feed', input.feedTopology);
  params.set('psi', String(input.inletPressurePsi));
  params.set('elev', String(input.elevationChangeFt));
  params.set('etype', input.emitterType);
  return appendUnit(params, unit);
}

// ---------------------------------------------------------------------------
// 3. Zone GPH & Runtime (/zone-gph-runtime/)
// ---------------------------------------------------------------------------
export function parseZoneRuntimeParams(
  search: URLSearchParams | string
): ParsedToolParams<ZoneRuntimeInput> {
  const params = toSearchParams(search);
  const patch: Partial<ZoneRuntimeInput> = {};

  const gpm = parseFiniteInRange(params, 'gpm', 2, 12);
  if (gpm !== undefined) patch.spigotGpm = Number(gpm.toFixed(1));

  const mainRaw = params.get('main');
  if (mainRaw === '0.5' || mainRaw === '0.75') {
    patch.mainlineSizeIn = Number(mainRaw) as MainlineSizeIn;
  }

  const target = parseFiniteInRange(params, 'target', 0.5, 2.5);
  if (target !== undefined) patch.weeklyTargetInches = Number(target.toFixed(2));

  const days = parseFiniteInRange(params, 'days', 1, 7);
  if (days !== undefined) patch.wateringDaysPerWeek = Math.round(days);

  const { fromShape, origAreaSqFt } = parseFromMeta(params);

  const bedsRaw = params.get('beds');
  if (bedsRaw) {
    const parsedBeds: ZoneBedInput[] = [];
    const records = bedsRaw.split(';').slice(0, 8);
    records.forEach((rec, idx) => {
      const parts = rec.split('~');
      if (parts.length < 5) return;
      const len = Number(parts[0]);
      const wid = Number(parts[1]);
      const soil = parseSoil(parts[2] ?? null);
      const sp = Number(parts[3]);
      const fl = Number(parts[4]);
      if (
        !Number.isFinite(len) ||
        !Number.isFinite(wid) ||
        !soil ||
        !(sp === 6 || sp === 9 || sp === 12 || sp === 18) ||
        !(fl === 0.5 || fl === 1)
      ) {
        return;
      }
      let decodedName = `Raised Bed ${idx + 1}`;
      if (parts[5]) {
        try {
          const d = decodeURIComponent(parts[5]).trim();
          if (d) decodedName = d.slice(0, 40);
        } catch {
          // Ignore malformed encoded bed name
        }
      }
      parsedBeds.push({
        id: `bed-url-${idx + 1}`,
        name: decodedName,
        lengthFt: Math.min(24, Math.max(2, len)),
        widthFt: Math.min(8, Math.max(1.5, wid)),
        soilType: soil,
        emitterSpacingIn: sp as EmitterSpacingIn,
        emitterFlowGph: fl as EmitterFlowGph,
      });
    });
    if (parsedBeds.length > 0) {
      patch.beds = parsedBeds;
    }
  } else {
    // Single-bed handoff shortcut from Drip Grid / Lumber / Soil / Square Foot
    const l = parseFiniteInRange(params, 'l', 2, 24);
    const w = parseFiniteInRange(params, 'w', 1.5, 8);
    const soil = parseSoil(params.get('soil'));
    const spNum = Number(params.get('spacing'));
    const flNum = Number(params.get('flow'));
    if (l !== undefined || w !== undefined || soil !== undefined) {
      const defaultName =
        fromShape === 'l-shape'
          ? 'L-Shape Bed (Area-Matched)'
          : fromShape === 'u-shape'
            ? 'U-Shape Bed (Area-Matched)'
            : 'Raised Bed 1';
      patch.beds = [
        {
          id: 'bed-handoff-1',
          name: defaultName,
          lengthFt: l ?? 8,
          widthFt: w ?? 4,
          soilType: soil ?? 'loam',
          emitterSpacingIn:
            spNum === 6 || spNum === 9 || spNum === 12 || spNum === 18
              ? (spNum as EmitterSpacingIn)
              : 12,
          emitterFlowGph: flNum === 1 ? 1.0 : 0.5,
        },
      ];
    }
  }

  const unit = parseUnitParam(params);
  const hasParams = Object.keys(patch).length > 0 || unit !== undefined;
  return { patch, hasParams, fromShape, origAreaSqFt, unit };
}

export function serializeZoneRuntimeParams(
  input: ZoneRuntimeInput,
  unit: UnitSystem = 'us'
): URLSearchParams {
  const params = new URLSearchParams();
  params.set('gpm', String(input.spigotGpm));
  params.set('main', String(input.mainlineSizeIn));
  params.set('target', String(input.weeklyTargetInches));
  params.set('days', String(input.wateringDaysPerWeek));
  const bedsEncoded = input.beds
    .slice(0, 8)
    .map(
      (b) =>
        `${b.lengthFt}~${b.widthFt}~${b.soilType}~${b.emitterSpacingIn}~${b.emitterFlowGph}~${encodeURIComponent(
          b.name
        )}`
    )
    .join(';');
  params.set('beds', bedsEncoded);
  return appendUnit(params, unit);
}

// ---------------------------------------------------------------------------
// 4. Square Foot Gardening (/square-foot-grid/)
// ---------------------------------------------------------------------------
const CROP_TO_CHAR: Record<CropId, string> = {
  tomato: 't',
  pepper: 'p',
  lettuce: 'l',
  basil: 'b',
  'bush-bean': 'n',
  spinach: 's',
  carrot: 'c',
  radish: 'r',
};

const CHAR_TO_CROP: Record<string, CropId | null> = {
  t: 'tomato',
  p: 'pepper',
  l: 'lettuce',
  b: 'basil',
  n: 'bush-bean',
  s: 'spinach',
  c: 'carrot',
  r: 'radish',
  '.': null,
};

export function parseSquareFootParams(
  search: URLSearchParams | string
): ParsedToolParams<SquareFootParamState> {
  const params = toSearchParams(search);
  const patch: Partial<SquareFootParamState> = {};

  const l = parseFiniteInRange(params, 'l', 2, 12);
  if (l !== undefined) patch.lengthFt = Math.round(l);

  const w = parseFiniteInRange(params, 'w', 2, 6);
  if (w !== undefined) patch.widthFt = Math.round(w);

  const soil = parseSoil(params.get('soil'));
  if (soil) patch.soilType = soil;

  const sp = Number(params.get('spacing'));
  if (sp === 6 || sp === 12) {
    patch.dripSpacingIn = sp;
  }

  const gridRaw = params.get('grid');
  if (gridRaw && patch.lengthFt !== undefined && patch.widthFt !== undefined) {
    const expectedLen = patch.lengthFt * patch.widthFt;
    if (gridRaw.length === expectedLen && [...gridRaw].every((ch) => ch in CHAR_TO_CROP)) {
      patch.squares = [...gridRaw].map((ch) => CHAR_TO_CROP[ch] ?? null);
    }
  }

  const { fromShape, origAreaSqFt } = parseFromMeta(params);
  const unit = parseUnitParam(params);
  const hasParams = Object.keys(patch).length > 0 || unit !== undefined;
  return { patch, hasParams, fromShape, origAreaSqFt, unit };
}

export function serializeSquareFootParams(
  input: SquareFootParamState,
  unit: UnitSystem = 'us'
): URLSearchParams {
  const params = new URLSearchParams();
  params.set('l', String(input.lengthFt));
  params.set('w', String(input.widthFt));
  params.set('soil', input.soilType);
  params.set('spacing', String(input.dripSpacingIn));
  const grid = input.squares.map((c) => (c ? CROP_TO_CHAR[c] : '.')).join('');
  params.set('grid', grid);
  return appendUnit(params, unit);
}

// ---------------------------------------------------------------------------
// 5. Lumber Cut List (/lumber-cut/)
// ---------------------------------------------------------------------------
export function parseLumberCutParams(
  search: URLSearchParams | string
): ParsedToolParams<LumberCutInput> {
  const params = toSearchParams(search);
  const patch: Partial<LumberCutInput> = {};

  const l = parseFiniteInRange(params, 'l', 2, 16);
  if (l !== undefined) patch.lengthFt = Math.round(l);

  const w = parseFiniteInRange(params, 'w', 2, 6);
  if (w !== undefined) patch.widthFt = Number((Math.round(w * 2) / 2).toFixed(1));

  const profile = params.get('profile');
  if (profile === '2x6' || profile === '2x8' || profile === '2x10' || profile === '2x12') {
    patch.boardProfile = profile;
  }

  const tiers = Number(params.get('tiers'));
  if (tiers === 1 || tiers === 2 || tiers === 3) {
    patch.tiers = tiers;
  }

  const joinery = params.get('joinery');
  if (joinery === 'butt-joint' || joinery === 'corner-post') {
    patch.joinery = joinery as JoineryType;
  }

  const stock = Number(params.get('stock'));
  if (stock === 8 || stock === 10 || stock === 12) {
    patch.stockLengthFt = stock;
  }

  const kerf = parseFiniteInRange(params, 'kerf', 0, 0.25);
  if (kerf !== undefined) patch.kerfIn = kerf;

  const wood = params.get('wood');
  if (wood === 'cedar' || wood === 'douglas-fir' || wood === 'redwood') {
    patch.woodSpecies = wood as WoodSpecies;
  }

  const { fromShape, origAreaSqFt } = parseFromMeta(params);
  const unit = parseUnitParam(params);
  const hasParams = Object.keys(patch).length > 0 || unit !== undefined;
  return { patch, hasParams, fromShape, origAreaSqFt, unit };
}

export function serializeLumberCutParams(
  input: LumberCutInput,
  unit: UnitSystem = 'us'
): URLSearchParams {
  const params = new URLSearchParams();
  params.set('l', String(input.lengthFt));
  params.set('w', String(input.widthFt));
  params.set('profile', input.boardProfile);
  params.set('tiers', String(input.tiers));
  params.set('joinery', input.joinery);
  params.set('stock', String(input.stockLengthFt));
  params.set('kerf', String(input.kerfIn));
  params.set('wood', input.woodSpecies);
  return appendUnit(params, unit);
}

// ---------------------------------------------------------------------------
// 6. Soil Mix (/soil-mix/)
// ---------------------------------------------------------------------------
export function parseSoilMixParams(
  search: URLSearchParams | string
): ParsedToolParams<SoilMixInput> {
  const params = toSearchParams(search);
  const patch: Partial<SoilMixInput> = {};

  const l = parseFiniteInRange(params, 'l', 2, 24);
  if (l !== undefined) patch.lengthFt = Number((Math.round(l * 2) / 2).toFixed(1));

  const w = parseFiniteInRange(params, 'w', 1.5, 8);
  if (w !== undefined) patch.widthFt = Number((Math.round(w * 2) / 2).toFixed(1));

  const h = parseFiniteInRange(params, 'h', 6, 36);
  if (h !== undefined) patch.heightIn = Math.round(h);

  const count = parseFiniteInRange(params, 'count', 1, 12);
  if (count !== undefined) patch.bedCount = Math.round(count);

  const wall = parseFiniteInRange(params, 'wall', 0.1, 3.5);
  if (wall !== undefined) patch.wallThicknessIn = wall;

  const corner = params.get('corner');
  if (corner === 'rounded' || corner === 'square') {
    patch.cornerStyle = corner;
  }

  const head = parseFiniteInRange(params, 'head', 0, 4);
  if (head !== undefined) patch.topHeadspaceIn = head;

  const filler = parseFiniteInRange(params, 'filler', 0, 16);
  if (filler !== undefined) patch.bottomFillerIn = filler;

  const recipe = params.get('recipe');
  if (recipe === 'mels-mix' || recipe === 'topsoil-compost' || recipe === 'container-light') {
    patch.recipe = recipe as SoilRecipeId;
  }

  const bagRaw = params.get('bag');
  if (bagRaw !== null) {
    const bag = Number(bagRaw);
    if (bag === 1 || bag === 1.5 || bag === 2) {
      patch.bagSizeCuFt = bag as 1.0 | 1.5 | 2.0;
    }
  }

  const settle = params.get('settle');
  if (settle === '0' || settle === '1') {
    patch.includeSettlingBuffer = settle === '1';
  }

  const { fromShape, origAreaSqFt } = parseFromMeta(params);
  const unit = parseUnitParam(params);
  const hasParams = Object.keys(patch).length > 0 || unit !== undefined;
  return { patch, hasParams, fromShape, origAreaSqFt, unit };
}

export function serializeSoilMixParams(
  input: SoilMixInput,
  unit: UnitSystem = 'us'
): URLSearchParams {
  const params = new URLSearchParams();
  params.set('l', String(input.lengthFt));
  params.set('w', String(input.widthFt));
  params.set('h', String(input.heightIn));
  params.set('count', String(input.bedCount));
  params.set('wall', String(input.wallThicknessIn));
  params.set('head', String(input.topHeadspaceIn));
  params.set('filler', String(input.bottomFillerIn));
  params.set('recipe', input.recipe);
  params.set('bag', String(input.bagSizeCuFt));
  params.set('settle', input.includeSettlingBuffer ? '1' : '0');
  if (input.cornerStyle === 'rounded') {
    params.set('corner', 'rounded');
  }
  return appendUnit(params, unit);
}

// ---------------------------------------------------------------------------
// URL Builders & Cross-Tool Links
// ---------------------------------------------------------------------------
export function buildToolHref(pathname: string, params: URLSearchParams): string {
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export function buildFullShareUrl(
  pathname: string,
  params: URLSearchParams,
  origin?: string
): string {
  const baseOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : SITE_URL);
  return `${baseOrigin}${buildToolHref(pathname, params)}`;
}

export function buildCrossToolLinks(ctx: CrossToolContext): CrossToolLinkItem[] {
  const isNonRect =
    (ctx.bedShape === 'l-shape' || ctx.bedShape === 'u-shape') &&
    typeof ctx.interiorAreaSqFt === 'number' &&
    ctx.interiorAreaSqFt > 0;

  const baseL = ctx.lengthFt ?? 8;
  const baseW = ctx.widthFt ?? 4;
  const baseH = ctx.heightIn ?? 12;
  const soil = ctx.soilType ?? 'loam';
  const spacing = ctx.emitterSpacingIn ?? 12;
  const flow = ctx.emitterFlowGph ?? 0.5;
  const runFt = ctx.lateralRunLengthFt ?? Math.min(60, Math.max(4, Math.round(baseL)));

  const isMetal = ctx.wallThicknessIn !== undefined && ctx.wallThicknessIn <= 0.25;
  const items: CrossToolLinkItem[] = [];

  if (ctx.currentTool !== 'drip-grid') {
    const p = new URLSearchParams();
    p.set('l', String(Math.min(24, Math.max(2, Number((Math.round(baseL * 2) / 2).toFixed(1))))));
    p.set('w', String(Math.min(8, Math.max(1.5, Number((Math.round(baseW * 2) / 2).toFixed(1))))));
    p.set('h', String(Math.min(36, Math.max(6, Math.round(baseH)))));
    if (isMetal) p.set('wall', '0.1');
    p.set('soil', soil);
    p.set('spacing', String(spacing));
    if (flow === 0.5 || flow === 1.0) p.set('flow', String(flow));
    appendUnit(p, ctx.unit);
    items.push({
      id: 'drip-grid',
      label: 'Drip Grid Planner',
      subtitle: `${formatBedDims(baseW, baseL, ctx.unit)} wetting & BOM`,
      href: buildToolHref('/', p),
    });
  }

  if (ctx.currentTool !== 'lumber-cut') {
    const rect = isNonRect
      ? computeEquivalentRectForArea(ctx.interiorAreaSqFt!, {
          minLengthFt: 2,
          maxLengthFt: 16,
          lengthStep: 1,
          minWidthFt: 2,
          maxWidthFt: 6,
          widthStep: 0.5,
        })
      : {
          lengthFt: Math.min(16, Math.max(2, Math.round(baseL))),
          widthFt: Math.min(6, Math.max(2, Number((Math.round(baseW * 2) / 2).toFixed(1)))),
          actualInteriorAreaSqFt: 0,
        };
    const lumberSpec = inferLumberHeightSpec(baseH);
    const p = new URLSearchParams();
    p.set('l', String(rect.lengthFt));
    p.set('w', String(rect.widthFt));
    p.set('profile', lumberSpec.boardProfile);
    p.set('tiers', String(lumberSpec.tiers));
    if (isNonRect) {
      p.set('from', ctx.bedShape!);
      p.set('origArea', String(Number(ctx.interiorAreaSqFt!.toFixed(2))));
    }
    appendUnit(p, ctx.unit);
    items.push({
      id: 'lumber-cut',
      label: 'Lumber Cut List',
      subtitle: isNonRect
        ? `Area-matched ${formatBedDims(rect.widthFt, rect.lengthFt, ctx.unit)} rect`
        : `${formatBedDims(rect.widthFt, rect.lengthFt, ctx.unit)} • ${lumberSpec.tiers}× ${lumberSpec.boardProfile}`,
      href: buildToolHref('/lumber-cut/', p),
    });
  }

  if (ctx.currentTool !== 'soil-mix') {
    const rect = isNonRect
      ? computeEquivalentRectForArea(ctx.interiorAreaSqFt!, {
          minLengthFt: 2,
          maxLengthFt: 24,
          lengthStep: 0.5,
          minWidthFt: 1.5,
          maxWidthFt: 8,
          widthStep: 0.5,
          wallThicknessIn: isMetal ? 0.1 : 1.5,
        })
      : {
          lengthFt: Math.min(24, Math.max(2, Number((Math.round(baseL * 2) / 2).toFixed(1)))),
          widthFt: Math.min(8, Math.max(1.5, Number((Math.round(baseW * 2) / 2).toFixed(1)))),
          actualInteriorAreaSqFt: 0,
        };
    const p = new URLSearchParams();
    p.set('l', String(rect.lengthFt));
    p.set('w', String(rect.widthFt));
    p.set('h', String(Math.min(36, Math.max(6, Math.round(baseH)))));
    if (isMetal) {
      p.set('wall', '0.1');
      p.set('corner', ctx.cornerStyle ?? 'rounded');
    }
    if (isNonRect) {
      p.set('from', ctx.bedShape!);
      p.set('origArea', String(Number(ctx.interiorAreaSqFt!.toFixed(2))));
    }
    appendUnit(p, ctx.unit);
    items.push({
      id: 'soil-mix',
      label: "Soil & Mel's Mix",
      subtitle: isNonRect
        ? `Area-matched ${formatBedDims(rect.widthFt, rect.lengthFt, ctx.unit)} (${formatAreaSqFt(ctx.interiorAreaSqFt!, ctx.unit)})`
        : `${formatBedDims(rect.widthFt, rect.lengthFt, ctx.unit)} × ${formatInches(Math.round(baseH), ctx.unit)} cavity`,
      href: buildToolHref('/soil-mix/', p),
    });
  }

  if (ctx.currentTool !== 'square-foot') {
    const rect = isNonRect
      ? computeEquivalentRectForArea(ctx.interiorAreaSqFt!, {
          minLengthFt: 2,
          maxLengthFt: 12,
          lengthStep: 1,
          minWidthFt: 2,
          maxWidthFt: 6,
          widthStep: 1,
        })
      : {
          lengthFt: Math.min(12, Math.max(2, Math.round(baseL))),
          widthFt: Math.min(6, Math.max(2, Math.round(baseW))),
          actualInteriorAreaSqFt: 0,
        };
    const p = new URLSearchParams();
    p.set('l', String(rect.lengthFt));
    p.set('w', String(rect.widthFt));
    p.set('soil', soil);
    p.set('spacing', String(spacing === 6 ? 6 : 12));
    if (isNonRect) {
      p.set('from', ctx.bedShape!);
      p.set('origArea', String(Number(ctx.interiorAreaSqFt!.toFixed(2))));
    }
    appendUnit(p, ctx.unit);
    items.push({
      id: 'square-foot',
      label: 'Square Foot Grid',
      subtitle: isNonRect
        ? `Area-matched ${formatBedDims(rect.widthFt, rect.lengthFt, ctx.unit)} (${rect.widthFt * rect.lengthFt} sq)`
        : `${rect.widthFt * rect.lengthFt} squares • crop layout`,
      href: buildToolHref('/square-foot-grid/', p),
    });
  }

  if (ctx.currentTool !== 'run-check') {
    const p = new URLSearchParams();
    p.set('run', String(Math.min(60, Math.max(4, Math.round(runFt)))));
    p.set('spacing', String(spacing));
    p.set('flow', String(flow));
    appendUnit(p, ctx.unit);
    items.push({
      id: 'run-check',
      label: '1/4" Run Check',
      subtitle: `${formatTubingLength(Math.min(60, Math.max(4, Math.round(runFt))), ctx.unit)} lateral PSI check`,
      href: buildToolHref('/quarter-inch-run-check/', p),
    });
  }

  if (ctx.currentTool !== 'zone-gph') {
    const rect = isNonRect
      ? computeEquivalentRectForArea(ctx.interiorAreaSqFt!, {
          minLengthFt: 2,
          maxLengthFt: 24,
          lengthStep: 1,
          minWidthFt: 1.5,
          maxWidthFt: 8,
          widthStep: 0.5,
        })
      : {
          lengthFt: Math.min(24, Math.max(2, Math.round(baseL))),
          widthFt: Math.min(8, Math.max(1.5, Number((Math.round(baseW * 2) / 2).toFixed(1)))),
          actualInteriorAreaSqFt: 0,
        };
    const p = new URLSearchParams();
    p.set('l', String(rect.lengthFt));
    p.set('w', String(rect.widthFt));
    p.set('soil', soil);
    p.set('spacing', String(spacing));
    p.set('flow', String(flow === 1 || flow === 0.5 ? flow : 0.5));
    if (isNonRect) {
      p.set('from', ctx.bedShape!);
      p.set('origArea', String(Number(ctx.interiorAreaSqFt!.toFixed(2))));
    }
    appendUnit(p, ctx.unit);
    items.push({
      id: 'zone-gph',
      label: 'Zone GPH & Timer',
      subtitle: isNonRect
        ? `Area-matched ${formatBedDims(rect.widthFt, rect.lengthFt, ctx.unit)} timer`
        : `${formatBedDims(rect.widthFt, rect.lengthFt, ctx.unit)} weekly runtime`,
      href: buildToolHref('/zone-gph-runtime/', p),
    });
  }

  return items;
}

// ---------------------------------------------------------------------------
// Active Share URL Provider Registry (used by navbar Share button)
// ---------------------------------------------------------------------------
let activeShareProvider: (() => string) | null = null;

export function registerActiveShareUrlProvider(provider: () => string): () => void {
  activeShareProvider = provider;
  return () => {
    if (activeShareProvider === provider) {
      activeShareProvider = null;
    }
  };
}

export function getActiveShareUrl(unit: UnitSystem): string {
  if (activeShareProvider) {
    return activeShareProvider();
  }
  if (typeof window === 'undefined') return `${SITE_URL}/`;
  const url = new URL(window.location.href);
  if (unit === 'metric') {
    url.searchParams.set('unit', 'metric');
  }
  return url.toString();
}
