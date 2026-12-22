import { VERDICT_META } from '/lib/scoring.mjs';
import { proxyImageUrl } from '/js/ui-components.mjs';

async function loadImageAsDataUrl(url) {
  const proxied = proxyImageUrl(url);
  if (!proxied) return null;
  try {
    const res = await fetch(proxied);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadPdfReport(report) {
  const jsPDF = window.jspdf?.jsPDF;
  if (!jsPDF) {
    throw new Error('PDF generator library failed to load.');
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentW = pageW - margin * 2;
  const meta = VERDICT_META[report.verdict] || VERDICT_META.avoid;

  const hexToRgb = (hex) => {
    const n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  let y = 0;
  const ensureSpace = (needed = 40) => {
    if (y + needed > pageH - 52) {
      doc.addPage();
      y = 46;
    }
  };

  // Top Orange Brand Header
  doc.setFillColor(255, 91, 31);
  doc.rect(0, 0, pageW, 64, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('TRUELABEL', margin, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const dateStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  doc.text(`Food Label Report · ${dateStr}`, pageW - margin, 39, { align: 'right' });

  y = 92;

  // Product Header + Optional Thumbnail
  const imgData = report.product.image ? await loadImageAsDataUrl(report.product.image) : null;
  let textX = margin;
  if (imgData) {
    try {
      const fmt = imgData.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.setDrawColor(236, 220, 200);
      doc.roundedRect(margin, y - 6, 68, 68, 8, 8, 'S');
      doc.addImage(imgData, fmt, margin + 4, y - 2, 60, 60, undefined, 'FAST');
      textX = margin + 84;
    } catch {
      textX = margin;
    }
  }

  doc.setTextColor(58, 29, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  const titleLines = doc.splitTextToSize(String(report.product.name || 'Food product'), pageW - margin - textX);
  doc.text(titleLines, textX, y + 14);
  let headerBottom = y + 14 + titleLines.length * 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(107, 90, 82);
  const metaLine = [report.product.brand, report.product.quantity, report.product.code].filter(Boolean).join(' · ');
  doc.text(metaLine, textX, headerBottom - 2);
  y = Math.max(headerBottom + 20, imgData ? y + 80 : headerBottom + 20);

  // Verdict Banner
  const [vr, vg, vb] = hexToRgb(meta.hex);
  doc.setFillColor(vr, vg, vb);
  doc.roundedRect(margin, y, contentW, 74, 12, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(meta.label, margin + 20, y + 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const subLines = doc.splitTextToSize(meta.sub, contentW - 140);
  doc.text(subLines, margin + 20, y + 52);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(32);
  doc.text(`${report.score}`, pageW - margin - 58, y + 44, { align: 'right' });
  doc.setFontSize(12);
  doc.text('/100', pageW - margin - 20, y + 44, { align: 'right' });
  y += 98;

  // Allergens
  if (report.allergens?.length) {
    ensureSpace(58);
    doc.setFillColor(255, 247, 237);
    doc.setDrawColor(254, 215, 170);
    doc.roundedRect(margin, y, contentW, 46, 8, 8, 'FD');
    doc.setTextColor(124, 45, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Allergy alert — contains: ${report.allergens.join(', ')}`, margin + 14, y + 27);
    y += 66;
  }

  // Things to watch
  const bad = report.findings.filter((f) => f.level !== 'good');
  const good = report.findings.filter((f) => f.level === 'good');

  ensureSpace(44);
  doc.setTextColor(58, 29, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Things to watch', margin, y);
  y += 18;

  if (bad.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(22, 101, 52);
    doc.text('No harmful ingredient found.', margin, y + 4);
    y += 28;
  } else {
    for (const f of bad) {
      const whyLines = doc.splitTextToSize(f.why, contentW - 95);
      const boxH = 28 + whyLines.length * 14;
      ensureSpace(boxH + 8);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(236, 220, 200);
      doc.roundedRect(margin, y, contentW, boxH, 7, 7, 'FD');

      const dotColor = f.level === 'high' ? [220, 38, 38] : f.level === 'medium' ? [245, 158, 11] : [163, 163, 163];
      doc.setFillColor(...dotColor);
      doc.circle(margin + 14, y + 17, 4, 'F');

      doc.setTextColor(58, 29, 22);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.text(f.title, margin + 26, y + 20);

      const badgeLabel = f.level === 'high' ? 'Harmful' : f.level === 'medium' ? 'Careful' : 'Minor';
      doc.setFontSize(9.5);
      doc.setTextColor(...dotColor);
      doc.text(badgeLabel, pageW - margin - 14, y + 20, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(107, 90, 82);
      doc.text(whyLines, margin + 26, y + 36);
      y += boxH + 8;
    }
    y += 12;
  }

  // Good things
  if (good.length > 0) {
    ensureSpace(44);
    doc.setTextColor(58, 29, 22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('Good things', margin, y);
    y += 18;
    for (const f of good) {
      const whyLines = doc.splitTextToSize(f.why, contentW - 40);
      const boxH = 26 + whyLines.length * 14;
      ensureSpace(boxH + 8);
      doc.setFillColor(240, 253, 244);
      doc.roundedRect(margin, y, contentW, boxH, 7, 7, 'F');
      doc.setTextColor(22, 101, 52);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(f.title, margin + 14, y + 19);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(107, 90, 82);
      doc.text(whyLines, margin + 14, y + 34);
      y += boxH + 8;
    }
    y += 12;
  }

  // Nutrition table
  if (report.nutrients?.length) {
    ensureSpace(60);
    doc.setTextColor(58, 29, 22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(`Nutrition (per 100 ${report.product.isDrink ? 'ml' : 'g'})`, margin, y);
    y += 18;

    for (const n of report.nutrients) {
      ensureSpace(26);
      doc.setDrawColor(236, 220, 200);
      doc.line(margin, y + 22, pageW - margin, y + 22);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(58, 29, 22);
      doc.text(n.label, margin + 4, y + 15);
      doc.setFont('helvetica', 'bold');
      doc.text(`${n.value} ${n.unit}`, pageW - margin - 82, y + 15, { align: 'right' });

      const tag =
        n.key === 'fiber' || n.key === 'proteins'
          ? n.level === 'good'
            ? 'Good'
            : ''
          : n.level === 'high'
          ? 'High'
          : n.level === 'medium'
          ? 'Medium'
          : n.level === 'good'
          ? 'Low'
          : '';
      if (tag) {
        const tagColor = tag === 'High' ? [220, 38, 38] : tag === 'Medium' ? [217, 119, 6] : [22, 163, 74];
        doc.setTextColor(...tagColor);
        doc.setFontSize(10);
        doc.text(tag, pageW - margin - 6, y + 15, { align: 'right' });
      }
      y += 24;
    }
    y += 16;
  }

  // Full ingredient list
  ensureSpace(60);
  doc.setTextColor(58, 29, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Full ingredient list', margin, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(107, 90, 82);
  const ingText = report.product.ingredientsText || 'Ingredient list not available for this product.';
  const ingLines = doc.splitTextToSize(ingText, contentW);
  for (const line of ingLines) {
    ensureSpace(16);
    doc.text(line, margin, y);
    y += 14;
  }

  // Footer disclaimer on every page
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(107, 90, 82);
    doc.text(
      `General information only, not medical advice. Data: Open Food Facts. · Page ${i} of ${pageCount}`,
      pageW / 2,
      pageH - 22,
      { align: 'center' }
    );
  }

  const slug = String(report.product.name || report.product.code || 'report')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  doc.save(`truelabel-${slug || 'report'}.pdf`);
}
