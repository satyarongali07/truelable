import { VERDICT_META, getCategoryById, isFullLabel } from '/lib/scoring.mjs';
import {
  escapeHtml,
  formatWhatsAppText,
  icons,
  moodFaceSvg,
  noodlesSvg,
  safeImageUrl,
} from '/js/ui-components.mjs';
import { downloadPdfReport } from '/js/pdf-report.mjs';
import { generateShareCardFile } from '/js/share-card.mjs';

const LEVEL_STYLES = {
  high: { dot: 'bg-red-600', chip: 'bg-red-100 text-red-800', label: 'Harmful' },
  medium: { dot: 'bg-amber-500', chip: 'bg-amber-100 text-amber-900', label: 'Careful' },
  low: { dot: 'bg-neutral-400', chip: 'bg-neutral-100 text-neutral-700', label: 'Minor' },
  good: { dot: 'bg-green-600', chip: 'bg-green-100 text-green-800', label: 'Good' },
};

const VERDICT_BG = {
  good: 'bg-green-600',
  okay: 'bg-amber-500',
  avoid: 'bg-red-600',
};

function missingNutritionNoticeHtml() {
  return `<p class="mb-3 flex gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">${icons.alertTriangle(
    18,
    2.6,
    'mt-0.5 shrink-0'
  )}<span>Nutrition facts are missing for this product, so sugar, salt and fat aren't counted. Its real score is likely lower.</span></p>`;
}

export function renderReportView(mountEl, report, options = {}) {
  const { onAgain, againLabel = 'Scan another product', againHref = null } = options;
  const { product, verdict, score } = report;
  const meta = VERDICT_META[verdict] || VERDICT_META.avoid;
  const isOff = product.source === 'openfoodfacts';
  const badFindings = report.findings.filter((f) => f.level !== 'good');
  const goodFindings = report.findings.filter((f) => f.level === 'good');
  const hasFull = isFullLabel(product);
  const coreNutrientCount = report.nutrients.filter((n) =>
    ['sugars', 'salt', 'fat', 'saturatedFat'].includes(n.key)
  ).length;
  const missingNutrition = isOff && coreNutrientCount < 3;
  const category = getCategoryById(product.category);
  const imgUrl = safeImageUrl(product.image);
  const subtitle = [product.brand, product.quantity].filter(Boolean).join(' \u00b7 ');
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  let activeTtsRun = 0;
  let ttsState = 'idle';
  let ttsIndex = 0;
  let cachedShareFile = null;
  let disposed = false;

  const stopSpeech = () => {
    activeTtsRun++;
    if (ttsSupported) window.speechSynthesis.cancel();
    ttsState = 'idle';
    ttsIndex = 0;
    updateTtsButtons();
  };

  const getSpeechLines = () => {
    const keyFindings = report.findings.filter((f) => f.level === 'high' || f.level === 'medium');
    return [
      product.name,
      meta.label,
      `Health score ${score} out of 100`,
      ...keyFindings.map((f) => `${f.title.replace(/\u00b7.*$/, '')}. ${f.why}`),
    ];
  };

  const playSpeech = () => {
    if (!ttsSupported) return;
    const startIdx = ttsState === 'paused' ? ttsIndex : 0;
    const lines = getSpeechLines();
    const runId = ++activeTtsRun;
    window.speechSynthesis.cancel();
    ttsState = 'playing';
    updateTtsButtons();

    const speakNext = (idx) => {
      if (disposed || activeTtsRun !== runId) return;
      if (idx >= lines.length) {
        ttsIndex = 0;
        ttsState = 'idle';
        updateTtsButtons();
        return;
      }
      ttsIndex = idx;
      const utt = new SpeechSynthesisUtterance(lines[idx]);
      utt.lang = 'en-IN';
      utt.rate = 0.9;
      utt.onend = () => speakNext(idx + 1);
      utt.onerror = () => {
        if (activeTtsRun === runId) {
          ttsState = 'idle';
          updateTtsButtons();
        }
      };
      window.speechSynthesis.speak(utt);
    };
    speakNext(startIdx);
  };

  const pauseSpeech = () => {
    if (!ttsSupported) return;
    activeTtsRun++;
    window.speechSynthesis.cancel();
    ttsState = 'paused';
    updateTtsButtons();
  };

  const actionButtonsHtml = (suffix) => `
    <div class="flex flex-col gap-2">
      <button type="button" data-action="pdf" data-id="${suffix}" class="h-14 rounded-2xl bg-orange text-lg font-extrabold uppercase text-white shadow-[0_4px_0_0_var(--brown)] disabled:opacity-60">Download free PDF report</button>
      ${
        againHref
          ? `<a href="${escapeHtml(againHref)}" class="flex h-12 items-center justify-center rounded-2xl border-2 border-brown bg-white font-extrabold uppercase text-brown">${escapeHtml(againLabel)}</a>`
          : `<button type="button" data-action="again" class="h-12 rounded-2xl border-2 border-brown bg-white font-extrabold uppercase text-brown">${escapeHtml(againLabel)}</button>`
      }
    </div>
  `;

  const watchHtml =
    badFindings.length === 0
      ? `<p class="flex items-center gap-2 rounded-3xl bg-green-50 p-4 text-green-900">${icons.checkCircle(
          22,
          2.6
        )}<span>No harmful ingredient found.</span></p>`
      : `<ul class="flex flex-col gap-2">${badFindings
          .map((f) => {
            const st = LEVEL_STYLES[f.level] || LEVEL_STYLES.low;
            return `<li class="flex gap-3 rounded-2xl border-2 border-[var(--line)] bg-white p-4">
              <span class="mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${st.dot}"></span>
              <div class="min-w-0 flex-1">
                <div class="flex items-start justify-between gap-2">
                  <p class="font-bold leading-snug">${escapeHtml(f.title)}</p>
                  <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${st.chip}">${st.label}</span>
                </div>
                <p class="mt-0.5 text-[0.95rem] text-[var(--muted)]">${escapeHtml(f.why)}</p>
              </div>
            </li>`;
          })
          .join('')}</ul>`;

  const goodHtml =
    goodFindings.length > 0
      ? `<section>
          <h3 class="font-display mb-3 text-3xl">Good <span class="text-[#16a34a]">things</span></h3>
          <ul class="flex flex-col gap-2">
            ${goodFindings
              .map(
                (f) => `<li class="flex gap-3 rounded-2xl bg-green-50 p-4">
                  <span class="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-green-600"></span>
                  <div>
                    <p class="font-bold">${escapeHtml(f.title)}</p>
                    <p class="text-[0.95rem] text-[var(--muted)]">${escapeHtml(f.why)}</p>
                  </div>
                </li>`
              )
              .join('')}
          </ul>
        </section>`
      : '';

  const nutritionHtml =
    report.nutrients.length > 0
      ? `<section>
          <h3 class="font-display mb-3 text-3xl">Nutrition <span class="font-sans text-base font-medium normal-case text-[var(--muted)]">per 100 ${product.isDrink ? 'ml' : 'g'}</span></h3>
          <div class="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-white">
            ${report.nutrients
              .map((n) => {
                let badge = null;
                if (n.key === 'fiber' || n.key === 'proteins') {
                  badge = n.level === 'good' ? { text: 'Good', cls: LEVEL_STYLES.good.chip } : null;
                } else {
                  badge =
                    n.level === 'high'
                      ? { text: 'High', cls: LEVEL_STYLES.high.chip }
                      : n.level === 'medium'
                      ? { text: 'Medium', cls: LEVEL_STYLES.medium.chip }
                      : n.level === 'good'
                      ? { text: 'Low', cls: LEVEL_STYLES.good.chip }
                      : null;
                }
                return `<div class="flex items-center justify-between gap-3 px-4 py-3">
                  <span>${escapeHtml(n.label)}</span>
                  <span class="flex items-center gap-2">
                    <b>${escapeHtml(String(n.value))} ${escapeHtml(n.unit)}</b>
                    ${
                      badge
                        ? `<span class="w-16 rounded-full py-0.5 text-center text-xs font-semibold ${badge.cls}">${badge.text}</span>`
                        : ''
                    }
                  </span>
                </div>`;
              })
              .join('')}
          </div>
        </section>`
      : '';

  const allergensHtml =
    report.allergens.length > 0
      ? `<div class="rounded-3xl border border-orange-200 bg-orange-50 p-4">
          <p class="mb-2 flex items-center gap-2 font-bold text-orange-900">${icons.alertTriangle(
            20,
            2.6
          )}<span>Allergy alert — contains</span></p>
          <div class="flex flex-wrap gap-2">
            ${report.allergens
              .map((a) => `<span class="rounded-full bg-white px-3 py-1 font-medium text-orange-900">${escapeHtml(a)}</span>`)
              .join('')}
          </div>
        </div>`
      : '';

  const boardBoxHtml = isOff
    ? `<div class="rounded-3xl border-2 border-brown bg-white p-4" data-board-box>
        <div class="flex items-start gap-3">
          ${icons.megaphone(26, 2.4, 'mt-0.5 shrink-0 text-orange')}
          <div class="min-w-0 flex-1" data-board-body>
            <p class="font-bold">Let others see this</p>
            <p class="text-sm text-[var(--muted)]">Add it to the public board so more people know what's inside. Anonymous — we only send the barcode.</p>
            <p class="mt-1 hidden text-sm text-red-700" data-board-err></p>
            <button type="button" data-action="share-board" class="mt-3 h-11 rounded-xl bg-brown px-4 font-extrabold uppercase text-yellow disabled:opacity-60">Share to public board</button>
          </div>
        </div>
      </div>`
    : `<p class="rounded-2xl border-2 border-dashed border-[var(--line)] p-4 text-sm text-[var(--muted)]">Only products found by barcode can go on the <a href="/dashboard" class="font-bold text-brown underline underline-offset-2">public board</a>.</p>`;

  const swapsInitialHtml = category
    ? `<section aria-busy="true" data-swaps-section>
        <h3 class="font-display mb-3 text-3xl">Better <span class="text-orange">swaps</span></h3>
        <div class="h-24 animate-pulse rounded-2xl bg-[var(--line)]"></div>
      </section>`
    : missingNutrition
    ? `<section data-swaps-section>${missingNutritionNoticeHtml()}</section>`
    : '';

  mountEl.innerHTML = `
    <div class="grid items-start gap-6 md:grid-cols-[1fr_1.25fr] md:gap-8">
      <div class="flex min-w-0 flex-col gap-5 md:sticky md:top-24">
        <div class="flex items-center gap-4">
          ${
            imgUrl
              ? `<img src="${escapeHtml(imgUrl)}" alt="" class="h-20 w-20 shrink-0 rounded-2xl border border-[var(--line)] bg-white object-contain p-1">`
              : `<div class="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-white">${noodlesSvg(
                  56
                )}</div>`
          }
          <div class="min-w-0">
            <h2 class="font-display text-3xl">${escapeHtml(product.name)}</h2>
            ${subtitle ? `<p class="text-[var(--muted)]">${escapeHtml(subtitle)}</p>` : ''}
            <p class="text-sm text-[var(--muted)]">${escapeHtml(product.code)}</p>
          </div>
        </div>

        <div class="${meta.bg} rounded-3xl p-5 text-white shadow-[0_6px_0_0_var(--brown)]">
          <div class="flex items-start justify-between gap-4">
            <div class="hidden shrink-0 rounded-full bg-white/20 sm:block">
              ${moodFaceSvg(verdict === 'good' ? 'good' : verdict === 'okay' ? 'okay' : 'bad', 64)}
            </div>
            <div class="flex-1">
              <p class="font-display text-4xl">${escapeHtml(meta.label)}</p>
              <p class="mt-1 text-white/90">${escapeHtml(meta.sub)}</p>
            </div>
            <p class="font-display shrink-0 text-6xl">${score}<span class="text-base font-semibold text-white/80">/100</span></p>
          </div>
          <div class="mt-4 h-2 overflow-hidden rounded-full bg-white/25">
            <div class="h-full rounded-full bg-white" style="width:${score}%"></div>
          </div>
          ${ttsSupported ? `<div class="mt-4 flex gap-2" data-tts-controls></div>` : ''}
        </div>

        ${allergensHtml}

        <div class="flex flex-col gap-2">
          <p class="font-display text-2xl">Tell your family</p>
          <div class="grid gap-2 ${isOff ? 'grid-cols-2' : 'grid-cols-1'}">
            <button type="button" data-action="whatsapp" class="flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#25D366] font-extrabold uppercase text-[#073b1f] shadow-[0_4px_0_0_var(--brown)]">${icons.whatsapp()} WhatsApp</button>
            ${
              isOff
                ? `<button type="button" data-action="share-image" class="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-brown bg-white font-extrabold uppercase text-brown disabled:opacity-60">${icons.imageDown(
                    20,
                    2.6
                  )} <span data-share-img-label>Share image</span></button>`
                : ''
            }
          </div>
        </div>

        ${boardBoxHtml}

        <div class="hidden md:block">
          ${actionButtonsHtml('desktop')}
        </div>
      </div>

      <div class="flex min-w-0 flex-col gap-6">
        <section>
          <h3 class="font-display mb-3 text-3xl">Things to <span class="text-orange">watch</span></h3>
          ${watchHtml}
        </section>

        ${swapsInitialHtml}

        ${goodHtml}

        ${nutritionHtml}

        <details class="rounded-2xl border-2 border-[var(--line)] bg-white p-4">
          <summary class="cursor-pointer font-bold">Full ingredient list</summary>
          <p class="mt-2 leading-relaxed text-[var(--muted)]">${escapeHtml(
            product.ingredientsText || 'Ingredient list not available for this product.'
          )}</p>
        </details>

        <p class="text-center text-sm text-[var(--muted)] md:text-left">General information only, not medical advice. Data: Open Food Facts.</p>

        <div class="sticky bottom-0 -mx-4 border-t border-[var(--line)] bg-[var(--paper)]/95 px-4 pb-4 pt-3 backdrop-blur md:hidden">
          ${actionButtonsHtml('mobile')}
        </div>
      </div>
    </div>
  `;

  function updateTtsButtons() {
    const holder = mountEl.querySelector('[data-tts-controls]');
    if (!holder) return;
    if (ttsState === 'playing') {
      holder.innerHTML = `
        <button type="button" data-tts="pause" class="flex h-11 items-center gap-2 rounded-xl bg-white px-4 font-bold text-brown">${icons.pause(
          20,
          2.6
        )} Pause</button>
        <button type="button" data-tts="stop" aria-label="Stop reading" class="flex h-11 items-center gap-2 rounded-xl bg-white/20 px-4 font-semibold">${icons.square(
          16,
          3
        )} Stop</button>
      `;
    } else {
      holder.innerHTML = `
        <button type="button" data-tts="play" class="flex h-11 items-center gap-2 rounded-xl bg-white/20 px-4 font-semibold">${
          ttsState === 'paused' ? `${icons.play(20, 2.6)} Resume` : `${icons.volume2(20, 2.6)} Read it out loud`
        }</button>
        ${
          ttsState === 'paused'
            ? `<button type="button" data-tts="stop" aria-label="Stop reading" class="flex h-11 items-center gap-2 rounded-xl bg-white/20 px-4 font-semibold">${icons.square(
                16,
                3
              )} Stop</button>`
            : ''
        }
      `;
    }
    holder.querySelector('[data-tts="play"]')?.addEventListener('click', playSpeech);
    holder.querySelector('[data-tts="pause"]')?.addEventListener('click', pauseSpeech);
    holder.querySelector('[data-tts="stop"]')?.addEventListener('click', stopSpeech);
  }

  updateTtsButtons();

  // Again buttons
  mountEl.querySelectorAll('[data-action="again"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopSpeech();
      if (onAgain) onAgain();
    });
  });

  // PDF buttons
  mountEl.querySelectorAll('[data-action="pdf"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pdfBtns = mountEl.querySelectorAll('[data-action="pdf"]');
      pdfBtns.forEach((b) => {
        b.disabled = true;
        b.textContent = 'Preparing PDF\u2026';
      });
      try {
        await downloadPdfReport(report);
      } catch (err) {
        alert(err?.message || 'Could not generate PDF right now.');
      } finally {
        pdfBtns.forEach((b) => {
          b.disabled = false;
          b.textContent = 'Download free PDF report';
        });
      }
    });
  });

  // WhatsApp share
  mountEl.querySelector('[data-action="whatsapp"]')?.addEventListener('click', () => {
    const shareUrl = isOff ? `${window.location.origin}/p/${product.code}` : window.location.origin;
    const text = formatWhatsAppText(report, shareUrl, VERDICT_META);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });

  // Share image PNG
  mountEl.querySelector('[data-action="share-image"]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    const label = btn.querySelector('[data-share-img-label]');
    btn.disabled = true;
    if (label) label.textContent = 'Making\u2026';
    try {
      const file = cachedShareFile || (await generateShareCardFile(report));
      cachedShareFile = file;
      if (navigator.canShare?.({ files: [file] })) {
        try {
          const shareUrl = isOff ? `${window.location.origin}/p/${product.code}` : window.location.origin;
          await navigator.share({ files: [file], text: formatWhatsAppText(report, shareUrl, VERDICT_META) });
          return;
        } catch {
          // User canceled share sheet; fall through only on non-abort? Keep simple.
          return;
        }
      }
      const a = document.createElement('a');
      const objUrl = URL.createObjectURL(file);
      a.href = objUrl;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    } catch {
      alert('Could not create share card image right now.');
    } finally {
      btn.disabled = false;
      if (label) label.textContent = 'Share image';
    }
  });

  // Share to public board
  mountEl.querySelector('[data-action="share-board"]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    const errEl = mountEl.querySelector('[data-board-err]');
    const bodyEl = mountEl.querySelector('[data-board-body]');
    btn.disabled = true;
    btn.textContent = 'Sharing\u2026';
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    try {
      const res = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: product.code }),
      });
      if (res.status === 429) {
        if (errEl) {
          errEl.textContent = 'Lots of shares from your network this hour. Please try again later.';
          errEl.classList.remove('hidden');
        }
        btn.disabled = false;
        btn.textContent = 'Share to public board';
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (bodyEl) {
        const already = data.status === 'already';
        const shareMsg =
          data.shares === 1 ? "You're the first to share it." : `Shared by ${data.shares} people so far.`;
        bodyEl.innerHTML = `
          <p class="font-bold">${already ? 'You already shared this today' : 'Shared to the public board'}</p>
          <p class="text-sm text-[var(--muted)]">${escapeHtml(shareMsg)}</p>
          <a href="/dashboard" class="mt-2 inline-flex items-center gap-1 font-extrabold uppercase text-orange">See the board ${icons.arrowRight(
            18,
            2.8
          )}</a>
        `;
      }
    } catch {
      if (errEl) {
        errEl.textContent = "Couldn't share right now. Please try again.";
        errEl.classList.remove('hidden');
      }
      btn.disabled = false;
      btn.textContent = 'Share to public board';
    }
  });

  // Fetch Better Swaps asynchronously
  if (category) {
    const swapsSection = mountEl.querySelector('[data-swaps-section]');
    const params = new URLSearchParams({
      category: category.id,
      score: String(score),
      code: product.code,
      name: product.name,
      full: hasFull ? '1' : '0',
    });
    fetch(`/api/swaps?${params}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (disposed || !swapsSection) return;
        if (!data) {
          swapsSection.innerHTML = missingNutrition ? missingNutritionNoticeHtml() : '';
          return;
        }
        swapsSection.removeAttribute('aria-busy');
        const labelLower = data.category.label.toLowerCase();
        const summary =
          data.betterCount === null
            ? `Compared with ${data.total} ${labelLower} sold in India. Average score: ${data.average}/100.`
            : data.betterCount === 0
            ? `The best of ${data.total} ${labelLower} we checked. Average score: ${data.average}/100.`
            : `${data.betterCount} of ${data.total} ${labelLower} we checked score better. Average: ${data.average}/100.`;

        const listHtml =
          !data.swaps || data.swaps.length === 0
            ? `<p class="flex items-center gap-2 rounded-2xl bg-green-50 p-4 text-green-900">${icons.checkCircle(
                22,
                2.6
              )}<span>${
                score >= 40
                  ? 'No clearly healthier option found in this category.'
                  : `We couldn't find a healthier pick among ${escapeHtml(labelLower)} yet.`
              }</span></p>`
            : `<ul class="flex flex-col gap-2">${data.swaps
                .map((s) => {
                  const sImg = safeImageUrl(s.image);
                  const subText = [
                    s.brand,
                    s.tags?.length ? `Watch: ${s.tags.join(', ')}` : 'Nothing harmful found',
                  ]
                    .filter(Boolean)
                    .join(' \u00b7 ');
                  return `<li class="relative flex items-center gap-3 rounded-2xl border-2 border-green-200 bg-white p-3 transition hover:border-green-600">
                    ${
                      sImg
                        ? `<img src="${escapeHtml(
                            sImg
                          )}" alt="" loading="lazy" class="h-14 w-14 shrink-0 rounded-xl border border-[var(--line)] object-contain p-0.5">`
                        : `<span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-cream">${noodlesSvg(
                            40,
                            true
                          )}</span>`
                    }
                    <div class="min-w-0 flex-1">
                      <a href="/p/${encodeURIComponent(
                        s.code
                      )}" class="line-clamp-2 font-bold leading-snug after:absolute after:inset-0 after:rounded-2xl">${escapeHtml(
                    s.name
                  )}</a>
                      <p class="truncate text-sm text-[var(--muted)]">${escapeHtml(subText)}</p>
                    </div>
                    <span class="${VERDICT_BG[s.verdict] || 'bg-green-600'} shrink-0 rounded-xl px-3 py-1.5 font-display text-2xl leading-none text-white">${
                    s.score
                  }</span>
                  </li>`;
                })
                .join('')}</ul>`;

        swapsSection.innerHTML = `
          <h3 class="font-display text-3xl">Better <span class="text-orange">swaps</span></h3>
          <p class="mt-1 mb-3 text-[var(--muted)]">${escapeHtml(summary)}</p>
          ${missingNutrition ? missingNutritionNoticeHtml() : ''}
          ${listHtml}
          <a href="/rankings/${encodeURIComponent(
            data.category.id
          )}" class="mt-3 inline-flex items-center gap-1 font-extrabold uppercase text-orange">All ${escapeHtml(
          labelLower
        )} ranked ${icons.arrowRight(18, 2.8)}</a>
        `;
      })
      .catch(() => {
        if (!disposed && swapsSection) {
          swapsSection.innerHTML = missingNutrition ? missingNutritionNoticeHtml() : '';
        }
      });
  }

  return () => {
    disposed = true;
    stopSpeech();
  };
}
