export interface ToolRouteMeta {
  id: string;
  navLabel: string;
  href: string;
  title: string;
  description: string;
  lastmod: string;
  phase: 1 | 2 | 3;
}

export interface StaticRouteMeta {
  href: string;
  priority: string;
  lastmod: string;
}

export const TOOL_ROUTES: ToolRouteMeta[] = [
  {
    id: 'drip-grid',
    navLabel: 'Drip Grid',
    href: '/',
    title: 'Raised Bed Drip Irrigation Layout Planner | RaisedBedGrid',
    description:
      'Free real-time SVG drip irrigation planner for raised garden beds. Model soil wetting overlap, detect dry spots, and print your 1-page hardware blueprint.',
    lastmod: '2026-12-14',
    phase: 1,
  },
  {
    id: 'quarter-inch-run-check',
    navLabel: '1/4" Run Check',
    href: '/quarter-inch-run-check/',
    title: '1/4" Drip Tubing Max Length & PSI Check | RaisedBedGrid',
    description:
      'Verify 1/4-inch drip tubing run length and GPH friction limits against CSU Extension 30 ft / 30 GPH standards before laying out raised bed laterals.',
    lastmod: '2026-12-14',
    phase: 2,
  },
  {
    id: 'zone-gph-runtime',
    navLabel: 'Zone GPH',
    href: '/zone-gph-runtime/',
    title: 'Zone GPH Flow & Drip Timer Calculator | RaisedBedGrid',
    description:
      'Calculate total irrigation zone GPH across multiple raised beds and convert emitter output into exact weekly drip timer minutes.',
    lastmod: '2026-12-14',
    phase: 2,
  },
  {
    id: 'square-foot-grid',
    navLabel: 'Square Foot',
    href: '/square-foot-grid/',
    title: 'Square Foot Gardening & Drip Grid Planner | RaisedBedGrid',
    description:
      'Align 12-inch square foot planting grids with 1/4-inch drip emitter rows for tomatoes, greens, and root crops without dry corners.',
    lastmod: '2026-12-14',
    phase: 3,
  },
  {
    id: 'lumber-cut',
    navLabel: 'Lumber Cut',
    href: '/lumber-cut/',
    title: 'Raised Bed Lumber Cut List & Nesting | RaisedBedGrid',
    description:
      'Generate exact cedar lumber cut lists using US nominal-to-actual dimensions (2x6, 2x8, 2x12) with zero-waste board nesting.',
    lastmod: '2026-12-14',
    phase: 3,
  },
  {
    id: 'soil-mix',
    navLabel: 'Soil Mix',
    href: '/soil-mix/',
    title: "Raised Bed Soil Volume & Mel's Mix Calculator | RaisedBedGrid",
    description:
      "Calculate cubic feet, cubic yards, bagged potting soil counts, and 1/3 compost, peat/coir, vermiculite Mel's Mix ratios for any raised bed.",
    lastmod: '2026-12-14',
    phase: 3,
  },
];

export const STATIC_ROUTES: StaticRouteMeta[] = [
  { href: '/about/', priority: '0.4', lastmod: '2026-12-14' },
  { href: '/privacy/', priority: '0.4', lastmod: '2026-12-13' },
  { href: '/terms/', priority: '0.4', lastmod: '2026-12-13' },
];
