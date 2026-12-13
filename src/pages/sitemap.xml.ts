import type { APIRoute } from 'astro';
import { TOOL_ROUTES } from '../data/routes';

const STATIC_PAGES = ['/about/', '/privacy/', '/terms/'];

export const GET: APIRoute = ({ site }) => {
  const baseUrl = (site?.toString() ?? 'https://raisedbedgrid.com').replace(/\/$/, '');
  const urls = [
    ...TOOL_ROUTES.map((route) => ({
      loc: `${baseUrl}${route.href}`,
      priority: route.href === '/' ? '1.0' : '0.8',
    })),
    ...STATIC_PAGES.map((path) => ({
      loc: `${baseUrl}${path}`,
      priority: '0.4',
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (entry) => `  <url>
    <loc>${entry.loc}</loc>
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
