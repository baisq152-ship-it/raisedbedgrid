import type { DripGridInput } from '../core/drip-grid';
import type { LumberCutInput } from '../core/lumber-cut';
import type { SoilMixInput } from '../core/soil-mix';

export interface PresetFaq {
  question: string;
  answer: string;
}

export interface PresetPlanBase {
  slug: string;
  href: `/plans/${string}/`;
  sizeLabel: string;
  categoryLabel: 'Drip Irrigation' | 'Lumber Cut List' | "Soil & Mel's Mix";
  bedConstruction?: 'wood' | 'metal-modular';
  brandDisclaimer?: string;
  parentToolHref: '/' | '/lumber-cut/' | '/soil-mix/';
  parentToolLabel: string;
  title: string;
  description: string;
  h1: string;
  subtitle: string;
  lastmod: string;
  engineeringNotes: {
    heading: string;
    intro: string;
    bullets: { label: string; detail: string }[];
  };
  pitfalls: {
    heading: string;
    items: { title: string; fix: string }[];
  };
  cropOrBuildGuide: {
    heading: string;
    summary: string;
    col1Label: string;
    col2Label: string;
    col3Label: string;
    rows: { zone: string; spec: string; note: string }[];
  };
  faqs: PresetFaq[];
  relatedSlugs: string[];
}

export interface DripPresetPlan extends PresetPlanBase {
  toolType: 'drip-grid';
  initialInput: DripGridInput;
}

export interface LumberPresetPlan extends PresetPlanBase {
  toolType: 'lumber-cut';
  initialInput: LumberCutInput;
}

export interface SoilPresetPlan extends PresetPlanBase {
  toolType: 'soil-mix';
  initialInput: SoilMixInput;
}

export type PresetPlan = DripPresetPlan | LumberPresetPlan | SoilPresetPlan;

export const PLANS_HUB_META = {
  href: '/plans/',
  title: 'Raised Garden Bed Blueprint Plans by Size | RaisedBedGrid',
  description:
    'Free printable raised bed drip, Vego & Birdies modular metal, L/U-shaped, cedar lumber cut list, and soil volume blueprints.',
  lastmod: '2026-12-14',
} as const;

const METAL_BRAND_DISCLAIMER =
  'Independent compatibility blueprint by RaisedBedGrid. Not affiliated with, sponsored by, or endorsed by Vego Garden or Birdies Garden Products. Verify final panel measurements against your kit manual.';

export const PRESET_PLANS: PresetPlan[] = [
  {
    slug: '4x8-drip-irrigation',
    href: '/plans/4x8-drip-irrigation/',
    toolType: 'drip-grid',
    sizeLabel: '4×8 ft',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: '4x8 Raised Bed Drip Irrigation Layout Plan | RaisedBedGrid',
    description:
      'Printable 4x8 raised bed drip irrigation blueprint with 4 lateral rows, 32 emitters, 100% loam wetting overlap, and a complete hardware BOM.',
    h1: '4×8 Raised Bed Drip Irrigation Layout Blueprint',
    subtitle:
      'Four 1/4" lateral rows spaced 12 inches apart across a 45" × 93" interior soil cavity deliver 16.0 GPH with 100% loam wetting overlap.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Why 4×8 Beds Use 4 Lateral Rows at 12" Spacing',
      intro:
        'A standard 4×8 ft bed framed with nominal 2-inch cedar (1.5 in actual thickness) has a 45 in × 93 in planting interior. Placing 4 rows on 12-inch centers keeps every outer emitter 4.5 in inside the timber wall.',
      bullets: [
        {
          label: 'Hydraulic Safety Margin',
          detail:
            'Each 8 ft lateral carries only 8 emitters (4.0 GPH total), staying well under the CSU Extension 30 ft / 30 GPH ceiling for 1/4" micro-tubing.',
        },
        {
          label: 'Manifold Orientation',
          detail:
            'Running the 1/2" poly header along the 4 ft short end minimizes rigid mainline bends and uses only 4 barbed tees.',
        },
        {
          label: 'Weekly Runtime',
          detail:
            'At 0.5 GPH per emitter (16.0 GPH bed total), 17 minutes delivers a 0.25-inch deep soak; 4 cycles per week meet a 1.0 in summer vegetable demand.',
        },
      ],
    },
    pitfalls: {
      heading: 'Common 4×8 Drip Irrigation Mistakes',
      items: [
        {
          title: 'Running only 2 drip lines down a 4 ft wide bed',
          fix: 'Two rows leave a 12-inch dry strip along the center and outer edges in sandy loam. Always run 4 rows for full root-zone coverage.',
        },
        {
          title: 'Skipping the 25 PSI pressure regulator on a hose bib',
          fix: 'Residential spigots average 50–75 PSI and will blow 1/4" barbed tees straight out of 1/2" poly tubing.',
        },
        {
          title: 'Connecting 4×8 beds in series with 1/4" tubing',
          fix: 'Always run 1/2" poly mainline from bed to bed and tee off 1/4" drip line inside each individual bed.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: '4×8 Drip Zone Planting & Emitter Pairing',
      summary:
        'Each 4×8 grid aligns cleanly with 32 Square Foot Gardening squares (8 columns × 4 rows), putting 1 emitter inside every 12" × 12" block.',
      col1Label: 'Bed Row',
      col2Label: 'Emitter Spec',
      col3Label: 'Best Crop Placement',
      rows: [
        {
          zone: 'Row 1 (North Edge)',
          spec: '8 × 0.5 GPH @ 12"',
          note: 'Trellised indeterminate tomatoes, pole beans, or cucumbers.',
        },
        {
          zone: 'Row 2 (Center-North)',
          spec: '8 × 0.5 GPH @ 12"',
          note: 'Bell peppers, bush beans, or compact brassicas (broccoli/kale).',
        },
        {
          zone: 'Row 3 (Center-South)',
          spec: '8 × 0.5 GPH @ 12"',
          note: 'Head lettuce, Swiss chard, spinach, and basil.',
        },
        {
          zone: 'Row 4 (South Edge)',
          spec: '8 × 0.5 GPH @ 12"',
          note: 'Carrots, radishes, scallions, and trailing herbs (thyme/marigold).',
        },
      ],
    },
    faqs: [
      {
        question: 'How many GPH does a 4×8 raised bed drip system use?',
        answer:
          'With 4 rows of 12-inch spaced 0.5 GPH inline emitters (32 emitters total), one 4×8 bed uses 16.0 GPH (0.27 GPM). A typical 200 GPH residential hose bib can easily run up to 12 identical 4×8 beds on a single zone.',
      },
      {
        question: 'Should I use 6-inch or 12-inch emitter spacing for a 4×8 bed?',
        answer:
          'Use 12-inch spacing in loam or clay soil (18–24 in wetting spread). Switch to 6-inch or 9-inch spacing if your bed uses coarse sandy soil or very fast-draining perlite-heavy potting mixes.',
      },
      {
        question: 'How many feet of 1/4" drip tubing do I need for a 4×8 bed?',
        answer:
          'Four 8-foot laterals require roughly 32 ft of 1/4" emitter tubing, plus 4–8 ft of 1/2" poly mainline along the header edge depending on where your faucet supply enters.',
      },
      {
        question: 'Can I bury the 1/4" drip lines under straw or wood-chip mulch?',
        answer:
          'Yes. Lay the 1/4" tubing directly on bare soil, stake every 2–3 ft with landscape staples, and cover with 2 inches of straw or shredded leaf mulch to cut surface evaporation.',
      },
    ],
    relatedSlugs: ['4x8-lumber-cut-list', '4x8-soil-calculator', '4x4-drip-irrigation', '3x6-drip-irrigation'],
  },
  {
    slug: '4x4-drip-irrigation',
    href: '/plans/4x4-drip-irrigation/',
    toolType: 'drip-grid',
    sizeLabel: '4×4 ft',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: '4x4 Raised Bed Drip Irrigation Layout Plan | RaisedBedGrid',
    description:
      'Compact 4x4 raised bed drip irrigation schematic with 4 emitter rows, 16 inline drippers (8.0 GPH total), and a printable hardware checklist.',
    h1: '4×4 Raised Bed Drip Irrigation Layout Blueprint',
    subtitle:
      'Square 16-square-foot raised beds use four 4-foot lateral runs (16 emitters, 8.0 GPH total) for effortless reach from every side.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 4,
      widthFt: 4,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Hydraulic Layout for Compact 4×4 Beds',
      intro:
        'A 4×4 ft square bed (45 in × 45 in interior) is the signature footprint of Square Foot Gardening. Even though the bed is only 4 ft long, keeping 4 separate 1/4" rows prevents tight U-turn kinks.',
      bullets: [
        {
          label: 'Zero Pressure Drop',
          detail:
            'Each 4 ft branch has only 4 emitters (2.0 GPH per row), meaning tail-end pressure stays virtually identical to the 25 PSI header.',
        },
        {
          label: 'Grid vs. Serpentine Loops',
          detail:
            'A 1/2" poly manifold along one edge with 4 straight 1/4" rows beats bending 1/4" tubing in 180-degree loops, which pinch off flow over summer.',
        },
        {
          label: 'Easy Multi-Bed Daisy Chaining',
          detail:
            'At just 8.0 GPH per 4×4 bed, you can link four or six 4×4 beds onto a single 1/2" poly trunk line without exceeding residential spigot flow.',
        },
      ],
    },
    pitfalls: {
      heading: '4×4 Drip Setup Mistakes to Avoid',
      items: [
        {
          title: 'Trying to snake one continuous 1/4" line back and forth',
          fix: 'Sharp 180-degree bends inside a 45-inch box kink 1/4" vinyl/poly tubing. Use a short 1/2" manifold and 4 straight laterals with goof plugs.',
        },
        {
          title: 'Using high-flow 2.0 GPH emitters in a small box',
          fix: 'Oversized emitters saturate shallow 4×4 corners before water spreads sideways; stick to 0.5 GPH or 1.0 GPH inline drippers.',
        },
        {
          title: 'Forgetting perimeter clearance from cedar walls',
          fix: 'Keep outer rows ~4.5 in off the lumber wall so roots stay inside moist soil instead of baking against sun-warmed wood.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: '4×4 Square-Foot Drip Grid Reference',
      summary:
        'Sixteen 12" × 12" squares align 1-to-1 with the 16 emitters in this schematic.',
      col1Label: 'Grid Strip',
      col2Label: 'Flow & Count',
      col3Label: 'Recommended Crops',
      rows: [
        {
          zone: 'Row 1 (Back / North)',
          spec: '4 × 0.5 GPH (2.0 GPH)',
          note: '4 indeterminate tomatoes or 4 trellised cucumber vines.',
        },
        {
          zone: 'Row 2 (Mid-Back)',
          spec: '4 × 0.5 GPH (2.0 GPH)',
          note: '4 sweet peppers or 16 bush bean plants (4 per square).',
        },
        {
          zone: 'Row 3 (Mid-Front)',
          spec: '4 × 0.5 GPH (2.0 GPH)',
          note: '16 romaine/butterhead lettuces or 36 spinach plants.',
        },
        {
          zone: 'Row 4 (Front / South)',
          spec: '4 × 0.5 GPH (2.0 GPH)',
          note: '64 radishes/carrots (16 per square) plus culinary herbs.',
        },
      ],
    },
    faqs: [
      {
        question: 'How much tubing do I need for one 4×4 raised bed?',
        answer:
          'You need roughly 16 ft of 1/4" emitter tubing (four 4-foot rows) and about 5 ft of 1/2" poly mainline for the header edge and riser.',
      },
      {
        question: 'Is a 1/2" mainline still worth it on a single 4×4 bed?',
        answer:
          'Yes, if you plan to add a second bed later or want kink-free straight rows. A 4-foot 1/2" manifold costs under $4 and makes winterizing or expanding effortless.',
      },
      {
        question: 'How long should I run drip irrigation on a 4×4 bed?',
        answer:
          'In loam soil with 0.5 GPH emitters, run 17 minutes per cycle (roughly 4 times per week in peak summer) to supply 1.0 inch of water per week.',
      },
      {
        question: 'Can I use 1/4" soaker hose instead of inline emitters?',
        answer:
          'Inline emitter tubing outperforms porous soaker hose because pressure-compensating drippers clog far less often and deliver uniform GPH from start to finish.',
      },
    ],
    relatedSlugs: ['4x4-lumber-cut-list', '4x4-soil-calculator', '4x8-drip-irrigation', '2x8-drip-irrigation'],
  },
  {
    slug: '2x8-drip-irrigation',
    href: '/plans/2x8-drip-irrigation/',
    toolType: 'drip-grid',
    sizeLabel: '2×8 ft',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: '2x8 Raised Bed Drip Irrigation Layout Plan | RaisedBedGrid',
    description:
      'Narrow 2x8 patio and fence-line raised bed drip layout with 2 lateral rows, 16 emitters (8.0 GPH), and zero overspray on walkways.',
    h1: '2×8 Narrow Raised Bed Drip Irrigation Blueprint',
    subtitle:
      'Designed for fence lines, patios, and single-side access: two 8-foot laterals deliver 8.0 GPH across a 21" × 93" soil trench.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 8,
      widthFt: 2,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Why Narrow 2×8 Beds Only Need 2 Drip Rows',
      intro:
        'After subtracting 3 inches for two 1.5 in lumber walls, a 2×8 ft bed has an interior width of just 21 inches. Two 1/4" lines spaced 10–12 inches apart easily wet the entire width in loam soil.',
      bullets: [
        {
          label: 'Zero Walkway Runoff',
          detail:
            'Targeted 0.5 GPH inline drippers keep patio pavers, deck boards, and gravel paths completely dry compared to micro-sprayers.',
        },
        {
          label: 'Edge-Wall Evaporation Guard',
          detail:
            'Because narrow beds have a higher wall-to-soil surface ratio, they dry faster on sunny afternoons—making automated timer cycles essential.',
        },
        {
          label: 'Compact 2-Tee Header',
          detail:
            'A 2 ft 1/2" poly manifold along one end needs just 2 barbed couplers and 2 goof plugs, cutting hardware cost to the bare minimum.',
        },
      ],
    },
    pitfalls: {
      heading: 'Narrow 2×8 Bed Watering Pitfalls',
      items: [
        {
          title: 'Using only a single center drip line in sandy mixes',
          fix: 'In fast-draining potting mix, a single center line leaves the front and back 5 inches bone dry. Stick with 2 parallel rows.',
        },
        {
          title: 'Running 1/4" lines directly from a timer without a 1/2" jumper',
          fix: 'Use a short 1/2" poly lead with a 25 PSI regulator and 200-mesh filter so fittings stay locked under summer heat.',
        },
        {
          title: 'Under-watering tall trellised crops in shallow 2×8 troughs',
          fix: 'Tomatoes and cucumbers against a sunny wall transpire heavily; step up to 1.0 GPH emitters or add an extra midday pulse during 90°F+ weeks.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: '2×8 Fence-Line & Patio Crop Layout',
      summary:
        'Sixteen 12" × 12" planting pockets arranged in two clean access rows.',
      col1Label: 'Bed Row',
      col2Label: 'Emitter Spec',
      col3Label: 'Ideal Crops for 2 ft Width',
      rows: [
        {
          zone: 'Back Row (Wall / Fence)',
          spec: '8 × 0.5 GPH @ 12"',
          note: 'Trellised snap peas, pole beans, cherry tomatoes, or mini cucumbers.',
        },
        {
          zone: 'Front Row (Path Side)',
          spec: '8 × 0.5 GPH @ 12"',
          note: 'Cut-and-come-again greens, bush basil, strawberries, or scallions.',
        },
      ],
    },
    faqs: [
      {
        question: 'Is 1 or 2 drip lines better for a 2-foot-wide raised bed?',
        answer:
          'Two parallel 1/4" lines spaced 10–12 inches apart give much more even root moisture than a single center line, especially when planting two rows of greens or herbs.',
      },
      {
        question: 'How many emitters are in a 2×8 raised bed layout?',
        answer:
          'At standard 12-inch emitter spacing, two 8-foot rows hold 16 emitters total (8.0 GPH with 0.5 GPH drippers).',
      },
      {
        question: 'Can I place a 2×8 drip bed on a balcony or concrete patio?',
        answer:
          'Yes, provided the bed has bottom drainage fabric/liner and you calibrate your timer so excess water does not pool on the patio.',
      },
      {
        question: 'What if my 2×8 bed is filled with lightweight Mel’s Mix?',
        answer:
          'Switch the soil preset above to Sand (12" spread) or tighten emitter spacing to 9 inches so the peat/vermiculite blend wets evenly from edge to edge.',
      },
    ],
    relatedSlugs: ['4x8-drip-irrigation', '3x6-drip-irrigation', '4x4-drip-irrigation'],
  },
  {
    slug: '3x6-drip-irrigation',
    href: '/plans/3x6-drip-irrigation/',
    toolType: 'drip-grid',
    sizeLabel: '3×6 ft',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: '3x6 Raised Bed Drip Irrigation Layout Plan | RaisedBedGrid',
    description:
      'Ergonomic 3x6 raised bed drip blueprint with 3 lateral rows, 18 inline emitters (9.0 GPH total), 100% loam coverage, and printable parts list.',
    h1: '3×6 Raised Bed Drip Irrigation Layout Blueprint',
    subtitle:
      'A 3-foot-wide ergonomic reach bed fits 3 parallel 1/4" drip lines (18 emitters, 9.0 GPH) inside a 33" × 69" soil cavity.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 6,
      widthFt: 3,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Why 3×6 Is the Ergonomic Sweet Spot for Drip Lines',
      intro:
        'With a 33-inch interior width, a 3×6 bed lets most gardeners reach the center square without stepping on soil—and 3 drip rows at 11–12 inch spacing eliminate dry center gaps.',
      bullets: [
        {
          label: '3-Row Symmetry',
          detail:
            'Centering Row 2 down the 18-inch midline while placing Rows 1 and 3 near the edges matches 18-square planting layouts.',
        },
        {
          label: 'Low 9.0 GPH Demand',
          detail:
            'Each 6 ft lateral carries just 6 emitters (3.0 GPH per row), making 3×6 beds ideal for low-pressure gravity or rain-barrel-boosted zones.',
        },
        {
          label: 'Easy 6 ft Stock Alignment',
          detail:
            'Pairs seamlessly with 6 ft cedar fence pickets or halved 12 ft boards with minimal offcuts.',
        },
      ],
    },
    pitfalls: {
      heading: '3×6 Bed Irrigation Mistakes',
      items: [
        {
          title: 'Using 2 rows on a 3 ft bed',
          fix: 'Two rows spaced 18 inches apart leave a 6-inch dry ridge down the middle in sandy loam; 3 rows guarantee full overlap.',
        },
        {
          title: 'Letting emitters sit right on top of root-crop seed rows',
          fix: 'Keep direct-sown carrot or beet rows 2–3 inches offset from emitter holes during germination so seeds are not washed deep.',
        },
        {
          title: 'Ignoring seasonal timer adjustments',
          fix: 'Run 17-minute cycles 2 days/week in cool spring weather, scaling up to 4 days/week in July and August.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: '3×6 Three-Row Planting & Drip Matrix',
      summary:
        'Eighteen 12" × 12" squares organized across three ergonomic rows.',
      col1Label: 'Row Position',
      col2Label: 'Emitter Spec',
      col3Label: 'Suggested Crop Mix',
      rows: [
        {
          zone: 'Row 1 (Back)',
          spec: '6 × 0.5 GPH (3.0 GPH)',
          note: '3 staked tomatoes and 3 sweet peppers along the north edge.',
        },
        {
          zone: 'Row 2 (Center)',
          spec: '6 × 0.5 GPH (3.0 GPH)',
          note: 'Bush beans, eggplant, or compact kale plants.',
        },
        {
          zone: 'Row 3 (Front)',
          spec: '6 × 0.5 GPH (3.0 GPH)',
          note: 'Leaf lettuce, radishes, carrots, and culinary herbs.',
        },
      ],
    },
    faqs: [
      {
        question: 'How many drip lines do I need for a 3×6 raised bed?',
        answer:
          'Three 6-foot lateral lines spaced 10–12 inches apart give 100% wetting coverage across the 33-inch interior width of a 3×6 bed.',
      },
      {
        question: 'How much water per hour does a 3×6 bed use?',
        answer:
          'Eighteen 0.5 GPH emitters use 9.0 GPH total (0.15 GPM), or roughly 2.5 gallons per 17-minute watering cycle.',
      },
      {
        question: 'Can I run three 3×6 beds on one outdoor faucet timer?',
        answer:
          'Yes. Three 3×6 beds total just 27.0 GPH, well under a typical 200+ GPH hose-bib supply.',
      },
      {
        question: 'What emitter spacing works best for 3×6 beds?',
        answer:
          '12-inch spacing works great in loam or clay. If you use sandy soil or shallow 6-inch beds, switch to 9-inch emitter spacing.',
      },
    ],
    relatedSlugs: ['4x8-drip-irrigation', '4x4-drip-irrigation', '2x8-drip-irrigation'],
  },
  {
    slug: '4x8-lumber-cut-list',
    href: '/plans/4x8-lumber-cut-list/',
    toolType: 'lumber-cut',
    sizeLabel: '4×8 ft',
    categoryLabel: 'Lumber Cut List',
    parentToolHref: '/lumber-cut/',
    parentToolLabel: 'Open Full Lumber Cut Calculator',
    title: '4x8 Raised Bed Lumber Cut List & Plan | RaisedBedGrid',
    description:
      'Exact 4x8 cedar raised garden bed cut list using US nominal 2x6 boards (1.5" x 5.5"): 6 eight-foot boards, 97.9% yield, and corner post specs.',
    h1: '4×8 Raised Garden Bed Lumber Cut List Blueprint',
    subtitle:
      'Build an 11-inch-tall 2-tier 4×8 cedar bed from exactly 6 standard 8-foot 2×6 boards with 97.9% material yield and zero guesswork.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 8,
      widthFt: 4,
      boardProfile: '2x6',
      tiers: 2,
      joinery: 'butt-joint',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    },
    engineeringNotes: {
      heading: 'Nominal-to-Actual Carpentry Math for a 4×8 Bed',
      intro:
        'A US nominal 2×6 board actually measures 1.5 in thick × 5.5 in tall. Using butt-joint corners keeps the exterior footprint at exactly 48" × 96" while nesting cuts cleanly onto 8 ft stock.',
      bullets: [
        {
          label: 'Zero-Waste 8 ft Stock Nesting',
          detail:
            'Four 8 ft boards become your four 96.0" long sides untouched; two 8 ft boards each yield two 45.0" short ends (leaving only a 5.9" offcut per board after 1/8" saw kerf).',
        },
        {
          label: 'Mid-Span Bowing Prevention',
          detail:
            'Wet soil exerts lateral pressure along an 8-foot wall. Adding two interior 2×4 or 4×4 mid-span stakes at the 4-foot mark prevents outward bowing.',
        },
        {
          label: '11-Inch Finished Wall Height',
          detail:
            'Two stacked tiers of 2×6 cedar finish at 11.0 in tall—deep enough for tomatoes, peppers, and root crops without doubling lumber cost.',
        },
      ],
    },
    pitfalls: {
      heading: '4×8 Raised Bed Framing Mistakes',
      items: [
        {
          title: 'Cutting short end boards to 48.0" instead of 45.0"',
          fix: 'With butt-joint corners, the two 1.5" long side walls overlap the ends. Cut end boards to 45.0" so the exterior stays 48.0" wide.',
        },
        {
          title: 'Skipping mid-span center stakes on 8-foot walls',
          fix: '8-foot 2×6 walls will bow outward after one wet winter unless anchored at the 4-foot midpoint with interior stakes.',
        },
        {
          title: 'Using standard drywall screws outdoors',
          fix: 'Tannins in Western Red Cedar corrode standard steel screws; always use #10 × 3" coated deck screws or stainless steel fasteners.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: '4×8 Two-Tier 2×6 Cut Sheet & Hardware',
      summary:
        'Complete lumber shopping list for one 4×8 ft × 11 in cedar raised bed.',
      col1Label: 'Component',
      col2Label: 'Cut Length & Qty',
      col3Label: 'Stock Source',
      rows: [
        {
          zone: 'Long Side Walls',
          spec: '4 pcs @ 96.0"',
          note: '4× 8 ft 2×6 cedar boards (no length cut required).',
        },
        {
          zone: 'Short End Walls',
          spec: '4 pcs @ 45.0"',
          note: '2× 8 ft 2×6 cedar boards (2 cuts per board, 5.9" offcut).',
        },
        {
          zone: 'Corner & Mid Posts',
          spec: '6 pcs @ 11.0"',
          note: '1× 8 ft 4×4 cedar post (4 corners + 2 mid-span braces).',
        },
        {
          zone: 'Exterior Fasteners',
          spec: '~48 screws',
          note: '#10 × 3" exterior coated or 305 stainless deck screws.',
        },
      ],
    },
    faqs: [
      {
        question: 'How many 2×6×8 boards do I need for a 4×8 raised garden bed?',
        answer:
          'You need 6 boards of 2×6×8 ft lumber for a 2-tier (11-inch-tall) bed: 4 boards for the 96-inch long sides and 2 boards cut in half into four 45-inch end pieces.',
      },
      {
        question: 'Why are the short ends cut to 45 inches instead of 48 inches?',
        answer:
          'Because a 2×6 board is actually 1.5 inches thick, the two long side boards add 3 inches (1.5" × 2) to the width. Cutting end boards to 45 inches keeps the finished exterior width at 48 inches.',
      },
      {
        question: 'Should I use 2×6, 2×8, or 2×12 lumber for a 4×8 bed?',
        answer:
          'Two tiers of 2×6 (11" tall) is the most economical and warp-resistant choice. Use 2×8 (14.5" for 2 tiers) or 2×12 if you want deeper root clearance or less bending.',
      },
      {
        question: 'Is pressure-treated lumber safe for vegetable raised beds?',
        answer:
          'Modern copper-azole (CA-C / MCQ) treated pine is widely considered safe for food gardens, though untreated Western Red Cedar or Douglas Fir remains the top choice for organic growers.',
      },
    ],
    relatedSlugs: ['4x8-drip-irrigation', '4x8-soil-calculator', '4x4-lumber-cut-list'],
  },
  {
    slug: '4x4-lumber-cut-list',
    href: '/plans/4x4-lumber-cut-list/',
    toolType: 'lumber-cut',
    sizeLabel: '4×4 ft',
    categoryLabel: 'Lumber Cut List',
    parentToolHref: '/lumber-cut/',
    parentToolLabel: 'Open Full Lumber Cut Calculator',
    title: '4x4 Raised Bed Lumber Cut List & Plan | RaisedBedGrid',
    description:
      'Zero-waste 4x4 cedar raised garden bed cut list: build a 2-tier 11-inch bed from just 4 eight-foot 2x6 boards with 96.9% lumber yield.',
    h1: '4×4 Raised Garden Bed Lumber Cut List Blueprint',
    subtitle:
      'Cut exactly 4 standard 8-foot 2×6 cedar boards into four 48.0" sides and four 45.0" ends for a rigid 11-inch-tall square bed.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 4,
      widthFt: 4,
      boardProfile: '2x6',
      tiers: 2,
      joinery: 'butt-joint',
      stockLengthFt: 8,
      kerfIn: 0.125,
      woodSpecies: 'cedar',
    },
    engineeringNotes: {
      heading: 'Why 8-Foot Stock Is Perfect for 4×4 Beds',
      intro:
        'Four 8 ft boards divide almost evenly into the 8 pieces needed for a 2-tier 4×4 box—making it the most beginner-friendly weekend raised bed build.',
      bullets: [
        {
          label: '96.9% Lumber Efficiency',
          detail:
            'Two 8 ft boards cut cleanly at 48.0" (4 pieces, accounting for a 1/8" kerf), while two 8 ft boards yield four 45.0" overlapping ends.',
        },
        {
          label: 'No Mid-Span Stakes Required',
          detail:
            'Because 4 ft spans are short and rigid, 4 corner 4×4 posts (11.0" tall) lock the box square with zero mid-wall bowing.',
        },
        {
          label: 'Trunk-Friendly Stock Length',
          detail:
            'Have your hardware store make four single cross-cuts on 8 ft boards and every piece fits in the back of a compact hatchback.',
        },
      ],
    },
    pitfalls: {
      heading: '4×4 Bed Assembly Pitfalls',
      items: [
        {
          title: 'Cutting all 8 boards to 48 inches',
          fix: 'If all 8 boards are 48", your bed turns into a 48" × 51" rectangle. Keep 4 boards at 48.0" and trim the 4 overlapping ends to 45.0".',
        },
        {
          title: 'Forgetting to pre-drill board ends',
          fix: 'Driving 3" screws within 1 inch of cedar board ends splits dry grain; pre-drill pilot holes with a 1/8" bit.',
        },
        {
          title: 'Skipping a level check on sloped patios or lawns',
          fix: 'A 4×4 box rocks diagonally if one corner sits high; level the turf perimeter before driving corner stakes.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: '4×4 Two-Tier 2×6 Cut Sheet & Hardware',
      summary:
        'Everything needed to frame one 4×4 ft × 11 in cedar raised bed.',
      col1Label: 'Component',
      col2Label: 'Cut Length & Qty',
      col3Label: 'Stock Source',
      rows: [
        {
          zone: 'Outer Sides',
          spec: '4 pcs @ 48.0"',
          note: '2× 8 ft 2×6 cedar boards (1 center cut per board).',
        },
        {
          zone: 'Inner Overlapping Ends',
          spec: '4 pcs @ 45.0"',
          note: '2× 8 ft 2×6 cedar boards (2 cuts per board, 5.9" offcut).',
        },
        {
          zone: 'Corner Posts',
          spec: '4 pcs @ 11.0"',
          note: '1× 4 ft or 6 ft 4×4 cedar post.',
        },
        {
          zone: 'Fasteners',
          spec: '~32 screws',
          note: '#10 × 3" exterior coated deck screws.',
        },
      ],
    },
    faqs: [
      {
        question: 'How many 8-foot boards does a 4×4 raised bed take?',
        answer:
          'A 2-tier (11-inch-tall) 4×4 raised bed requires exactly 4 eight-foot 2×6 boards plus one short 4×4 corner post.',
      },
      {
        question: 'Can I make a 4×4 bed 16.5 inches tall instead of 11 inches?',
        answer:
          'Yes—add a 3rd tier by buying 2 more 8 ft boards (6 boards total) and cutting your 4 corner posts to 16.5 inches.',
      },
      {
        question: 'Do I need metal corner brackets on a 4×4 cedar bed?',
        answer:
          'Internal 4×4 corner posts anchored with two 3-inch deck screws per board end are stronger and cheaper than thin stamped-steel corner brackets.',
      },
      {
        question: 'How much will a 4×4 cedar bed weigh before filling with soil?',
        answer:
          'Empty 2×6 Western Red Cedar framing for a 4×4 bed weighs roughly 45–55 lbs, easy for one person to position.',
      },
    ],
    relatedSlugs: ['4x4-drip-irrigation', '4x4-soil-calculator', '4x8-lumber-cut-list'],
  },
  {
    slug: '4x8-soil-calculator',
    href: '/plans/4x8-soil-calculator/',
    toolType: 'soil-mix',
    sizeLabel: '4×8 ft',
    categoryLabel: "Soil & Mel's Mix",
    parentToolHref: '/soil-mix/',
    parentToolLabel: 'Open Full Soil Volume Calculator',
    title: "4x8 Raised Bed Soil Volume & Mel's Mix | RaisedBedGrid",
    description:
      "Calculate exact soil cubic feet, cubic yards, and 1/3 Mel's Mix bags for a 4x8x12 raised garden bed (~28 cu ft / 19 bags) with 10% settling.",
    h1: '4×8 Raised Bed Soil Volume & Mel’s Mix Calculator',
    subtitle:
      'A 12-inch-deep 4×8 bed with 1.5" cedar walls and 1.5" top mulch headspace needs 28.0 cu ft (1.04 cu yd) or 19 bags (1.5 cu ft).',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 8,
      widthFt: 4,
      heightIn: 12,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
    },
    engineeringNotes: {
      heading: 'Why 4×8 Soil Volume Is Less Than 32 Cubic Feet',
      intro:
        'Many gardeners multiply 4 × 8 × 1 and over-buy 32 cu ft. Subtracting 1.5 in lumber walls (45" × 93" interior) and leaving 1.5 in top headspace for mulch lowers true fill to 25.4 cu ft before the 10% settling buffer.',
      bullets: [
        {
          label: 'Bagged vs. Bulk Delivery Tipping Point',
          detail:
            'At 1.04 cubic yards for one 4×8 bed, bagged retail soil fits in an SUV. If you are filling 2 or more 4×8 beds (> 2 cu yd), bulk landscape yard delivery saves 35–50%.',
        },
        {
          label: 'True 1/3 Mel’s Mix Breakdown',
          detail:
            'For 28.0 cu ft total: 9.3 cu ft blended compost, 9.3 cu ft peat moss or coco coir, and 9.3 cu ft coarse horticultural vermiculite.',
        },
        {
          label: 'Saturated Wet Weight Check',
          detail:
            '28.0 cu ft of moist raised-bed mix weighs ~980 lbs—safe on ground/patio, but always verify deck/balcony joist ratings first.',
        },
      ],
    },
    pitfalls: {
      heading: '4×8 Soil Filling Mistakes to Avoid',
      items: [
        {
          title: 'Filling a 4×8 bed with 100% bagged topsoil or garden dirt',
          fix: 'Dense topsoil compacts into brick inside raised frames. Blend at least 30–50% compost and aeration (vermiculite/perlite/pumice).',
        },
        {
          title: 'Skipping the 10% settling buffer',
          fix: 'Peat, coir, and compost settle 1–2 inches after the first three drip cycles; mix 10% extra upfront so beds stay full.',
        },
        {
          title: 'Using fine masonry sand instead of coarse vermiculite',
          fix: 'Fine sand locks into concrete when mixed with clay or compost; stick to coarse Grade 3/4 vermiculite or perlite.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: "4×8 Mel's Mix Component Shopping Breakdown",
      summary:
        'Exact 1/3 : 1/3 : 1/3 volume targets for one 4×8 × 12" bed (28.0 cu ft with settling).',
      col1Label: 'Ingredient (33.3%)',
      col2Label: 'Volume Needed',
      col3Label: 'Practical Buying Tip',
      rows: [
        {
          zone: 'Blended Organic Compost',
          spec: '9.3 cu ft',
          note: 'Mix 3–4 different sources (mushroom, worm castings, leaf mold, manure) for diverse micronutrients.',
        },
        {
          zone: 'Peat Moss or Coco Coir',
          spec: '9.3 cu ft',
          note: 'One standard 3.0 cu ft compressed bale of peat moss expands to ~6 cu ft when fluffed.',
        },
        {
          zone: 'Coarse Vermiculite',
          spec: '9.3 cu ft',
          note: 'Two 4.0 cu ft horticultural bags (~8 cu ft) + 1.5 cu ft top-up keeps drainage crisp.',
        },
      ],
    },
    faqs: [
      {
        question: 'How many bags of soil do I need for a 4×8×12 raised bed?',
        answer:
          'You need nineteen 1.5 cu ft bags (or fourteen 2.0 cu ft bags) to fill one 4×8 × 12" cedar bed including a 10% settling allowance.',
      },
      {
        question: 'How many cubic yards of soil is a 4×8 raised bed?',
        answer:
          'One 4×8 × 12" raised bed holds 1.04 cubic yards (28.0 cu ft) after accounting for 1.5-inch lumber walls, 1.5-inch top mulch headspace, and 10% settling.',
      },
      {
        question: 'When should I use Hugelkultur logs in the bottom of a 4×8 bed?',
        answer:
          'Skip bottom logs in shallow 11–12 inch beds so vegetable roots get full depth. Use Hugelkultur logs in tall 18–24 inch beds to cut soil cost by 30–40%.',
      },
      {
        question: 'Can I reuse 4×8 Mel’s Mix soil every year?',
        answer:
          'Yes. Never replace Mel’s Mix—simply top-dress 1 to 2 inches of fresh compost each spring before turning on your drip irrigation.',
      },
    ],
    relatedSlugs: ['4x8-lumber-cut-list', '4x8-drip-irrigation', '4x4-soil-calculator'],
  },
  {
    slug: '4x4-soil-calculator',
    href: '/plans/4x4-soil-calculator/',
    toolType: 'soil-mix',
    sizeLabel: '4×4 ft',
    categoryLabel: "Soil & Mel's Mix",
    parentToolHref: '/soil-mix/',
    parentToolLabel: 'Open Full Soil Volume Calculator',
    title: "4x4 Raised Bed Soil Volume & Mel's Mix | RaisedBedGrid",
    description:
      "Exact soil volume and Mel's Mix bag calculator for a 4x4x12 raised garden bed: ~13.6 cu ft (0.50 cu yd) or 10 retail 1.5 cu ft bags.",
    h1: '4×4 Raised Bed Soil Volume & Mel’s Mix Calculator',
    subtitle:
      'One 12-inch-deep 4×4 bed (45" × 45" interior with 1.5" headspace) requires 13.6 cu ft (0.50 cu yd) or ten 1.5 cu ft bags.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 4,
      widthFt: 4,
      heightIn: 12,
      bedCount: 1,
      wallThicknessIn: 1.5,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
    },
    engineeringNotes: {
      heading: 'Bagged-First Math for 4×4 Raised Beds',
      intro:
        'At half a cubic yard (13.6 cu ft), a single 4×4 bed is almost always cheaper and cleaner to fill with bagged amendments than paying a minimum dump-truck delivery fee.',
      bullets: [
        {
          label: 'Exact Bag Count',
          detail:
            'Ten 1.5 cu ft bags (or seven 2.0 cu ft bags) fill one 4×4 × 12" bed with a 10% settling margin.',
        },
        {
          label: '1/3 Mel’s Mix Proportions',
          detail:
            'Split 13.6 cu ft into 4.5 cu ft compost, 4.5 cu ft peat moss or coco coir, and 4.5 cu ft coarse vermiculite.',
        },
        {
          label: 'Easy Tarp Mixing',
          detail:
            'Half a cubic yard mixes easily on a 6×8 ft poly tarp in two quick batches before shoveling into the cedar frame.',
        },
      ],
    },
    pitfalls: {
      heading: '4×4 Soil Mix Mistakes to Avoid',
      items: [
        {
          title: 'Buying 16 cu ft and overfilling past the top rim',
          fix: 'Lumber walls and 1.5" mulch headspace reduce true fill to ~13.6 cu ft; buying 10 bags (1.5 cu ft) avoids messy leftovers.',
        },
        {
          title: 'Using only one single-source manure compost',
          fix: 'Single-manure mixes can run salty or burn seedlings. Blend mushroom compost, leaf mold, and worm castings.',
        },
        {
          title: 'Forgetting to pre-wet dry peat moss while mixing',
          fix: 'Bone-dry peat repels water; mist lightly with a hose while turning the pile on a tarp so drip emitters wet evenly on day one.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: "4×4 Mel's Mix Recipe Breakdown",
      summary:
        'Ingredient quantities for one 4×4 × 12" raised bed (13.6 cu ft total).',
      col1Label: 'Ingredient (33.3%)',
      col2Label: 'Volume Needed',
      col3Label: 'Bagged Equivalent',
      rows: [
        {
          zone: 'Blended Organic Compost',
          spec: '4.5 cu ft',
          note: 'Three 1.5 cu ft bags (3–4 different compost types).',
        },
        {
          zone: 'Peat Moss or Coco Coir',
          spec: '4.5 cu ft',
          note: 'One 2.2–3.0 cu ft compressed bale expanded with water.',
        },
        {
          zone: 'Coarse Vermiculite',
          spec: '4.5 cu ft',
          note: 'One 4.0 cu ft bulk horticultural bag + small top-up.',
        },
      ],
    },
    faqs: [
      {
        question: 'How many bags of soil do I need for a 4×4 raised bed?',
        answer:
          'For a standard 12-inch-tall 4×4 cedar bed, buy ten 1.5 cu ft bags (or seven 2.0 cu ft bags), which includes a 10% settling allowance.',
      },
      {
        question: 'How many cubic yards of soil is a 4×4 raised bed?',
        answer:
          'One 4×4 × 12" bed holds 0.50 cubic yards (13.6 cu ft) of soil mix.',
      },
      {
        question: 'Is Mel’s Mix better than bagged raised bed soil for 4×4 beds?',
        answer:
          'For intensive Square Foot Gardening (16 squares in 4×4 ft), Mel’s Mix stays fluffier, drains faster under drip irrigation, and eliminates soil-borne weed seeds.',
      },
      {
        question: 'How much does a filled 4×4 raised bed weigh when wet?',
        answer:
          'About 475 lbs of saturated soil mix plus ~50 lbs of cedar lumber (~525 lbs total, or ~33 lbs per sq ft).',
      },
    ],
    relatedSlugs: ['4x4-lumber-cut-list', '4x4-drip-irrigation', '4x8-soil-calculator'],
  },
  {
    slug: 'l-shaped-drip-irrigation',
    href: '/plans/l-shaped-drip-irrigation/',
    toolType: 'drip-grid',
    sizeLabel: '8×8 L-Shape',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: 'L-Shaped Raised Bed Drip Irrigation Plan | RaisedBedGrid',
    description:
      'Printable 8x8 L-shaped corner raised bed drip irrigation blueprint (3 ft arm width) with top 1/2" backbone, vertical laterals, and BOM.',
    h1: 'L-Shaped Raised Bed Drip Irrigation Layout Blueprint',
    subtitle:
      'An 8×8 ft corner L-shaped bed with 3 ft planting arms uses a straight top 1/2" poly backbone feeding vertical 1/4" laterals with zero kinked corners.',
    lastmod: '2026-12-14',
    initialInput: {
      bedShape: 'l-shape',
      lengthFt: 8,
      widthFt: 8,
      armWidthFt: 3,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Why L-Shaped Beds Route Mainline Along the Top Back Wall',
      intro:
        'Bending 1/4" drip tubing around an interior 90-degree corner kinks the tube and starves downstream emitters. Running a single straight 1/2" poly header along the 8 ft back wall lets every 1/4" lateral drop straight down cleanly.',
      bullets: [
        {
          label: '3-Foot Ergonomic Corner Reach',
          detail:
            'Keeping both arms at 3 ft wide lets you weed, trellis, and harvest from the inside courtyard without ever stepping onto wet soil.',
        },
        {
          label: 'Asymmetric Wing Lengths, Uniform GPH',
          detail:
            'Left-wing laterals drop the full 8 ft leg while right-wing laterals drop 3 ft; because all emitters are 0.5 GPH, every square foot gets identical precipitation.',
        },
        {
          label: 'Single-Supply Entry',
          detail:
            'One 25 PSI pressure regulator and 200-mesh filter at the top-left corner feeds both wings simultaneously.',
        },
      ],
    },
    pitfalls: {
      heading: 'L-Shaped Drip Irrigation Mistakes',
      items: [
        {
          title: 'Trying to bend 1/4" emitter line 90 degrees at the inner corner',
          fix: '1/4" tubing kinks permanently in summer sun. Always drop straight parallel laterals off a 1/2" poly header.',
        },
        {
          title: 'Making L-shape arms 4 ft wide when backed against a fence',
          fix: 'If the outer walls sit against a fence, limit arm width to 2.5–3 ft so you can still reach the back corner.',
        },
        {
          title: 'Over-watering the shorter 3 ft wing with a separate uncalibrated valve',
          fix: 'Keep both wings on the same manifold and 12-inch emitter spacing so flow per square foot stays balanced.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: 'L-Shaped Corner Bed Planting & Drip Zones',
      summary:
        'Organize tall trellised crops along the outer fence walls and quick-harvest greens along the open courtyard edge.',
      col1Label: 'Bed Wing',
      col2Label: 'Lateral Spec',
      col3Label: 'Best Crop Strategy',
      rows: [
        {
          zone: 'Corner Hub (3×3 Junction)',
          spec: '0.5 GPH @ 12" Grid',
          note: 'Indeterminate tomatoes or pole beans on a corner cattle-panel trellis.',
        },
        {
          zone: 'Top Crossbar (5×3 Right Arm)',
          spec: '3 ft Vertical Laterals',
          note: 'Sweet peppers, bush beans, and eggplants along the sunny back edge.',
        },
        {
          zone: 'Left Vertical Wing (3×5 Leg)',
          spec: '8 ft Full Laterals',
          note: 'Salad greens, carrots, radishes, and culinary herbs within arm reach.',
        },
      ],
    },
    faqs: [
      {
        question: 'How do you run drip irrigation in an L-shaped raised bed?',
        answer:
          'Run a single 1/2" poly mainline along the straight back wall, then tee off straight 1/4" emitter lines down both the full-length leg and the shorter crossbar wing—no 90-degree 1/4" bends required.',
      },
      {
        question: 'What is the ideal arm width for an L-shaped raised garden bed?',
        answer:
          'Three feet (36 inches) is ideal if the bed sits against a fence or wall, while 4 feet works if you can walk around both the inside and outside edges.',
      },
      {
        question: 'How much soil does an 8×8 L-shaped bed (3 ft arms, 12 in tall) hold?',
        answer:
          'Subtracting 1.5-inch cedar walls, the interior planting area is roughly 35.6 sq ft (~35.6 cu ft or 1.32 cubic yards at 12 inches deep).',
      },
      {
        question: 'Will different lateral lengths in an L-shaped bed cause uneven watering?',
        answer:
          'No. As long as each 1/4" lateral stays under 30 ft and 30 GPH at 25 PSI, every 0.5 GPH emitter outputs the same rate regardless of whether the branch is 3 ft or 8 ft long.',
      },
    ],
    relatedSlugs: ['u-shaped-drip-irrigation', '4x8-drip-irrigation', '3x6-drip-irrigation'],
  },
  {
    slug: 'u-shaped-drip-irrigation',
    href: '/plans/u-shaped-drip-irrigation/',
    toolType: 'drip-grid',
    sizeLabel: '8×8 U-Shape',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: 'U-Shaped Raised Bed Drip Irrigation Plan | RaisedBedGrid',
    description:
      'Printable 8x8 U-shaped keyhole raised bed drip blueprint (2.5 ft arms, 3 ft center walkway) with 1/2" backbone, straight laterals, and BOM.',
    h1: 'U-Shaped Raised Bed Drip Irrigation Layout Blueprint',
    subtitle:
      'An 8×8 ft wraparound U-shaped bed with 2.5 ft planting arms leaves a full 3 ft center walkway while watering all three wings from one 1/2" backbone.',
    lastmod: '2026-12-14',
    initialInput: {
      bedShape: 'u-shape',
      lengthFt: 8,
      widthFt: 8,
      armWidthFt: 2.5,
      heightIn: 12,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Keyhole Ergonomics & 3-Wing Hydraulic Routing',
      intro:
        'U-shaped raised beds maximize planting area inside a compact backyard while letting you stand in the center courtyard and reach all three beds without bending across 4 feet of soil.',
      bullets: [
        {
          label: '3-Foot Wheelbarrow Walkway',
          detail:
            'With 2.5 ft left and right arms inside an 8 ft span, the center courtyard stays a full 36 inches wide—room for a standard wheelbarrow or garden stool.',
        },
        {
          label: 'Zero Crossing Tubes Over Walkway',
          detail:
            'Placing the 1/2" poly mainline along the continuous top crossbar feeds the left wing, center bridge, and right wing without tripping hazards across the walkway.',
        },
        {
          label: 'Balanced 25 PSI Pressure',
          detail:
            'Every 1/4" lateral is at most 8 ft long, keeping branch flow under 4.0 GPH so left and right wings water evenly.',
        },
      ],
    },
    pitfalls: {
      heading: 'U-Shaped Raised Bed Mistakes to Avoid',
      items: [
        {
          title: 'Making the center walkway narrower than 24 inches',
          fix: 'RaisedBedGrid automatically caps arm width so your center walkway stays at least 2 ft (3 ft recommended for wheelbarrows).',
        },
        {
          title: 'Routing 1/2" poly tubing across the open walkway entrance',
          fix: 'Always feed the U-shape from the top continuous crossbar so the courtyard entrance remains completely trip-free.',
        },
        {
          title: 'Forgetting inner-corner emitter clearance',
          fix: 'Keep lateral columns clear of the inner 1.5" cedar walls by using 12-inch spacing centered inside each arm.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: 'U-Shaped Three-Wing Crop Zoning',
      summary:
        'Use the top crossbar for tall trellised crops so they never shade the left and right courtyard arms.',
      col1Label: 'U-Shape Wing',
      col2Label: 'Dimensions',
      col3Label: 'Recommended Crop Role',
      rows: [
        {
          zone: 'Top Back Crossbar',
          spec: '8\' × 2.5\' (North)',
          note: 'Tall tomatoes, pole beans, and cucumbers on a rear arch trellis.',
        },
        {
          zone: 'Left Courtyard Arm',
          spec: '2.5\' × 5.5\' (West)',
          note: 'Peppers, bush beans, eggplant, and brassicas.',
        },
        {
          zone: 'Right Courtyard Arm',
          spec: '2.5\' × 5.5\' (East)',
          note: 'Cut-and-come-again greens, root crops, and pollinator herbs.',
        },
      ],
    },
    faqs: [
      {
        question: 'How wide should the walkway be in a U-shaped raised garden bed?',
        answer:
          'Plan for 3 feet (36 inches) if you use a wheelbarrow or kneeling bench, and never go below 2 feet (24 inches) or harvesting becomes cramped.',
      },
      {
        question: 'How do you irrigate all three sides of a U-shaped bed cleanly?',
        answer:
          'Run one continuous 1/2" poly mainline along the top crossbar wall, then drop straight 1/4" emitter laterals down the left arm, center bridge, and right arm.',
      },
      {
        question: 'What arm width works best for a U-shaped bed?',
        answer:
          'Two to 2.5 feet is ideal when the outside walls sit near a fence; 3 feet works well when you can also walk around the exterior.',
      },
      {
        question: 'How many emitters and GPH does an 8×8 U-shaped bed use?',
        answer:
          'With 2.5 ft arms at 12-inch loam spacing, the three wings hold roughly 42 emitters (~21 GPH total at 0.5 GPH each)—easily powered by a single hose-bib timer.',
      },
    ],
    relatedSlugs: ['l-shaped-drip-irrigation', '4x8-drip-irrigation', '4x4-drip-irrigation'],
  },
  {
    slug: 'vego-17-inch-9-in-1-soil-calculator',
    href: '/plans/vego-17-inch-9-in-1-soil-calculator/',
    toolType: 'soil-mix',
    bedConstruction: 'metal-modular',
    brandDisclaimer: METAL_BRAND_DISCLAIMER,
    sizeLabel: 'Vego 17" 9-in-1',
    categoryLabel: "Soil & Mel's Mix",
    parentToolHref: '/soil-mix/',
    parentToolLabel: 'Open Full Soil Mix Calculator',
    title: 'Vego 17" 9-in-1 Raised Bed Soil Calculator | RaisedBedGrid',
    description:
      "Exact soil volume, rounded-corner oval deduction, and Mel's Mix bag counts for Vego Garden 17\" 9-in-1 metal raised beds (3.5×6.5 ft and all 9 layouts).",
    h1: 'Vego 17" 9-in-1 Raised Bed Soil Calculator Blueprint',
    subtitle:
      'Thin 0.1" corrugated steel walls with rounded oval corners hold ~30.6 cu ft (21 bags @ 1.5 cu ft) across the classic 3.5\' × 6.5\' footprint.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 17,
      bedCount: 1,
      wallThicknessIn: 0.1,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 0,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
      cornerStyle: 'rounded',
    },
    engineeringNotes: {
      heading: 'Why Modular Metal Soil Math Differs from Wood Beds',
      intro:
        'Using a standard 2×6 wood bed calculator overstates or understates corrugated metal kits because steel panels are 0.1" thick and curve inward at the corners.',
      bullets: [
        {
          label: '0.1" Corrugated Wall vs. 1.5" Cedar',
          detail:
            'Wood walls eat 3 inches of interior length and width. Thin Aluzinc panels give you nearly the full 41.8" × 77.8" interior planting span.',
        },
        {
          label: 'Rounded Oval Corner Deduction (~0.86 sq ft)',
          detail:
            'Four 12-inch radius curved corner panels remove ~0.86 sq ft of footprint compared to a sharp-cornered rectangle—saving ~1.1 cu ft of potting mix per bed.',
        },
        {
          label: '17" Standard Root Depth',
          detail:
            'With 1.5" of watering headspace, a 17" metal bed provides 15.5" of active soil—deep enough for indeterminate tomatoes, peppers, and carrots without bottom filler.',
        },
      ],
    },
    pitfalls: {
      heading: 'Common Vego 17" Filling Mistakes',
      items: [
        {
          title: 'Overfilling past the rubber safety trim',
          fix: 'Stop soil 1.5 inches below the top edge so mulch and drip irrigation water do not wash over the steel lip.',
        },
        {
          title: 'Forgetting internal bracing rods',
          fix: 'Install the stainless cross-bracing rods before filling past 8 inches so wet soil weight does not bow the long sidewalls outward.',
        },
        {
          title: 'Using heavy bagged clay topsoil',
          fix: 'Avoid dense 72 lb/cu ft topsoil in metal beds; use a 35–38 lb/cu ft compost/coir/vermiculite blend for rapid drainage.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: 'Vego 17" 9-in-1 All 9 Panel Configurations (Soil Reference)',
      summary:
        'Every 9-in-1 kit uses the exact same panels—choose the shape that fits your yard path clearance.',
      col1Label: 'Configuration',
      col2Label: 'Footprint & Depth',
      col3Label: 'Est. Soil Volume (+10% Settling)',
      rows: [
        {
          zone: 'Classic Oval (Default)',
          spec: '3.5\' × 6.5\' × 17"',
          note: '~30.6 cu ft (1.13 cu yd) — ~21 bags @ 1.5 cu ft',
        },
        {
          zone: 'Long Narrow Bed',
          spec: '2.0\' × 8.0\' × 17"',
          note: '~21.6 cu ft (0.80 cu yd) — ~15 bags @ 1.5 cu ft',
        },
        {
          zone: 'Jumbo Square',
          spec: '5.0\' × 5.0\' × 17"',
          note: '~34.0 cu ft (1.26 cu yd) — ~23 bags @ 1.5 cu ft',
        },
        {
          zone: 'Medium Rectangle',
          spec: '3.5\' × 5.0\' × 17"',
          note: '~23.4 cu ft (0.87 cu yd) — ~16 bags @ 1.5 cu ft',
        },
        {
          zone: 'Narrow Long / Compact',
          spec: '2.0\' × 6.5\' × 17"',
          note: '~17.4 cu ft (0.64 cu yd) — ~12 bags @ 1.5 cu ft',
        },
      ],
    },
    faqs: [
      {
        question: 'How many bags of soil does a 17-inch Vego 9-in-1 raised bed take?',
        answer:
          'In the classic 3.5\' × 6.5\' layout with 1.5" headspace and a 10% settling allowance, expect ~30.6 cu ft—about 21 bags of 1.5 cu ft potting mix or 16 bags of 2.0 cu ft mix.',
      },
      {
        question: 'Do I need Hugelkultur logs in a 17-inch tall metal bed?',
        answer:
          'Usually no. At 17 inches tall, keeping the full 15.5 inches of soil gives deep-rooted tomatoes and brassicas room to thrive. Reserve Hugelkultur bases for 29"–32" extra-tall beds.',
      },
      {
        question: 'Should I put cardboard at the bottom of a Vego 17" bed?',
        answer:
          'Yes—lay two overlapping sheets of plain brown cardboard on top of grass or weeds before filling to smother turf while letting earthworms migrate upward.',
      },
      {
        question: 'Is bulk soil cheaper than bagged mix for multiple Vego beds?',
        answer:
          'Once you fill two or more 9-in-1 beds (exceeding ~1.5 cubic yards), bulk landscape delivery of compost/soil blend usually costs 35–50% less than retail bags.',
      },
    ],
    relatedSlugs: [
      'vego-32-inch-extra-tall-soil-hugelkultur',
      'vego-17-inch-drip-irrigation-layout',
      'vego-u-shaped-drip-irrigation',
      'birdies-29-inch-tall-soil-hugelkultur',
    ],
  },
  {
    slug: 'vego-32-inch-extra-tall-soil-hugelkultur',
    href: '/plans/vego-32-inch-extra-tall-soil-hugelkultur/',
    toolType: 'soil-mix',
    bedConstruction: 'metal-modular',
    brandDisclaimer: METAL_BRAND_DISCLAIMER,
    sizeLabel: 'Vego 32" Tall',
    categoryLabel: "Soil & Mel's Mix",
    parentToolHref: '/soil-mix/',
    parentToolLabel: 'Open Full Soil Mix Calculator',
    title: 'Vego 32" Extra Tall Soil & Hugelkultur Plan | RaisedBedGrid',
    description:
      'Save ~50% on potting mix in a 32" Vego Garden extra tall raised bed using a 14-inch Hugelkultur log base, exact cubic yard math, and bag counts.',
    h1: 'Vego 32" Extra Tall Soil & Hugelkultur Layer Blueprint',
    subtitle:
      'A 14" bottom layer of hardwood logs, sticks, and leaves cuts topsoil demand by ~25.5 cu ft—leaving 16.5" of rich active root zone on top.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 32,
      bedCount: 1,
      wallThicknessIn: 0.1,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 14,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
      cornerStyle: 'rounded',
    },
    engineeringNotes: {
      heading: 'How Hugelkultur Slashes 32" Metal Bed Filling Costs',
      intro:
        'Filling a 32-inch tall bed top-to-bottom with bagged potting mix costs hundreds of dollars. Most vegetable roots only need the top 14–18 inches.',
      bullets: [
        {
          label: '14" Bottom Biomass Base (Saves ~25.5 cu ft)',
          detail:
            'Pack untreated hardwood logs, pruned branches, and shredded autumn leaves in the bottom 14 inches to act as a slow-release moisture sponge.',
        },
        {
          label: '16.5" Active Growing Zone on Top',
          detail:
            'Leaving 1.5" headspace plus 14" Hugelkultur base leaves 16.5" of premium soil (~32.6 cu ft with +10% settling)—ideal for tomatoes and root crops.',
        },
        {
          label: 'Avoid Cedar/Walnut Logs in the Base',
          detail:
            'Use oak, maple, birch, or fruitwood branches; avoid black walnut (juglone toxicity) and pressure-treated lumber.',
        },
      ],
    },
    pitfalls: {
      heading: 'Extra-Tall 32" Hugelkultur Mistakes',
      items: [
        {
          title: 'Leaving hollow air pockets around big logs',
          fix: 'Pack twigs, woodchips, and damp leaves tightly between logs and water thoroughly before adding topsoil so the bed does not sink 6 inches later.',
        },
        {
          title: 'Using fresh green grass clippings only',
          fix: 'Mix brown woody material (70%) with green leaves/compost (30%) to prevent anaerobic odor and nitrogen tie-up.',
        },
        {
          title: 'Skipping the bracing rods on 32" panels',
          fix: 'Install every stainless tie-rod provided—32-inch saturated soil exerts substantial outward hydrostatic pressure.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: '32" Vego Bed Layering Schedule (3.5\' × 6.5\' Oval)',
      summary:
        'Build from bottom to top in four distinct layers for drainage, water retention, and minimal settling.',
      col1Label: 'Layer Depth (from grade)',
      col2Label: 'Material',
      col3Label: 'Purpose & Volume',
      rows: [
        {
          zone: '0" – 2"',
          spec: 'Plain Cardboard',
          note: 'Weed barrier over native turf; wet down immediately',
        },
        {
          zone: '2" – 10"',
          spec: 'Untreated Logs & Limbs',
          note: 'Core Hugelkultur sponge (~14.5 cu ft displaced)',
        },
        {
          zone: '10" – 14"',
          spec: 'Twigs, Leaves & Woodchips',
          note: 'Fills voids between logs (~11.0 cu ft displaced)',
        },
        {
          zone: '14" – 30.5"',
          spec: "Mel's Mix / Compost Blend",
          note: '16.5" active root soil (~32.6 cu ft incl. +10% settling)',
        },
      ],
    },
    faqs: [
      {
        question: 'How much soil does a 32" Vego 9-in-1 bed need with Hugelkultur?',
        answer:
          'With a 14" log/branch base and 1.5" top headspace, a 3.5\' × 6.5\' Vego 32" bed needs ~32.6 cu ft of soil (~22 bags of 1.5 cu ft mix) instead of ~58+ cu ft.',
      },
      {
        question: 'Will logs in the bottom steal nitrogen from my vegetables?',
        answer:
          'Only at the immediate wood-soil interface. Because 16.5 inches of finished compost/potting mix sits above the logs, vegetable feeder roots stay well-nourished.',
      },
      {
        question: 'What is the wet weight of a filled 32" Vego bed?',
        answer:
          'Even with lightweight Mel\'s Mix, the top soil alone weighs ~1,140 lbs saturated—always place 32" beds on ground/patio soil rather than wooden balconies.',
      },
      {
        question: 'Can I adjust the Hugelkultur depth in the blueprint above?',
        answer:
          'Yes—drag the "Hugelkultur Base" slider in the left sidebar from 0" to 16" to watch bag counts and dollar savings update live.',
      },
    ],
    relatedSlugs: [
      'vego-17-inch-9-in-1-soil-calculator',
      'birdies-29-inch-tall-soil-hugelkultur',
      'vego-17-inch-drip-irrigation-layout',
      'vego-u-shaped-drip-irrigation',
    ],
  },
  {
    slug: 'vego-17-inch-drip-irrigation-layout',
    href: '/plans/vego-17-inch-drip-irrigation-layout/',
    toolType: 'drip-grid',
    bedConstruction: 'metal-modular',
    brandDisclaimer: METAL_BRAND_DISCLAIMER,
    sizeLabel: 'Vego 17" Drip',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: 'Vego 17" Raised Bed Drip Irrigation Layout | RaisedBedGrid',
    description:
      'No-drill drip irrigation blueprint for Vego 17" 9-in-1 metal beds (3.5×6.5 ft): 9-inch emitter grid for 100% coverage, riser routing, and full BOM.',
    h1: 'Vego 17" Metal Raised Bed Drip Irrigation Blueprint',
    subtitle:
      'Four 1/4" emitter lines spaced 9 inches apart across a 41.8" × 77.8" interior metal cavity deliver 100% loam wetting coverage without drilling steel panels.',
    lastmod: '2026-12-14',
    initialInput: {
      bedShape: 'rectangle',
      lengthFt: 6.5,
      widthFt: 3.5,
      heightIn: 17,
      wallThicknessIn: 0.1,
      soilType: 'loam',
      emitterSpacingIn: 9,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Irrigating Modular Metal Beds Without Drilling Steel',
      intro:
        'Corrugated Aluzinc steel beds cannot take galvanized U-clamps or wood screws without risking rust. Route supply lines cleanly over or under the bed instead.',
      bullets: [
        {
          label: '9" Grid Eliminates 3.5\' Edge Dry Spots',
          detail:
            'Because a 3.5\' (42") Vego bed is 6 inches narrower than a 4×8 wood bed, 12" spacing leaves slight edge gaps (~94.5%); tightening to 9" achieves 100% wetting overlap.',
        },
        {
          label: 'Over-the-Rim Riser or Under-Panel Entry',
          detail:
            'Bring 1/2" poly tubing up the outside corner and over the rubber safety trim using two 1/2" elbows, or trench 3" under the bottom panel lip for an invisible riser.',
        },
        {
          label: 'Stake 1/4" Lines Against Metal Wall Heat',
          detail:
            'Dark metal sidewalls warm up in summer afternoon sun; anchor emitter lines at least 3 inches inside the steel rim with 6" landscape staples.',
        },
      ],
    },
    pitfalls: {
      heading: 'Common Metal Bed Drip Mistakes',
      items: [
        {
          title: 'Drilling holes through corrugated steel panels',
          fix: 'Drilling voids anti-corrosion coatings at the raw edge. Use two 90° elbows over the rubber trim or route under the base.',
        },
        {
          title: 'Running 1/4" tubing straight up from the ground',
          fix: 'Keep 1/2" poly up to soil level inside the bed before punching 1/4" barbs so risers do not kink over the top edge.',
        },
        {
          title: 'Using 1.0 GPH emitters in sandy potting mixes',
          fix: 'Lightweight raised bed mixes drain vertically fast; 0.5 GPH emitters encourage wider lateral capillary spread.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: 'Vego 17" (3.5\' × 6.5\') Drip Row Layout',
      summary:
        'Four parallel 1/4" emitter lines run lengthwise down the 6.5 ft axis, tapped off a single 1/2" header.',
      col1Label: 'Lateral Row',
      col2Label: 'Specs',
      col3Label: 'Best Crop Alignment',
      rows: [
        {
          zone: 'Outer North & South Rows (1 & 4)',
          spec: '8 emitters @ 9" (4.0 GPH each)',
          note: 'Spinach, lettuce, bush beans, herbs 4–5" inside metal rim',
        },
        {
          zone: 'Inner Center Rows (2 & 3)',
          spec: '8 emitters @ 9" (4.0 GPH each)',
          note: 'Tomatoes, peppers, eggplant, and trellised cucumbers',
        },
        {
          zone: '1/2" Poly Header',
          spec: '~4 ft header + 2 elbows',
          note: 'Rises cleanly over the rubber trim at one short end',
        },
      ],
    },
    faqs: [
      {
        question: 'Do I have to drill my Vego metal bed to install drip irrigation?',
        answer:
          'No. Route 1/2" poly mainline up the outside corner and over the rubber top trim with two 90-degree elbows, or trench it 3 inches beneath the bottom edge.',
      },
      {
        question: 'Why does this blueprint recommend 9" spacing instead of 12" for Vego 3.5×6.5 beds?',
        answer:
          'At 41.8" interior width, 12" spacing fits 3 rows with ~94.5% coverage, leaving slight dry edges. Four rows at 9" spacing achieve 100% overlapping coverage.',
      },
      {
        question: 'How long should I run a 16.0 GPH Vego 17" drip grid?',
        answer:
          'At 16.0 GPH across 22.4 sq ft, the bed applies ~1.15 inches/hour—so a 25–30 minute cycle twice or three times weekly delivers 1.0–1.5 inches.',
      },
      {
        question: 'Can I link multiple Vego beds to one faucet timer?',
        answer:
          'Yes—at 16.0 GPH per bed, a standard 5 GPM (300 GPH) garden spigot easily runs 10–12 Vego beds on one 1/2" poly mainline.',
      },
    ],
    relatedSlugs: [
      'vego-17-inch-9-in-1-soil-calculator',
      'vego-u-shaped-drip-irrigation',
      'birdies-15-inch-drip-irrigation-layout',
      '3x6-drip-irrigation',
    ],
  },
  {
    slug: 'vego-u-shaped-drip-irrigation',
    href: '/plans/vego-u-shaped-drip-irrigation/',
    toolType: 'drip-grid',
    bedConstruction: 'metal-modular',
    brandDisclaimer: METAL_BRAND_DISCLAIMER,
    sizeLabel: 'Vego U-Shape',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: 'Vego U-Shaped Metal Bed Drip Layout (7×8.5) | RaisedBedGrid',
    description:
      'Printable drip irrigation schematic for 7×8.5 ft Vego U-shaped metal beds with a 3.5 ft center walkway, zero overspray, and a complete parts list.',
    h1: 'Vego U-Shaped Metal Raised Bed Drip Blueprint (7\' × 8.5\')',
    subtitle:
      'A 3.5-foot ergonomic center walkway flanked by two 2.5-foot side wings and a top bridge—irrigated from one continuous 1/2" crossbar manifold.',
    lastmod: '2026-12-14',
    initialInput: {
      bedShape: 'u-shape',
      lengthFt: 8.5,
      widthFt: 7,
      armWidthFt: 2.5,
      heightIn: 17,
      wallThicknessIn: 0.1,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Engineering Drip Zones Around a U-Shaped Metal Walkway',
      intro:
        'A 7\' × 8.5\' Vego U-shaped bed surrounds a 3.5\' central harvest path. Running one continuous 1/2" header across the back wall keeps all walkways trip-free.',
      bullets: [
        {
          label: '3.5 ft Center Walkway Clearance',
          detail:
            'With 2.5 ft arms across an 8.5 ft span, the open bay measures 3.5 ft wide—ample room for a kneeling bench or garden cart.',
        },
        {
          label: 'Top Crossbar Manifold Feeds All 3 Wings',
          detail:
            'A single 1/2" poly header runs along the 8.5 ft back crossbar, dropping straight 1/4" laterals down the left arm (7 ft), center bridge (2.5 ft), and right arm (7 ft).',
        },
        {
          label: '0.1" Thin-Wall Hydrozone Precision',
          detail:
            'Every emitter stays strictly inside the 41.8 sq ft metal soil cavity so zero water puddles onto your gravel or mulched center walkway.',
        },
      ],
    },
    pitfalls: {
      heading: 'Common U-Shaped Metal Bed Irrigation Mistakes',
      items: [
        {
          title: 'Spanning 1/4" tubing across the open walkway mouth',
          fix: 'Always feed from the solid back crossbar so you never step on or trip over micro-tubing entering the path.',
        },
        {
          title: 'Using an unclipped grid in the center bridge',
          fix: 'Shorter 2.5 ft bridge laterals still need end-plugs and stakes to stay clear of the interior metal corners.',
        },
        {
          title: 'Forgetting individual arm shutoffs for mixed crops',
          fix: 'Add $1 inline 1/4" goof valves on one wing if you grow drought-tolerant Mediterranean herbs on one side and thirsty tomatoes on the other.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: 'Vego 7\' × 8.5\' U-Shaped Wing Layout',
      summary:
        'Divide the three wings by sun exposure and reachability for effortless harvesting.',
      col1Label: 'Bed Wing',
      col2Label: 'Width & Reach',
      col3Label: 'Suggested Planting',
      rows: [
        {
          zone: 'Back Crossbar Bridge',
          spec: '8.5\' × 2.5\' (12" emitter grid)',
          note: 'Tall trellised tomatoes, pole beans, or vining squash along back edge',
        },
        {
          zone: 'Left & Right Side Wings',
          spec: '2.5\' × 4.5\' extensions',
          note: 'Bush peppers, kale, strawberries, and root crops within easy 15" reach',
        },
        {
          zone: 'Center Walkway Bay',
          spec: '3.5\' × 4.5\' open path',
          note: 'Mulch, pavers, or decomposed granite—zero drip overspray',
        },
      ],
    },
    faqs: [
      {
        question: 'How many emitters and GPH does a 7×8.5 Vego U-shaped bed use?',
        answer:
          'At 12" loam spacing with 0.5 GPH emitters, the three wings run ~40 emitters (~20 GPH total), well under a single faucet zone capacity.',
      },
      {
        question: 'How wide is the center walkway on a 7×8.5 bed with 2.5 ft arms?',
        answer:
          'Subtracting two 2.5 ft arms from the 8.5 ft width leaves a comfortable 3.5-foot (42-inch) center walkway.',
      },
      {
        question: 'How much soil does a 17" Vego U-shaped bed hold?',
        answer:
          'With ~41.8 sq ft of interior soil area and 15.5" active depth, it holds roughly 54–59 cu ft (~2.0–2.2 cubic yards) with settling—use our Soil Mix link below for exact bag counts.',
      },
      {
        question: 'Can I use this blueprint for larger 7×11.5 Vego U-shaped kits?',
        answer:
          'Yes—open the Full Drip Grid Planner and drag the Length slider to 11.5 ft to recalculate lateral counts and BOM automatically.',
      },
    ],
    relatedSlugs: [
      'u-shaped-drip-irrigation',
      'vego-17-inch-drip-irrigation-layout',
      'vego-17-inch-9-in-1-soil-calculator',
      'vego-32-inch-extra-tall-soil-hugelkultur',
    ],
  },
  {
    slug: 'birdies-29-inch-tall-soil-hugelkultur',
    href: '/plans/birdies-29-inch-tall-soil-hugelkultur/',
    toolType: 'soil-mix',
    bedConstruction: 'metal-modular',
    brandDisclaimer: METAL_BRAND_DISCLAIMER,
    sizeLabel: 'Birdies 29" Tall',
    categoryLabel: "Soil & Mel's Mix",
    parentToolHref: '/soil-mix/',
    parentToolLabel: 'Open Full Soil Mix Calculator',
    title: 'Birdies 29" Tall 8-in-1 Soil & Hugelkultur | RaisedBedGrid',
    description:
      'Calculate exact soil cubic feet and Hugelkultur base savings for Birdies 29" tall 8-in-1 metal raised beds (3×6 ft), with retail bag & wet weight math.',
    h1: 'Birdies 29" Tall 8-in-1 Soil & Hugelkultur Blueprint',
    subtitle:
      'Filling the lower 13 inches of a 29" Birdies 3\' × 6\' bed with logs and leaves saves ~18.5 cu ft of bagged soil while keeping 14.5" of fertile top mix.',
    lastmod: '2026-12-14',
    initialInput: {
      lengthFt: 6,
      widthFt: 3,
      heightIn: 29,
      bedCount: 1,
      wallThicknessIn: 0.1,
      topHeadspaceIn: 1.5,
      bottomFillerIn: 13,
      recipe: 'mels-mix',
      bagSizeCuFt: 1.5,
      includeSettlingBuffer: true,
      cornerStyle: 'rounded',
    },
    engineeringNotes: {
      heading: 'Why Birdies Recommends Hugelkultur for 29" Tall Beds',
      intro:
        'At 29 inches tall, Birdies Large 8-in-1 beds eliminate bending—but filling all 29 inches with commercial potting mix is expensive and unnecessary.',
      bullets: [
        {
          label: '13" Bottom Organic Base Saves ~18.5 cu ft',
          detail:
            'Logs, sticks, and dry leaves in the bottom 13 inches cut retail soil purchases nearly in half (~22.7 cu ft / ~16 bags @ 1.5 cu ft with settling).',
        },
        {
          label: '14.5" Active Top Soil Zone',
          detail:
            'After 1.5" top headspace and 13" Hugelkultur filler, 14.5" of active soil handles deep tomatoes, brassicas, and overwintered garlic.',
        },
        {
          label: '0.1" Steel Wall + Rounded Corners',
          detail:
            'Thin Aluzinc steel walls and curved corners subtract ~0.86 sq ft from the 3×6 footprint, giving an accurate fill volume without overbuying.',
        },
      ],
    },
    pitfalls: {
      heading: 'Common Birdies 29" Filling Mistakes',
      items: [
        {
          title: 'Underestimating settling over loosely stacked branches',
          fix: 'Thoroughly stomp down twigs and hose-soak leaf layers before pouring your top 14.5" of compost and soil.',
        },
        {
          title: 'Using straight garden soil from a big-box bag',
          fix: 'In-ground "garden soil" compacts inside tall containers; choose lightweight potting mix or a 1/3 compost, coir, vermiculite Mel\'s Mix.',
        },
        {
          title: 'Skipping the 15"–17" top drip headspace',
          fix: 'Leave 1.5" below the safety edging for cedar mulch so drip irrigation saturates evenly without spilling.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: 'Birdies 29" Tall 8-in-1 Common Layouts (With 13" Filler)',
      summary:
        'Compare soil needed across popular 8-in-1 panel assemblies when using a 13" Hugelkultur base.',
      col1Label: 'Birdies Layout',
      col2Label: 'Dimensions',
      col3Label: 'Top Soil Needed (+10% Settling)',
      rows: [
        {
          zone: 'Large Rectangle (Default)',
          spec: '3.0\' × 6.0\' × 29"',
          note: '~22.7 cu ft (~16 bags @ 1.5 cu ft) + 18.5 cu ft filler',
        },
        {
          zone: 'Narrow Long Bed',
          spec: '2.0\' × 7.0\' × 29"',
          note: '~17.4 cu ft (~12 bags @ 1.5 cu ft) + 14.2 cu ft filler',
        },
        {
          zone: 'Compact 4×3 Rectangle',
          spec: '3.0\' × 4.0\' × 29"',
          note: '~14.7 cu ft (~10 bags @ 1.5 cu ft) + 12.0 cu ft filler',
        },
        {
          zone: 'Medium Square',
          spec: '3.0\' × 3.0\' × 29"',
          note: '~10.7 cu ft (~8 bags @ 1.5 cu ft) + 8.7 cu ft filler',
        },
      ],
    },
    faqs: [
      {
        question: 'How much soil do I need for a Birdies 29" 3×6 raised bed?',
        answer:
          'Using the recommended 13" Hugelkultur log/leaf base and 1.5" headspace, you need ~22.7 cu ft of soil (~16 bags of 1.5 cu ft mix). Filling all 29" with soil takes ~43 cu ft.',
      },
      {
        question: 'What can I put in the bottom half of a Birdies 29" tall bed?',
        answer:
          'Untreated hardwood logs, pruned fruit tree branches, pine cones, shredded leaves, and cardboard—all free yard biomass that decomposes slowly.',
      },
      {
        question: 'Are Birdies 29" beds safe on concrete patios?',
        answer:
          'Yes, on slab-on-grade patios, though water stains can seep under the open bottom. Place cardboard and coarse gravel or a landscaping fabric liner underneath if desired.',
      },
      {
        question: 'How does Birdies 29" compare to Vego 32" in soil volume?',
        answer:
          'A Birdies 3×6 (18 sq ft nominal) holds about 20% less soil than a Vego 3.5×6.5 (22.75 sq ft nominal), making Birdies slightly cheaper per bed to fill.',
      },
    ],
    relatedSlugs: [
      'birdies-15-inch-drip-irrigation-layout',
      'vego-32-inch-extra-tall-soil-hugelkultur',
      'vego-17-inch-9-in-1-soil-calculator',
      '3x6-drip-irrigation',
    ],
  },
  {
    slug: 'birdies-15-inch-drip-irrigation-layout',
    href: '/plans/birdies-15-inch-drip-irrigation-layout/',
    toolType: 'drip-grid',
    bedConstruction: 'metal-modular',
    brandDisclaimer: METAL_BRAND_DISCLAIMER,
    sizeLabel: 'Birdies 15" Drip',
    categoryLabel: 'Drip Irrigation',
    parentToolHref: '/',
    parentToolLabel: 'Open Full Drip Grid Planner',
    title: 'Birdies 15" Metal Raised Bed Drip Blueprint | RaisedBedGrid',
    description:
      'Free drip irrigation layout for Birdies 15" modular metal raised beds (3×6 ft): 3 lateral rows, 18 emitters, 100% loam coverage, and printable hardware BOM.',
    h1: 'Birdies 15" Metal Raised Bed Drip Irrigation Blueprint',
    subtitle:
      'Three 1/4" emitter lines spaced 12 inches apart across a 35.8" × 71.8" interior steel cavity deliver 9.0 GPH and 100% wetting overlap.',
    lastmod: '2026-12-14',
    initialInput: {
      bedShape: 'rectangle',
      lengthFt: 6,
      widthFt: 3,
      heightIn: 15,
      wallThicknessIn: 0.1,
      soilType: 'loam',
      emitterSpacingIn: 12,
      emitterFlowGph: 0.5,
    },
    engineeringNotes: {
      heading: 'Why 3×6 Birdies Beds Hit 100% Coverage on 3 Rows',
      intro:
        'A 3\' × 6\' Birdies 8-in-1 bed has a clean 35.8" interior width—meaning three 1/4" rows at 12" spacing align symmetrically with zero wasted overlap.',
      bullets: [
        {
          label: 'Symmetrical 3-Row × 6-Emitter Grid',
          detail:
            'Rows sit at 5.9", 17.9", and 29.9" across the 35.8" width, placing every outer emitter within 6 inches of the corrugated steel wall for full 18" loam overlap.',
        },
        {
          label: 'Ultra-Low 9.0 GPH Draw Per Bed',
          detail:
            'At 0.5 GPH per emitter, an entire Birdies 3×6 bed uses just 9.0 GPH—allowing up to 15+ beds on a single residential hose-bib timer.',
        },
        {
          label: 'Clip-Free Over-Rim Plumbing',
          detail:
            'Use two 1/2" compression elbows to bring the poly header neatly over the Birdies safety edging strip without drilling metal.',
        },
      ],
    },
    pitfalls: {
      heading: 'Common Birdies 15" Irrigation Mistakes',
      items: [
        {
          title: 'Using only 2 drip lines in a 3-foot wide bed',
          fix: 'Two rows leave a dry strip along the center spine in sandy or loamy mixes. Run 3 rows for uniform germination.',
        },
        {
          title: 'Running high-flow 1.0 GPH emitters in shallow 15" soil',
          fix: 'Use 0.5 GPH pressure-compensating emitters so water spreads sideways instead of flushing nutrients straight out the bottom.',
        },
        {
          title: 'Omitting a 25 PSI regulator at the faucet',
          fix: 'Household spigots run at 50–80 PSI and will blow 1/4" barbed tees off your manifold without a $9 regulator.',
        },
      ],
    },
    cropOrBuildGuide: {
      heading: 'Birdies 3×6 (15" Low) Crop & Drip Alignment',
      summary:
        'Three 12-inch lateral rows map cleanly onto a 3×6 Square Foot Gardening grid (18 squares total).',
      col1Label: 'Row Position',
      col2Label: 'Specs',
      col3Label: 'Ideal Crops',
      rows: [
        {
          zone: 'North Edge Row (Row 1)',
          spec: '6 emitters @ 12" (3.0 GPH)',
          note: 'Treliised pole beans, peas, or determinate patio tomatoes',
        },
        {
          zone: 'Center Spine (Row 2)',
          spec: '6 emitters @ 12" (3.0 GPH)',
          note: 'Bell peppers, kale, Swiss chard, or companion marigolds',
        },
        {
          zone: 'South Front Row (Row 3)',
          spec: '6 emitters @ 12" (3.0 GPH)',
          note: 'Bush basil, butterhead lettuce, radishes, and carrots',
        },
      ],
    },
    faqs: [
      {
        question: 'How many drip lines fit in a 3×6 Birdies raised bed?',
        answer:
          'Three 1/4" lateral lines spaced 12 inches apart fit a 3×6 Birdies bed cleanly, using 18 emitters total and achieving 100% loam wetting coverage.',
      },
      {
        question: 'What is the total GPH for a Birdies 3×6 drip layout?',
        answer:
          'With 18 emitters at 0.5 GPH each, total flow is 9.0 GPH (0.15 GPM)—meaning you can run a dozen Birdies beds simultaneously on one timer.',
      },
      {
        question: 'Should I switch to 6" emitter spacing if I plant carrots or sandy mix?',
        answer:
          'Yes—if your soil mix is very sandy or you direct-seed dense root crops, toggle Emitter Spacing to 6" above to double emitter density.',
      },
      {
        question: 'Does this same layout work for Birdies 29" tall 3×6 beds?',
        answer:
          'Yes! Footprint and emitter coverage are identical—just allow an extra 14 inches of 1/2" poly riser tubing to climb up the taller 29" sidewall.',
      },
    ],
    relatedSlugs: [
      'birdies-29-inch-tall-soil-hugelkultur',
      '3x6-drip-irrigation',
      'vego-17-inch-drip-irrigation-layout',
      'vego-17-inch-9-in-1-soil-calculator',
    ],
  },
];

export function getPresetPlanBySlug(slug: string): PresetPlan | undefined {
  return PRESET_PLANS.find((plan) => plan.slug === slug);
}
