export interface SvgViewBoxSize {
  width: number;
  height: number;
}

export interface ExportBlueprintPngOptions {
  containerEl: HTMLElement | null;
  title: string;
  subtitle: string;
  filename: string;
  watermarkDomain?: string;
  scale?: number;
}

const DEFAULT_VIEWBOX: SvgViewBoxSize = { width: 920, height: 560 };

/**
 * 解析 SVG viewBox 属性宽高；缺失或格式异常时回退到标准蓝图尺寸 920×560。
 */
export function parseSvgViewBox(viewBoxAttr: string | null): SvgViewBoxSize {
  if (!viewBoxAttr) return DEFAULT_VIEWBOX;
  const parts = viewBoxAttr
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length !== 4 || !Number.isFinite(parts[2]) || !Number.isFinite(parts[3])) {
    return DEFAULT_VIEWBOX;
  }
  if (parts[2] <= 0 || parts[3] <= 0) return DEFAULT_VIEWBOX;
  return { width: parts[2], height: parts[3] };
}

/**
 * 生成干净的 kebab-case 下载文件名（始终以 .png 结尾）。
 */
export function buildBlueprintFilename(toolSlug: string, specSlug: string): string {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const t = clean(toolSlug) || 'blueprint';
  const sp = clean(specSlug);
  return sp ? `raisedbedgrid-${t}-${sp}.png` : `raisedbedgrid-${t}.png`;
}

/**
 * 为导出的 SVG 注入标准 xmlns、明确像素宽高与独立字体样式，确保 Canvas 光栅化时字形与排版不丢失。
 */
export function buildStandaloneBlueprintSvg(svgMarkup: string, width: number, height: number): string {
  const styleBlock =
    '<style>' +
    'text { font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }' +
    '.font-mono-num, .font-mono-num text, text.font-mono-num { font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace; font-variant-numeric: tabular-nums; }' +
    '</style>';

  let out = svgMarkup.trim();
  if (!/\bxmlns=/.test(out)) {
    out = out.replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  out = out.replace(/<svg\b([^>]*)>/, (_match, attrs: string) => {
    const cleaned = attrs
      .replace(/\s+width=(["']).*?\1/gi, '')
      .replace(/\s+height=(["']).*?\1/gi, '');
    return `<svg${cleaned} width="${width}" height="${height}">${styleBlock}`;
  });
  return out;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadSvgImage(svgMarkup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode SVG blueprint image'));
    };
    img.src = url;
  });
}

/**
 * 将实时响应式蓝图 SVG 渲染为带建筑纸底纹、标题规格与 raisedbedgrid.com 水印的高清 PNG 并触发下载。
 */
export async function exportBlueprintPng({
  containerEl,
  title,
  subtitle,
  filename,
  watermarkDomain = 'raisedbedgrid.com',
  scale = 2,
}: ExportBlueprintPngOptions): Promise<string> {
  const svgEl = containerEl?.querySelector('svg');
  if (!svgEl) {
    throw new Error('Blueprint SVG element not found');
  }

  try {
    await document.fonts?.ready;
  } catch {
    // Ignore font readiness errors in non-standard environments
  }

  const vb = parseSvgViewBox(svgEl.getAttribute('viewBox'));
  const rawMarkup = new XMLSerializer().serializeToString(svgEl);
  const standaloneSvg = buildStandaloneBlueprintSvg(rawMarkup, vb.width, vb.height);
  const svgImg = await loadSvgImage(standaloneSvg);

  const padX = 32;
  const headerH = 84;
  const footerH = 44;
  const cardPad = 14;
  const logicalW = vb.width + (padX + cardPad) * 2;
  const logicalH = headerH + vb.height + cardPad * 2 + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(logicalW * scale);
  canvas.height = Math.round(logicalH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(scale, scale);

  // Warm linen background (#F7F5F0) + crisp architectural border
  ctx.fillStyle = '#F7F5F0';
  ctx.fillRect(0, 0, logicalW, logicalH);
  ctx.strokeStyle = '#DDD7CC';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, logicalW - 1, logicalH - 1);

  // Header left: title + subtitle
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#1E3A2F';
  ctx.font = '600 22px "Fraunces", Georgia, serif';
  ctx.fillText(title, padX, 38);

  ctx.fillStyle = '#5A645E';
  ctx.font = '500 13px "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.fillText(subtitle, padX, 62);

  // Header right: terracotta domain pill
  ctx.font = '600 13px "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace';
  const badgeTextW = ctx.measureText(watermarkDomain).width;
  const badgeW = badgeTextW + 24;
  const badgeH = 28;
  const badgeX = logicalW - padX - badgeW;
  const badgeY = 26;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
  ctx.fillStyle = '#C86D51';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(watermarkDomain, badgeX + 12, badgeY + badgeH / 2 + 0.5);

  // Blueprint white card
  const cardX = padX;
  const cardY = headerH;
  const cardW = vb.width + cardPad * 2;
  const cardH = vb.height + cardPad * 2;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#DDD7CC';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Draw hydrated blueprint SVG inside card
  ctx.drawImage(svgImg, cardX + cardPad, cardY + cardPad, vb.width, vb.height);

  // Footer attribution bar
  const footerY = cardY + cardH + 26;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#5A645E';
  ctx.font = '500 12px "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.fillText('RaisedBedGrid • Free Printable Raised Garden Bed Blueprint', padX, footerY);

  const siteStr = `https://${watermarkDomain}/`;
  ctx.fillStyle = '#1E3A2F';
  ctx.font = '600 12px "JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace';
  const siteW = ctx.measureText(siteStr).width;
  ctx.fillText(siteStr, logicalW - padX - siteW, footerY);

  const downloadBlobUrl = await new Promise<string>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(URL.createObjectURL(blob));
      } else {
        resolve(canvas.toDataURL('image/png'));
      }
    }, 'image/png');
  });

  const anchor = document.createElement('a');
  anchor.href = downloadBlobUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  if (downloadBlobUrl.startsWith('blob:')) {
    window.setTimeout(() => URL.revokeObjectURL(downloadBlobUrl), 5000);
  }

  return filename;
}
