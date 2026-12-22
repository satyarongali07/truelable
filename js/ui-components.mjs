// Shared SVG icons, animated food illustrations, and HTML helpers for TrueLabel pages.

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeImageUrl(url) {
  if (!url) return '';
  const s = String(url).trim();
  if (s.startsWith('/') || s.startsWith('https://images.openfoodfacts.org/')) return s;
  return '';
}

export function proxyImageUrl(url) {
  const s = safeImageUrl(url);
  if (!s) return '';
  if (s.startsWith('https://images.openfoodfacts.org/')) {
    return `/api/image-proxy?url=${encodeURIComponent(s)}`;
  }
  return s;
}

export function brandLogoHtml() {
  return `<span class="flex items-center gap-2"><span class="flex h-9 w-9 items-center justify-center rounded-xl bg-orange text-cream"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="2" y="5" width="2" height="14" rx=".5"></rect><rect x="6" y="3" width="3" height="18" rx=".5"></rect><rect x="11" y="6" width="2" height="12" rx=".5"></rect><rect x="15" y="4" width="2" height="16" rx=".5"></rect><rect x="19" y="5" width="3" height="14" rx=".5"></rect></svg></span><span class="font-display text-2xl tracking-tight text-brown">TRUE<span class="text-orange">LABEL</span></span></span>`;
}

export function noodlesSvg(size = 56, still = false) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" stroke="#3a1d16" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="food-icon ${still ? 'still' : ''}"><g class="ai-steam"><path d="M22 16c-3-3 3-5 0-9"></path><path d="M32 14c-3-3 3-5 0-9" style="animation-delay:.4s"></path></g><path d="M46 6 30 30M54 10 36 30"></path><path d="M12 31c0-7 9-11 20-11s20 4 20 11z" fill="#ffe13b"></path><path d="M17 26c3-4 5 4 8 0s5 4 8 0 5 4 8 0 4 3 6 1" stroke-width="2.4"></path><path d="M7 31h50c0 13-11 24-25 24S7 44 7 31z" fill="#ff5b1f"></path><path d="M17 41h30" stroke="#fff5e8" stroke-width="2.4"></path></svg>`;
}

export function phoneScanSvg(size = 44) {
  const bars = [22, 25, 27, 30, 34, 36, 39, 41]
    .map((x, idx) => `<rect x="${x}" y="24" width="${idx % 3 === 0 ? 2.2 : 1.2}" height="16"></rect>`)
    .join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" stroke="#3a1d16" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="food-icon"><rect x="16" y="4" width="32" height="56" rx="7" fill="#ffffff"></rect><path d="M28 9h8"></path><g stroke="none" fill="#3a1d16">${bars}</g><path class="ai-scan" d="M19 26h26" stroke="#ff5b1f" stroke-width="3"></path><path d="M20 18v-3h3M44 18v-3h-3M20 46v3h3M44 46v3h-3" stroke-width="2.2"></path></svg>`;
}

export function trafficLightSvg(size = 44) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" stroke="#3a1d16" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="food-icon"><path d="M32 58v-6"></path><rect x="20" y="4" width="24" height="48" rx="10" fill="#3a1d16"></rect><circle class="ai-light" cx="32" cy="16" r="6" fill="#e23b2e" stroke="none"></circle><circle class="ai-light" cx="32" cy="28" r="6" fill="#f59e0b" stroke="none" style="animation-delay:1s"></circle><circle class="ai-light" cx="32" cy="40" r="6" fill="#16a34a" stroke="none" style="animation-delay:2s"></circle></svg>`;
}

export function pdfReportSvg(size = 44) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" stroke="#3a1d16" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="food-icon"><path d="M12 4h28l12 12v42H12z" fill="#ffffff"></path><path d="M40 4v12h12"></path><path d="M12 4h28v10H12z" fill="#ff5b1f" stroke="none"></path><path d="M12 4h28l12 12v42H12z"></path><path d="M20 24h24M20 31h18M20 38h22" stroke-width="2.4" stroke="#cdb9a5"></path><g class="ai-hop"><circle cx="46" cy="48" r="10" fill="#8cc63f"></circle><path d="M46 43v9M42 49l4 4 4-4" stroke-width="2.6"></path></g></svg>`;
}

export function moodFaceSvg(mood, size = 64) {
  const path =
    mood === 'good'
      ? 'M20 38c6 8 18 8 24 0'
      : mood === 'okay'
      ? 'M21 40h22'
      : 'M20 44c6-8 18-8 24 0';
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="food-icon"><g class="ai-blink"><circle cx="22" cy="26" r="3.5" fill="#ffffff" stroke="none"></circle><circle cx="42" cy="26" r="3.5" fill="#ffffff" stroke="none"></circle></g><path d="${path}"></path></svg>`;
}

export function barcodeGraphicSvg() {
  const rects = [0, 8, 14, 24, 30, 40, 46, 52, 62, 68, 76, 84, 90]
    .map((x, idx) => `<rect x="${x}" y="0" width="${idx % 3 === 0 ? 5 : 3}" height="72" rx="1"></rect>`)
    .join('');
  return `<svg width="88" height="64" viewBox="0 0 96 72" fill="currentColor" aria-hidden="true">${rects}</svg>`;
}

export const icons = {
  arrowRight: (size = 18, sw = 2.8) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>`,
  arrowLeft: (size = 18, sw = 2.8) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg>`,
  checkCircle: (size = 22, sw = 2.6) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m16 9-5.5 5.5L8 12"></path></svg>`,
  imageUp: (size = 22, sw = 2.6) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10l-3.1-3.1a2 2 0 0 0-2.814.014L6 21"></path><path d="m14 19 3-3 3 3"></path><path d="M17 22v-6"></path><circle cx="9" cy="9" r="2"></circle></svg>`,
  imageDown: (size = 20, sw = 2.6) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10l-3.1-3.1a2 2 0 0 0-2.814.014L6 21"></path><path d="m14 19 3 3v-5.5"></path><path d="m17 22 3-3"></path><circle cx="9" cy="9" r="2"></circle></svg>`,
  megaphone: (size = 26, sw = 2.4, cls = '') =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" class="${cls}" aria-hidden="true"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"></path><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"></path><path d="M8 6v8"></path></svg>`,
  pause: (size = 20, sw = 2.6) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="14" y="3" width="5" height="18" rx="1"></rect><rect x="5" y="3" width="5" height="18" rx="1"></rect></svg>`,
  play: (size = 20, sw = 2.6) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"></path></svg>`,
  square: (size = 16, sw = 3) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect></svg>`,
  alertTriangle: (size = 20, sw = 2.6, cls = '') =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" class="${cls}" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>`,
  volume2: (size = 20, sw = 2.6) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"></path><path d="M16 9a5 5 0 0 1 0 6"></path><path d="M19.364 18.364a9 9 0 0 0 0-12.728"></path></svg>`,
  whatsapp: () =>
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15h-.01a8.23 8.23 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.22-8.24 8.22Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.13-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z"></path></svg>`,
};

export function renderSimpleFooter() {
  return `<footer class="px-4 pb-6 text-center text-sm text-[var(--muted)]">Free · No sign-up · General information, not medical advice · Made by <a href="https://akshaymaru.xyz" target="_blank" rel="noopener noreferrer" class="font-bold text-brown underline underline-offset-2">Akshay Maru</a></footer>`;
}

export function formatWhatsAppText(report, shareUrl, VERDICT_META) {
  const ing = report.findings
    .filter((f) => f.level === 'high' || f.level === 'medium')
    .map((f) => ({ title: f.title.replace(/\s*\u00b7.*$/, ''), level: f.level }));
  const nut = report.nutrients
    .filter((n) => n.level === 'high' && ['sugars', 'salt', 'fat', 'saturatedFat'].includes(n.key))
    .map((n) => ({ title: `High ${n.label.toLowerCase()}`, level: 'high' }));
  const top = [...ing.filter((x) => x.level === 'high'), ...nut, ...ing.filter((x) => x.level !== 'high')]
    .slice(0, 3)
    .map((x) => x.title);
  const meta = VERDICT_META[report.verdict] || VERDICT_META.avoid;
  return [
    `${meta.emoji} *${report.product.name}* scored *${report.score}/100* on TrueLabel: ${meta.label}.`,
    top.length ? `Watch out: ${top.join(', ')}` : 'No harmful ingredient found.',
    '',
    `Check it yourself (free): ${shareUrl}`,
  ].join('\n');
}
