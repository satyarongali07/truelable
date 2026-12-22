import { detectCategory, scoreProduct } from '/lib/scoring.mjs';
import {
  barcodeGraphicSvg,
  escapeHtml,
  icons,
  pdfReportSvg,
  phoneScanSvg,
  trafficLightSvg,
} from '/js/ui-components.mjs';
import { renderReportView } from '/js/report-view.mjs';

const mainEl = document.getElementById('scan-main');
const rightNavEl = document.getElementById('scan-nav-right');

let state = { name: 'home', error: null };
let typedCode = '';
let activeCleanup = null;
let stopCameraFn = null;

function setState(next) {
  if (stopCameraFn) {
    stopCameraFn();
    stopCameraFn = null;
  }
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
  state = next;
  renderHeaderAction();
  render();
  window.scrollTo(0, 0);
}

function renderHeaderAction() {
  if (!rightNavEl) return;
  const isHome = state.name === 'home';
  rightNavEl.innerHTML = `
    <a href="/dashboard" class="text-sm font-extrabold uppercase">Board</a>
    ${
      isHome
        ? '<a href="/" class="text-sm font-extrabold uppercase">Home</a>'
        : '<button type="button" id="start-over-btn" class="text-sm font-extrabold uppercase">Start over</button>'
    }
  `;
  rightNavEl.querySelector('#start-over-btn')?.addEventListener('click', () => setState({ name: 'home', error: null }));
}

async function lookupBarcode(rawCode) {
  const code = String(rawCode || '').replace(/\D/g, '');
  if (code.length < 6) return;
  setState({ name: 'loading' });
  try {
    const res = await fetch(`/api/product/${encodeURIComponent(code)}`);
    if (res.status === 404) {
      setState({ name: 'notFound', code });
      return;
    }
    if (!res.ok) throw new Error('Lookup failed');
    const data = await res.json();
    const report = scoreProduct(data.product);
    setState({ name: 'result', report });
  } catch {
    setState({
      name: 'home',
      error: 'No internet or the server had a problem. Please try again.',
    });
  }
}

async function decodeBarcodeFromFile(file) {
  // 1. Try native BarcodeDetector first when supported
  if ('BarcodeDetector' in window) {
    try {
      const detector = new window.BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'],
      });
      const bmp = await createImageBitmap(file);
      const hits = await detector.detect(bmp);
      bmp.close?.();
      if (hits?.length && hits[0].rawValue) return hits[0].rawValue;
    } catch {
      // Fall through to ZXing
    }
  }

  // 2. Fallback to @zxing/library UMD bundle
  const ZXing = window.ZXing;
  if (!ZXing?.BrowserMultiFormatReader) return null;
  const reader = new ZXing.BrowserMultiFormatReader();
  const objUrl = URL.createObjectURL(file);
  try {
    const res = await reader.decodeFromImageUrl(objUrl);
    return res?.getText?.() || null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

function renderHome() {
  mainEl.innerHTML = `
    <div class="grid items-start gap-6 md:grid-cols-[1fr_1.1fr] md:gap-10">
      <div class="flex min-w-0 flex-col gap-5">
        <div>
          <h1 class="font-display text-5xl md:text-7xl">Check a <span class="text-orange">food packet</span></h1>
          <p class="mt-3 text-lg text-[var(--muted)]">Find the barcode on the back of the packet and scan it.</p>
        </div>
        ${
          state.error
            ? `<p class="rounded-2xl bg-red-50 p-4 text-red-800">${escapeHtml(state.error)}</p>`
            : ''
        }
        <ul class="hidden gap-3 md:grid">
          <li class="flex items-center gap-4 rounded-2xl border-2 border-[var(--line)] bg-white p-3">
            <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-cream">${phoneScanSvg(44)}</span>
            <span><b class="block">Hold the barcode flat</b><span class="text-[var(--muted)]">Keep it inside the box, in good light.</span></span>
          </li>
          <li class="flex items-center gap-4 rounded-2xl border-2 border-[var(--line)] bg-white p-3">
            <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-cream">${trafficLightSvg(44)}</span>
            <span><b class="block">Get a clear answer</b><span class="text-[var(--muted)]">Green, amber or red — with reasons.</span></span>
          </li>
          <li class="flex items-center gap-4 rounded-2xl border-2 border-[var(--line)] bg-white p-3">
            <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-cream">${pdfReportSvg(44)}</span>
            <span><b class="block">Save the free PDF</b><span class="text-[var(--muted)]">Keep it, print it or share it.</span></span>
          </li>
        </ul>
      </div>

      <div class="flex min-w-0 flex-col gap-4">
        <button type="button" id="tap-to-scan-btn" class="doodles relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-[2rem] bg-sky text-[#173a5e] shadow-[0_6px_0_0_var(--brown)] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-none md:aspect-[16/9]">
          ${barcodeGraphicSvg()}
          <span class="font-display text-4xl md:text-5xl">Tap to scan</span>
          <span class="absolute right-4 top-4 rounded-full bg-orange px-3 py-1 text-sm font-extrabold uppercase text-white">Free</span>
        </button>

        <button type="button" id="photo-upload-btn" class="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-brown bg-white px-3 text-base font-extrabold sm:text-lg">
          ${icons.imageUp(22, 2.6)} Use a photo of the barcode
        </button>
        <input id="photo-file-input" type="file" accept="image/*" hidden>

        <div class="flex items-center gap-3 text-sm text-[var(--muted)]">
          <span class="h-px flex-1 bg-[var(--line)]"></span>
          or type the number
          <span class="h-px flex-1 bg-[var(--line)]"></span>
        </div>

        <form id="barcode-form" class="flex min-w-0 gap-2">
          <input id="barcode-input" aria-label="Barcode number" inputmode="numeric" autocomplete="off" value="${escapeHtml(
            typedCode
          )}" placeholder="8901058000290" class="h-14 min-w-0 flex-1 rounded-2xl border-2 border-brown bg-white px-4 text-lg tracking-wider outline-none focus:border-[var(--brand)]">
          <button id="barcode-submit" type="submit" ${
            typedCode.length < 6 ? 'disabled' : ''
          } class="h-14 shrink-0 rounded-2xl bg-orange px-5 text-lg font-extrabold uppercase text-white shadow-[0_4px_0_0_var(--brown)] disabled:opacity-40 sm:px-6">Check</button>
        </form>
      </div>
    </div>
  `;

  const input = mainEl.querySelector('#barcode-input');
  const submitBtn = mainEl.querySelector('#barcode-submit');
  const fileInput = mainEl.querySelector('#photo-file-input');

  mainEl.querySelector('#tap-to-scan-btn')?.addEventListener('click', () => setState({ name: 'scan' }));
  mainEl.querySelector('#photo-upload-btn')?.addEventListener('click', () => fileInput?.click());

  fileInput?.addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setState({ name: 'loading' });
    const code = await decodeBarcodeFromFile(file);
    if (code) {
      lookupBarcode(code);
    } else {
      setState({
        name: 'home',
        error: 'Could not read a barcode in that photo. Try a closer, clearer photo.',
      });
    }
  });

  input?.addEventListener('input', () => {
    typedCode = input.value.replace(/\D/g, '').slice(0, 14);
    if (input.value !== typedCode) input.value = typedCode;
    submitBtn.disabled = typedCode.length < 6;
  });

  mainEl.querySelector('#barcode-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    lookupBarcode(typedCode);
  });
}

function renderCameraScan() {
  mainEl.innerHTML = `
    <div class="grid items-start gap-6 md:grid-cols-[1.5fr_1fr]">
      <div class="relative aspect-[3/4] w-full overflow-hidden rounded-[2rem] border-4 border-brown bg-black shadow-[0_6px_0_0_var(--brown)] md:aspect-[4/3]">
        <video id="camera-video" autoplay playsinline muted class="h-full w-full object-cover"></video>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <div class="relative h-40 w-[78%] max-w-sm rounded-3xl border-4 border-yellow shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
            <div class="ai-scan absolute inset-x-4 top-6 h-1 rounded-full bg-red-500 shadow-[0_0_12px_#ef4444]"></div>
          </div>
          <div class="mt-6 flex flex-col items-center gap-2">
            <p id="scan-status-text" class="text-center text-lg font-bold text-white drop-shadow">Hold the barcode inside the box</p>
            <div class="flex gap-1.5" aria-hidden="true" id="scan-stability-bars">
              <span class="h-2 w-8 rounded-full bg-white/35 transition-colors"></span>
              <span class="h-2 w-8 rounded-full bg-white/35 transition-colors"></span>
              <span class="h-2 w-8 rounded-full bg-white/35 transition-colors"></span>
            </div>
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <div class="hidden rounded-3xl bg-yellow p-6 md:block">
          <p class="font-display text-3xl">Scanning tips</p>
          <ul class="mt-3 space-y-2 font-semibold text-brown/80">
            <li>\u2022 Hold the packet flat and steady</li>
            <li>\u2022 Use good light, avoid shine</li>
            <li>\u2022 Move closer if it does not read</li>
          </ul>
        </div>
        <button type="button" id="cancel-scan-btn" class="h-14 rounded-2xl border-2 border-brown bg-white text-lg font-extrabold">Go back</button>
      </div>
    </div>
  `;

  mainEl.querySelector('#cancel-scan-btn')?.addEventListener('click', () => setState({ name: 'home', error: null }));

  const videoEl = mainEl.querySelector('#camera-video');
  const statusEl = mainEl.querySelector('#scan-status-text');
  const bars = [...mainEl.querySelectorAll('#scan-stability-bars span')];

  let active = true;
  let stream = null;
  let rafId = null;
  let lastCode = '';
  let streak = 0;

  const updateStreak = (code) => {
    if (!code) return;
    const digits = String(code).replace(/\D/g, '');
    if (digits.length < 6) return;
    if (digits === lastCode) {
      streak++;
    } else {
      lastCode = digits;
      streak = 1;
    }
    bars.forEach((b, i) => {
      b.className = `h-2 w-8 rounded-full transition-colors ${i < streak ? 'bg-yellow' : 'bg-white/35'}`;
    });
    if (statusEl) statusEl.textContent = streak > 0 ? 'Hold steady\u2026' : 'Hold the barcode inside the box';
    if (streak >= 3) {
      active = false;
      lookupBarcode(digits);
    }
  };

  let zxingReader = null;
  stopCameraFn = () => {
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    if (zxingReader) {
      try {
        zxingReader.reset();
      } catch {
        // Ignore
      }
      zxingReader = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  };

  (async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState({
        name: 'home',
        error: 'Camera access is not available in this browser. Try uploading a photo or typing the barcode number.',
      });
      return;
    }

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (!active) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      videoEl.srcObject = stream;
      await videoEl.play().catch(() => {});

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'],
        });
        let lastScanTs = 0;
        const scanLoop = async (ts) => {
          if (!active) return;
          if (ts - lastScanTs > 180 && videoEl.readyState >= 2) {
            lastScanTs = ts;
            try {
              const hits = await detector.detect(videoEl);
              if (hits?.length && hits[0].rawValue) updateStreak(hits[0].rawValue);
            } catch {
              // Ignore transient frame errors
            }
          }
          if (active) rafId = requestAnimationFrame(scanLoop);
        };
        rafId = requestAnimationFrame(scanLoop);
      } else if (window.ZXing?.BrowserMultiFormatReader) {
        zxingReader = new window.ZXing.BrowserMultiFormatReader();
        zxingReader.decodeFromVideoElementContinuously(videoEl, (result) => {
          if (active && result?.getText) updateStreak(result.getText());
        });
      }
    } catch {
      if (active) {
        setState({
          name: 'home',
          error: 'Could not open your camera. Allow camera permission, upload a photo of the barcode, or type the number.',
        });
      }
    }
  })();
}

function renderLoading() {
  mainEl.innerHTML = `
    <div class="flex flex-col items-center justify-center gap-4 py-24">
      ${phoneScanSvg(96)}
      <p class="font-display text-3xl">Checking the ingredients\u2026</p>
    </div>
  `;
}

function renderNotFound(code) {
  let fixedCode = code;
  mainEl.innerHTML = `
    <div class="mx-auto flex max-w-xl flex-col gap-6">
      <div>
        <h1 class="font-display text-4xl md:text-6xl">We don't have this <span class="text-orange">one yet</span></h1>
        <p class="mt-2 text-[var(--muted)]">First, check the number matches the one printed under the barcode.</p>
      </div>

      <form id="fix-code-form" class="rounded-3xl bg-yellow p-5 shadow-[0_4px_0_0_var(--brown)]">
        <label for="fix-code" class="font-display text-2xl">Is this the number on the packet?</label>
        <div class="mt-3 flex gap-2">
          <input id="fix-code" inputmode="numeric" autocomplete="off" value="${escapeHtml(
            code
          )}" class="h-14 min-w-0 flex-1 rounded-2xl border-2 border-brown bg-white px-3 text-lg tabular-nums outline-none focus:border-[var(--brand)]">
          <button id="fix-code-btn" type="submit" disabled class="h-14 shrink-0 rounded-2xl bg-orange px-4 font-extrabold uppercase text-white shadow-[0_4px_0_0_var(--brown)] disabled:opacity-40">Search</button>
        </div>
        <button type="button" id="rescan-btn" class="mt-3 text-sm font-extrabold uppercase underline underline-offset-4">Scan again</button>
      </form>

      <form id="manual-form" class="flex flex-col gap-4">
        <div>
          <p class="font-display text-2xl">Or type the ingredients</p>
          <p class="mt-1 text-[var(--muted)]">Copy them from the packet and we will still check them.</p>
        </div>
        <input id="manual-name" placeholder="Product name (optional)" class="h-14 rounded-2xl border-2 border-brown bg-white px-4 text-lg outline-none focus:border-[var(--brand)]">
        <textarea id="manual-ingredients" rows="6" placeholder="e.g. Refined wheat flour (maida), sugar, palm oil, salt, INS 621\u2026" class="rounded-2xl border-2 border-brown bg-white p-4 text-lg outline-none focus:border-[var(--brand)]"></textarea>
        <button id="manual-submit" type="submit" disabled class="h-14 rounded-2xl bg-orange text-lg font-extrabold uppercase text-white shadow-[0_4px_0_0_var(--brown)] disabled:opacity-40">Check ingredients</button>
        <button type="button" id="back-home-btn" class="h-12 font-semibold text-[var(--muted)]">Go back</button>
      </form>
    </div>
  `;

  const fixInput = mainEl.querySelector('#fix-code');
  const fixBtn = mainEl.querySelector('#fix-code-btn');
  fixInput?.addEventListener('input', () => {
    fixedCode = fixInput.value.replace(/\D/g, '').slice(0, 14);
    if (fixInput.value !== fixedCode) fixInput.value = fixedCode;
    fixBtn.disabled = fixedCode.length < 6 || fixedCode === code;
  });
  mainEl.querySelector('#fix-code-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (fixedCode.length >= 6) lookupBarcode(fixedCode);
  });
  mainEl.querySelector('#rescan-btn')?.addEventListener('click', () => setState({ name: 'scan' }));
  mainEl.querySelector('#back-home-btn')?.addEventListener('click', () => setState({ name: 'home', error: null }));

  const ingInput = mainEl.querySelector('#manual-ingredients');
  const nameInput = mainEl.querySelector('#manual-name');
  const manualBtn = mainEl.querySelector('#manual-submit');
  ingInput?.addEventListener('input', () => {
    manualBtn.disabled = !ingInput.value.trim();
  });
  mainEl.querySelector('#manual-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const ing = ingInput.value.trim();
    if (!ing) return;
    const prodName = nameInput.value.trim() || 'Your product';
    const report = scoreProduct({
      code,
      name: prodName,
      brand: '',
      image: null,
      quantity: '',
      ingredientsText: ing,
      additives: [],
      allergens: [],
      nutrients: {},
      isDrink: false,
      category: detectCategory([], prodName),
      source: 'manual',
    });
    setState({ name: 'result', report });
  });
}

function render() {
  if (state.name === 'home') renderHome();
  else if (state.name === 'scan') renderCameraScan();
  else if (state.name === 'loading') renderLoading();
  else if (state.name === 'notFound') renderNotFound(state.code);
  else if (state.name === 'result') {
    activeCleanup = renderReportView(mainEl, state.report, {
      onAgain: () => setState({ name: 'scan' }),
      againLabel: 'Scan another product',
    });
  }
}

renderHeaderAction();
render();

// Support optional ?code=... deep link
const initialCode = new URLSearchParams(window.location.search).get('code');
if (initialCode && initialCode.replace(/\D/g, '').length >= 6) {
  typedCode = initialCode.replace(/\D/g, '').slice(0, 14);
  lookupBarcode(typedCode);
}
