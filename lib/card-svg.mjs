import { VERDICT_META, getTopWatchTags } from './scoring.mjs';

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text, maxChars = 26, maxLines = 2) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

export function generateCardSvg(report) {
  const meta = VERDICT_META[report.verdict] || VERDICT_META.avoid;
  const nameLines = wrapText(report.product.name || 'Food product', 24, 2);
  const tags = getTopWatchTags(report, 3);
  const brandLine = [report.product.brand, report.product.quantity].filter(Boolean).join(' · ') || report.product.code;

  const nameSvg = nameLines
    .map(
      (line, idx) =>
        `<text x="90" y="${290 + idx * 66}" fill="#3a1d16" font-family="Anton, Impact, sans-serif" font-size="60" font-weight="400">${escapeXml(
          line.toUpperCase()
        )}</text>`
    )
    .join('');

  const tagsSvg = (tags.length ? tags : ['No harmful ingredient found'])
    .map((tag, idx) => {
      const y = 735 + idx * 68;
      const dotColor = tags.length ? meta.hex : '#16a34a';
      return `
        <rect x="90" y="${y - 36}" width="900" height="52" rx="16" fill="#fff5e8" stroke="#ecdcc8" stroke-width="2" />
        <circle cx="122" cy="${y - 10}" r="8" fill="${dotColor}" />
        <text x="148" y="${y}" fill="#3a1d16" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="28" font-weight="700">${escapeXml(
          tag
        )}</text>
      `;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
  <rect width="1080" height="1080" fill="#fff5e8" />
  <rect x="52" y="52" width="976" height="976" rx="44" fill="#ffffff" stroke="#3a1d16" stroke-width="8" />
  <rect x="90" y="96" width="900" height="86" rx="22" fill="#ffe13b" stroke="#3a1d16" stroke-width="5" />
  <rect x="120" y="115" width="48" height="48" rx="14" fill="#ff5b1f" />
  <rect x="131" y="128" width="4" height="22" rx="1.5" fill="#fff5e8" />
  <rect x="139" y="124" width="6" height="30" rx="1.5" fill="#fff5e8" />
  <rect x="149" y="129" width="4" height="20" rx="1.5" fill="#fff5e8" />
  <rect x="157" y="126" width="4" height="26" rx="1.5" fill="#fff5e8" />
  <text x="184" y="153" fill="#3a1d16" font-family="Anton, Impact, sans-serif" font-size="38">TRUE<tspan fill="#ff5b1f">LABEL</tspan></text>
  <text x="958" y="150" text-anchor="end" fill="#3a1d16" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="22" font-weight="800">FOOD LABEL CHECK</text>

  ${nameSvg}
  <text x="90" y="${290 + nameLines.length * 66}" fill="#6b5a52" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="30" font-weight="600">${escapeXml(
    brandLine
  )}</text>

  <rect x="90" y="458" width="900" height="196" rx="32" fill="${meta.hex}" stroke="#3a1d16" stroke-width="6" />
  <text x="136" y="544" fill="#ffffff" font-family="Anton, Impact, sans-serif" font-size="58">${escapeXml(
    meta.label.toUpperCase()
  )}</text>
  <text x="136" y="596" fill="#ffffff" opacity="0.92" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="26" font-weight="600">${escapeXml(
    meta.sub
  )}</text>
  <text x="944" y="578" text-anchor="end" fill="#ffffff" font-family="Anton, Impact, sans-serif" font-size="112">${report.score}</text>
  <text x="944" y="620" text-anchor="end" fill="#ffffff" opacity="0.88" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="24" font-weight="700">OUT OF 100</text>

  <text x="90" y="688" fill="#6b5a52" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="2">${
    tags.length ? 'WATCH OUT FOR' : 'GOOD NEWS'
  }</text>
  ${tagsSvg}

  <text x="540" y="990" text-anchor="middle" fill="#6b5a52" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="24" font-weight="700">Free food label check for India · Data: Open Food Facts</text>
</svg>`;
}
