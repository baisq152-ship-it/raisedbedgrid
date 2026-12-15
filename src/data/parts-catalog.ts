export type PartCategory =
  | 'tubing'
  | 'fittings'
  | 'pressure-filtration'
  | 'anchors';

export interface PartCatalogItem {
  id: string;
  name: string;
  shortName: string;
  category: PartCategory;
  spec: string;
  unit: 'ft' | 'pcs' | 'unit';
  unitPriceUsd: number;
  affiliateUrl: string | null;
  notes: string;
}

/**
 * Centralized irrigation hardware catalog.
 * Set `affiliateUrl` per part when Amazon Associates or hardware partner links are ready.
 */
export const PARTS_CATALOG = {
  'poly-manifold-half-in': {
    id: 'poly-manifold-half-in',
    name: '1/2" Poly Distribution Tubing (.700" OD / .600" ID)',
    shortName: '1/2" Manifold Poly',
    category: 'tubing',
    spec: 'UV-stabilized LDPE mainline header',
    unit: 'ft',
    unitPriceUsd: 0.45,
    affiliateUrl: null,
    notes: 'Connects faucet regulator/filter assembly to 1/4" emitter laterals.',
  },
  'drip-tubing-quarter-in': {
    id: 'drip-tubing-quarter-in',
    name: '1/4" Inline Emitter Drip Tubing (Pressure-Compensating)',
    shortName: '1/4" Drip Tubing',
    category: 'tubing',
    spec: '0.250" OD brown dripper line with pre-installed emitters',
    unit: 'ft',
    unitPriceUsd: 0.35,
    affiliateUrl: null,
    notes: 'Keep single runs <= 30 ft and <= 30 GPH per CSU Extension guidelines.',
  },
  'barbed-tee-quarter-in': {
    id: 'barbed-tee-quarter-in',
    name: '1/4" Barbed Manifold Coupling / Tee',
    shortName: '1/4" Barbed Connectors',
    category: 'fittings',
    spec: 'Punch-in barbed connector for 1/2" mainline to 1/4" laterals',
    unit: 'pcs',
    unitPriceUsd: 0.45,
    affiliateUrl: null,
    notes: 'One per lateral row tapped into the 1/2" poly manifold.',
  },
  'manifold-elbow-half-in': {
    id: 'manifold-elbow-half-in',
    name: '1/2" Compression / Barbed Elbows & Figure-8 End Clamps',
    shortName: '1/2" Elbows & Clamps',
    category: 'fittings',
    spec: '90-degree manifold turns & flushable end clamps',
    unit: 'pcs',
    unitPriceUsd: 1.5,
    affiliateUrl: null,
    notes: 'Turns supply riser into bed header and caps the manifold tail.',
  },
  'end-plug-quarter-in': {
    id: 'end-plug-quarter-in',
    name: '1/4" Goof Plugs / Line End Caps',
    shortName: '1/4" End Plugs',
    category: 'fittings',
    spec: 'Acetal barbed plug for sealing lateral ends',
    unit: 'pcs',
    unitPriceUsd: 0.25,
    affiliateUrl: null,
    notes: 'One plug per lateral row; also seals accidental punch holes.',
  },
  'pressure-regulator-25psi': {
    id: 'pressure-regulator-25psi',
    name: '25 PSI Inline Pressure Regulator (3/4" FHT)',
    shortName: '25 PSI Regulator',
    category: 'pressure-filtration',
    spec: 'Drops 40–80 PSI household tap down to 25 PSI drip rating',
    unit: 'unit',
    unitPriceUsd: 9.5,
    affiliateUrl: null,
    notes: 'Essential to prevent 1/4" fittings from blowing off under tap pressure.',
  },
  'inline-filter-200mesh': {
    id: 'inline-filter-200mesh',
    name: '200-Mesh Inline Y-Filter / Screen (3/4" Hose Thread)',
    shortName: '200-Mesh Filter',
    category: 'pressure-filtration',
    spec: 'Stainless screen (75 micron) protects inline emitters from grit',
    unit: 'unit',
    unitPriceUsd: 8.5,
    affiliateUrl: null,
    notes: 'Install upstream of the pressure regulator.',
  },
  'fht-to-poly-adapter': {
    id: 'fht-to-poly-adapter',
    name: '3/4" FHT Swivel to 1/2" Poly Compression Adapter',
    shortName: 'Hose-to-Poly Adapter',
    category: 'fittings',
    spec: 'Connects 25 PSI regulator outlet to 1/2" poly riser',
    unit: 'unit',
    unitPriceUsd: 3.25,
    affiliateUrl: null,
    notes: 'Includes rubber hose washer for leak-free hand tightening.',
  },
  'tubing-stakes-6in': {
    id: 'tubing-stakes-6in',
    name: '6" Galvanized / UV-Nylon Drip Tubing Hold-Down Stakes',
    shortName: '6" Hold-Down Stakes',
    category: 'anchors',
    spec: 'Anchors 1/4" drip rows & 1/2" header flush to soil surface',
    unit: 'pcs',
    unitPriceUsd: 0.25,
    affiliateUrl: null,
    notes: 'Space every 3–4 ft along lateral rows and at corners.',
  },
  'hose-timer-single-zone': {
    id: 'hose-timer-single-zone',
    name: 'Digital Hose-End Drip Irrigation Timer (3/4" FHT)',
    shortName: 'Hose-End Timer',
    category: 'pressure-filtration',
    spec: 'Programmable 1–240 min runtime, rain-delay capable',
    unit: 'unit',
    unitPriceUsd: 34.0,
    affiliateUrl: null,
    notes: 'Mounts upstream of 200-mesh filter & 25 PSI regulator.',
  },
  'mainline-tee-half-in': {
    id: 'mainline-tee-half-in',
    name: '1/2" Poly Mainline Compression / Barbed Tee',
    shortName: '1/2" Mainline Tee',
    category: 'fittings',
    spec: 'Splits 1/2" distribution trunk to multiple raised beds',
    unit: 'pcs',
    unitPriceUsd: 1.85,
    affiliateUrl: null,
    notes: 'Use one per branch bed along the trunk line.',
  },
  'shutoff-valve-half-in': {
    id: 'shutoff-valve-half-in',
    name: '1/2" Inline Drip Shutoff Valve (Per-Bed Isolation)',
    shortName: '1/2" Bed Shutoff',
    category: 'fittings',
    spec: 'Quarter-turn valve to isolate beds after harvest',
    unit: 'pcs',
    unitPriceUsd: 2.75,
    affiliateUrl: null,
    notes: 'Optional per-bed flow balancing and seasonal shutoff.',
  },
} as const satisfies Record<string, PartCatalogItem>;

export type PartId = keyof typeof PARTS_CATALOG;
