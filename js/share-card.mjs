import { VERDICT_META, getTopWatchTags } from '/lib/scoring.mjs';
import { proxyImageUrl } from '/js/ui-components.mjs';

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

async function loadCanvasImage(url) {
  const src = proxyImageUrl(url);
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function generateShareCardFile(report) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  const meta = VERDICT_META[report.verdict] || VERDICT_META.avoid;

  // Background
  ctx.fillStyle = '#fff5e8';
  ctx.fillRect(0, 0, 1080, 1080);

  // Main white frame
  roundRectPath(ctx, 52, 52, 976, 976, 44);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#3a1d16';
  ctx.stroke();

  // Yellow header bar
  roundRectPath(ctx, 90, 96, 900, 86, 22);
  ctx.fillStyle = '#ffe13b';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#3a1d16';
  ctx.stroke();

  // Brand mark
  roundRectPath(ctx, 120, 115, 48, 48, 14);
  ctx.fillStyle = '#ff5b1f';
  ctx.fill();
  ctx.fillStyle = '#fff5e8';
  ctx.fillRect(131, 128, 4, 22);
  ctx.fillRect(139, 124, 6, 30);
  ctx.fillRect(149, 129, 4, 20);
  ctx.fillRect(157, 126, 4, 26);

  ctx.font = '400 38px Anton, Impact, sans-serif';
  ctx.fillStyle = '#3a1d16';
  ctx.fillText('TRUE', 184, 153);
  const tw = ctx.measureText('TRUE').width;
  ctx.fillStyle = '#ff5b1f';
  ctx.fillText('LABEL', 184 + tw, 153);

  ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#3a1d16';
  ctx.textAlign = 'right';
  ctx.fillText('FOOD LABEL CHECK', 956, 149);
  ctx.textAlign = 'left';

  // Product thumbnail
  const img = report.product.image ? await loadCanvasImage(report.product.image) : null;
  let titleX = 90;
  let titleMaxW = 900;
  if (img) {
    roundRectPath(ctx, 90, 228, 156, 156, 24);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ecdcc8';
    ctx.stroke();
    ctx.save();
    roundRectPath(ctx, 98, 236, 140, 140, 18);
    ctx.clip();
    const scale = Math.min(140 / img.width, 140 / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, 98 + (140 - dw) / 2, 236 + (140 - dh) / 2, dw, dh);
    ctx.restore();
    titleX = 276;
    titleMaxW = 714;
  }

  // Product title
  ctx.fillStyle = '#3a1d16';
  ctx.font = '400 58px Anton, Impact, sans-serif';
  const lines = wrapCanvasText(ctx, String(report.product.name || 'Food product').toUpperCase(), titleMaxW, 2);
  lines.forEach((line, idx) => ctx.fillText(line, titleX, 286 + idx * 64));

  ctx.fillStyle = '#6b5a52';
  ctx.font = '600 28px "Plus Jakarta Sans", Arial, sans-serif';
  const sub = [report.product.brand, report.product.quantity].filter(Boolean).join(' · ') || report.product.code;
  ctx.fillText(sub, titleX, 290 + lines.length * 64);

  // Verdict card
  roundRectPath(ctx, 90, 444, 900, 198, 32);
  ctx.fillStyle = meta.hex;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#3a1d16';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '400 58px Anton, Impact, sans-serif';
  ctx.fillText(meta.label.toUpperCase(), 134, 530);

  ctx.font = '600 26px "Plus Jakarta Sans", Arial, sans-serif';
  const vLines = wrapCanvasText(ctx, meta.sub, 560, 2);
  vLines.forEach((line, idx) => ctx.fillText(line, 134, 574 + idx * 32));

  ctx.textAlign = 'right';
  ctx.font = '400 116px Anton, Impact, sans-serif';
  ctx.fillText(String(report.score), 946, 566);
  ctx.font = '700 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('OUT OF 100', 946, 608);
  ctx.textAlign = 'left';

  // Watch list
  const tags = getTopWatchTags(report, 3);
  ctx.fillStyle = '#6b5a52';
  ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(tags.length ? 'WATCH OUT FOR' : 'GOOD NEWS', 90, 694);

  const displayTags = tags.length ? tags : ['No harmful ingredient found'];
  displayTags.forEach((tag, idx) => {
    const ry = 716 + idx * 72;
    roundRectPath(ctx, 90, ry, 900, 56, 16);
    ctx.fillStyle = '#fff5e8';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ecdcc8';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(124, ry + 28, 8, 0, Math.PI * 2);
    ctx.fillStyle = tags.length ? meta.hex : '#16a34a';
    ctx.fill();

    ctx.fillStyle = '#3a1d16';
    ctx.font = '700 26px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(tag, 150, ry + 37);
  });

  // Footer
  ctx.fillStyle = '#6b5a52';
  ctx.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Free food label check for India · Data: Open Food Facts', 540, 988);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not generate image');
  return new File([blob], `truelabel-${report.product.code || 'card'}.png`, { type: 'image/png' });
}
