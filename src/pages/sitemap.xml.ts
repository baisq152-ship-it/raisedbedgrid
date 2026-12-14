import type { APIRoute } from 'astro';
import { PLANS_HUB_META, PRESET_PLANS } from '../data/preset-plans';
import { STATIC_ROUTES, TOOL_ROUTES } from '../data/routes';

export const GET: APIRoute = ({ site }) => {
  const baseUrl = (site?.toString() ?? 'https://raisedbedgrid.com').replace(/\/$/, '');
  const urls = [
    ...TOOL_ROUTES.map((route) => ({
      loc: `${baseUrl}${route.href}`,
      lastmod: route.lastmod,
      priority: route.href === '/' ? '1.0' : '0.8',
    })),
    {
      loc: `${baseUrl}${PLANS_HUB_META.href}`,
      lastmod: PLANS_HUB_META.lastmod,
      priority: '0.8',
    },
    ...PRESET_PLANS.map((plan) => ({
      loc: `${baseUrl}${plan.href}`,
      lastmod: plan.lastmod,
      priority: '0.7',
    })),
    ...STATIC_ROUTES.map((route) => ({
      loc: `${baseUrl}${route.href}`,
      lastmod: route.lastmod,
      priority: route.priority,
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (entry) => `  <url>
    <loc>${entry.loc}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <priority>${entry.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
