import { jsPDF } from 'jspdf';
import {
  STICKER_SIZES,
  resolveInstitutionTitle,
  resolveSubtitleLines,
  type InstitutionSettings,
  type StickerPhysicalSizeKey,
  type VehicleRecord,
} from '../types/gatepass';
import { evaluatePassStatus, formatDisplayDate, todayIso } from './dateUtils';
import { generateQrDataUrl, loadHtmlImage } from './imageUtils';
import { formatStickerQrText } from './qrStickerParser';

export function calculateStickerPageCount(recordCount: number, sizeKey: StickerPhysicalSizeKey): number {
  if (recordCount <= 0) return 0;
  const perPage = STICKER_SIZES[sizeKey].passesPerPage;
  return Math.ceil(recordCount / perPage);
}

/**
 * Renders the default institutional shield crest onto an offscreen canvas and returns a PNG data URL
 * so PDF sticker exports match the crisp shield crest vector artwork.
 */
function renderDefaultCrestPngDataUrl(pxSize = 240): string {
  const canvas = document.createElement('canvas');
  canvas.width = pxSize;
  canvas.height = pxSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const w = pxSize;
  const h = pxSize;
  const cx = w / 2;
  const shieldTop = h * 0.03;
  const shieldBottom = h * 0.87;
  const shieldH = shieldBottom - shieldTop;
  const outerLeft = w * 0.08;
  const outerRight = w - w * 0.08;
  const outerW = outerRight - outerLeft;
  const inset = Math.min(w, h) * 0.05;

  const traceShield = (left: number, top: number, width: number, height: number) => {
    const right = left + width;
    const midX = left + width / 2;
    const curveStartY = top + height * 0.56;
    const bottom = top + height;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, curveStartY);
    ctx.bezierCurveTo(
      right,
      top + height * 0.82,
      midX + width * 0.18,
      bottom - height * 0.05,
      midX,
      bottom,
    );
    ctx.bezierCurveTo(
      midX - width * 0.18,
      bottom - height * 0.05,
      left,
      top + height * 0.82,
      left,
      curveStartY,
    );
    ctx.closePath();
  };

  // Outer shield
  traceShield(outerLeft, shieldTop, outerW, shieldH);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.022);
  ctx.strokeStyle = '#222825';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner shield clipped
  ctx.save();
  traceShield(outerLeft + inset, shieldTop + inset, outerW - inset * 2, shieldH - inset * 2);
  ctx.clip();

  const innerLeft = outerLeft + inset;
  const innerRight = outerRight - inset;
  const innerW = innerRight - innerLeft;
  const midY = shieldTop + shieldH * 0.48;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(innerLeft, shieldTop, innerW, midY - shieldTop);

  ctx.fillStyle = '#2A6D3C';
  ctx.fillRect(innerLeft, midY, innerW, shieldBottom - midY);

  // Sunburst rays + rising sun
  const sunCenterY = midY - shieldH * 0.06;
  const rayInnerR = innerW * 0.16;
  const rayOuterR = innerW * 0.34;
  ctx.strokeStyle = '#F5C42E';
  ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.018);
  ctx.lineCap = 'round';
  for (let deg = 190; deg <= 350; deg += 16) {
    const rad = (deg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rayInnerR, sunCenterY + Math.sin(rad) * rayInnerR);
    ctx.lineTo(cx + Math.cos(rad) * rayOuterR, sunCenterY + Math.sin(rad) * rayOuterR);
    ctx.stroke();
  }
  ctx.fillStyle = '#F5C42E';
  ctx.beginPath();
  ctx.arc(cx, sunCenterY, innerW * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Open book
  const bookHalfW = innerW * 0.28;
  const bookTop = midY - shieldH * 0.13;
  const bookBottom = midY + shieldH * 0.03;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#222825';
  ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.016);

  ctx.beginPath();
  ctx.moveTo(cx, bookTop + shieldH * 0.02);
  ctx.quadraticCurveTo(cx - bookHalfW * 0.55, bookTop - shieldH * 0.03, cx - bookHalfW, bookTop + shieldH * 0.01);
  ctx.lineTo(cx - bookHalfW * 1.06, bookBottom);
  ctx.quadraticCurveTo(cx - bookHalfW * 0.55, bookBottom - shieldH * 0.02, cx, bookBottom + shieldH * 0.015);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, bookTop + shieldH * 0.02);
  ctx.quadraticCurveTo(cx + bookHalfW * 0.55, bookTop - shieldH * 0.03, cx + bookHalfW, bookTop + shieldH * 0.01);
  ctx.lineTo(cx + bookHalfW * 1.06, bookBottom);
  ctx.quadraticCurveTo(cx + bookHalfW * 0.55, bookBottom - shieldH * 0.02, cx, bookBottom + shieldH * 0.015);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stem & emblems
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.014);
  ctx.beginPath();
  ctx.moveTo(cx, bookBottom + shieldH * 0.02);
  ctx.lineTo(cx, shieldBottom - inset);
  ctx.stroke();

  const leftEmblemX = cx - innerW * 0.24;
  const emblemY = midY + shieldH * 0.21;
  const arm = innerW * 0.11;
  ctx.lineWidth = Math.max(1.8, Math.min(w, h) * 0.026);
  ctx.beginPath();
  ctx.moveTo(leftEmblemX - arm, emblemY - arm * 0.85);
  ctx.lineTo(leftEmblemX + arm, emblemY + arm * 0.85);
  ctx.moveTo(leftEmblemX + arm, emblemY - arm * 0.85);
  ctx.lineTo(leftEmblemX - arm, emblemY + arm * 0.85);
  ctx.stroke();

  const rightEmblemX = cx + innerW * 0.24;
  const gearOuterR = innerW * 0.125;
  const gearInnerR = innerW * 0.072;
  for (let deg = 0; deg < 360; deg += 45) {
    const rad = (deg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(rightEmblemX + Math.cos(rad) * gearInnerR, emblemY + Math.sin(rad) * gearInnerR);
    ctx.lineTo(rightEmblemX + Math.cos(rad) * gearOuterR, emblemY + Math.sin(rad) * gearOuterR);
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(rightEmblemX, emblemY, gearInnerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2A6D3C';
  ctx.beginPath();
  ctx.arc(rightEmblemX, emblemY, gearInnerR * 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Inner shield border
  traceShield(outerLeft + inset, shieldTop + inset, outerW - inset * 2, shieldH - inset * 2);
  ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.022);
  ctx.strokeStyle = '#222825';
  ctx.stroke();

  // Bottom scroll banner
  const ribbonTop = shieldBottom - shieldH * 0.13;
  const ribbonBottom = h - h * 0.03;
  const ribbonLeft = w * 0.03;
  const ribbonRight = w - w * 0.03;
  ctx.beginPath();
  ctx.moveTo(ribbonLeft, ribbonTop);
  ctx.quadraticCurveTo(cx, ribbonTop + (ribbonBottom - ribbonTop) * 0.72, ribbonRight, ribbonTop);
  ctx.lineTo(ribbonRight - w * 0.03, ribbonBottom - h * 0.02);
  ctx.quadraticCurveTo(cx, ribbonBottom + h * 0.04, ribbonLeft + w * 0.03, ribbonBottom - h * 0.02);
  ctx.closePath();
  ctx.fillStyle = '#EAD04F';
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.016);
  ctx.strokeStyle = '#222825';
  ctx.stroke();

  ctx.fillStyle = '#222825';
  ctx.font = `bold ${Math.max(8, Math.round(h * 0.048))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRUTH & EXCELLENCE', cx, (ribbonTop + ribbonBottom) / 2 + h * 0.015);

  return canvas.toDataURL('image/png');
}

async function resolveLogoDataUrl(settings: InstitutionSettings): Promise<string> {
  if (settings.customLogoPath) {
    try {
      const img = await loadHtmlImage(settings.customLogoPath);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        return canvas.toDataURL('image/png');
      }
    } catch {
      // Fall back to default crest
    }
  }
  return renderDefaultCrestPngDataUrl(240);
}

export async function exportPassesPdf(
  records: VehicleRecord[],
  settings: InstitutionSettings,
  stickerSizeKey: StickerPhysicalSizeKey,
): Promise<void> {
  if (records.length === 0) return;

  const spec = STICKER_SIZES[stickerSizeKey];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const headerAreaH = 14;
  const footerAreaH = 10;
  const usableTop = headerAreaH;
  const usableHeight = pageHeight - headerAreaH - footerAreaH;

  const cols = spec.columnsOnA4;
  const rows = spec.rowsOnA4;
  const perPage = spec.passesPerPage;
  const gapX = cols > 1 ? 8 : 0;
  const gapY = rows > 1 ? 6 : 0;

  const totalGridW = cols * spec.widthMm + (cols - 1) * gapX;
  const totalGridH = rows * spec.heightMm + (rows - 1) * gapY;
  const startX = (pageWidth - totalGridW) / 2;
  const startY = usableTop + Math.max(2, (usableHeight - totalGridH) / 2);

  const logoDataUrl = await resolveLogoDataUrl(settings);
  const subtitleLines = resolveSubtitleLines(settings);
  const issuedDisplay = formatDisplayDate(todayIso());
  const totalPages = Math.ceil(records.length / perPage);

  for (let p = 0; p < totalPages; p++) {
    if (p > 0) doc.addPage('a4', 'portrait');
    const slice = records.slice(p * perPage, (p + 1) * perPage);

    // Page header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor('#151D17');
    doc.text(
      `GatePass Verify — ${resolveInstitutionTitle(settings)} Vehicle Stickers (${spec.widthMm}×${spec.heightMm} mm)`,
      12,
      8.5,
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor('#4A554E');
    doc.text(
      `Batch: ${records.length} pass${records.length === 1 ? '' : 'es'} • Page ${p + 1} of ${totalPages}`,
      pageWidth - 12,
      8.5,
      { align: 'right' },
    );

    doc.setDrawColor('#C2CCC4');
    doc.setLineWidth(0.25);
    doc.line(12, 11.5, pageWidth - 12, 11.5);

    for (let idx = 0; idx < slice.length; idx++) {
      const record = slice[idx];
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (spec.widthMm + gapX);
      const y = startY + row * (spec.heightMm + gapY);
      const w = spec.widthMm;
      const h = spec.heightMm;

      // Dashed cut guide around sticker
      doc.setDrawColor('#A5B2A8');
      doc.setLineWidth(0.2);
      doc.setLineDashPattern([1.2, 1.2], 0);
      doc.rect(x - 1.5, y - 1.5, w + 3, h + 3);
      doc.setLineDashPattern([], 0);

      // Card white background
      doc.setFillColor('#FFFFFF');
      doc.roundedRect(x, y, w, h, 3.2, 3.2, 'F');

      const headerH = h * 0.43;
      const midH = h * 0.30;
      const yellowH = h * 0.27;
      const padX = w * 0.04;

      // 1. Top Header: Crest + Institution Name
      const logoAreaW = w * 0.34;
      const logoMaxH = headerH - 3.5;
      const logoSize = Math.min(logoAreaW, logoMaxH);
      if (logoDataUrl) {
        doc.addImage(
          logoDataUrl,
          'PNG',
          x + padX + (logoAreaW - logoSize) / 2,
          y + 2.2 + (logoMaxH - logoSize) / 2,
          logoSize,
          logoSize,
        );
      }

      const rightColX = x + padX + logoAreaW + 2;
      const rightColW = w - padX * 2 - logoAreaW - 2;
      const rightCenterX = rightColX + rightColW / 2;
      const titleText = resolveInstitutionTitle(settings, record.stationLocation);

      doc.setTextColor('#155A2A');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(Math.max(11, Math.min(18, w * 0.19)));
      doc.text(titleText, rightCenterX, y + headerH * 0.42, {
        align: 'center',
        maxWidth: rightColW,
      });

      if (subtitleLines.length > 0) {
        doc.setFontSize(Math.max(6.2, Math.min(9.5, w * 0.095)));
        const subTop = y + headerH * 0.56;
        subtitleLines.slice(0, 3).forEach((line, li) => {
          doc.text(line, rightCenterX, subTop + li * 3.4, {
            align: 'center',
            maxWidth: rightColW,
          });
        });
      }

      // 2. Middle Core: QR Code + Solid Green Plate Bar
      const midTop = y + headerH;
      const qrPayload = formatStickerQrText(
        record.licensePlate,
        record.driverName,
        record.internalRegCode,
      );
      const qrDataUrl = await generateQrDataUrl(qrPayload, 320);
      const qrSize = Math.min(logoAreaW, midH - 2);
      if (qrDataUrl) {
        doc.addImage(
          qrDataUrl,
          'PNG',
          x + padX + (logoAreaW - qrSize) / 2,
          midTop + (midH - qrSize) / 2,
          qrSize,
          qrSize,
        );
      }

      const plateBarH = midH * 0.62;
      const plateBarY = midTop + (midH - plateBarH) / 2;
      doc.setFillColor('#155A2A');
      doc.rect(rightColX, plateBarY, rightColW, plateBarH, 'F');
      doc.setTextColor('#FFFFFF');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(Math.max(9.5, Math.min(16, plateBarH * 0.85)));
      doc.text(record.licensePlate, rightCenterX, plateBarY + plateBarH * 0.64, {
        align: 'center',
        maxWidth: rightColW - 3,
      });

      // 3. Bottom Yellow Band
      const yellowTop = y + headerH + midH;
      doc.setFillColor('#F3DB46');
      doc.rect(x, yellowTop, w, yellowH, 'F');

      doc.setTextColor('#3E3B16');
      doc.setFont('times', 'bold');
      doc.setFontSize(Math.max(9, Math.min(15, yellowH * 0.56)));
      doc.text(`${record.vehicleType} Pass`, x + w / 2, yellowTop + yellowH * 0.42, {
        align: 'center',
        maxWidth: w - padX * 2,
      });

      // Outlined Exp Date boxes
      const status = evaluatePassStatus(record.expirationDateIso);
      const boxTop = yellowTop + yellowH * 0.56;
      const boxH = yellowH * 0.34;
      const expLabelW = w * 0.24;
      const expValueX = x + padX + expLabelW + 1.5;
      const expValueW = w - padX * 2 - expLabelW - 1.5;

      doc.setDrawColor('#3A361C');
      doc.setLineWidth(0.3);
      doc.rect(x + padX, boxTop, expLabelW, boxH);
      doc.setTextColor('#151D17');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(Math.max(6, Math.min(9, boxH * 0.88)));
      doc.text('Exp Date', x + padX + expLabelW / 2, boxTop + boxH * 0.68, { align: 'center' });

      if (status === 'EXPIRED') {
        doc.setFillColor('#BA1A1A');
        doc.rect(expValueX, boxTop, expValueW, boxH, 'F');
        doc.setTextColor('#FFFFFF');
      } else {
        doc.rect(expValueX, boxTop, expValueW, boxH);
        doc.setTextColor('#151D17');
      }
      doc.text(
        formatDisplayDate(record.expirationDateIso),
        expValueX + expValueW / 2,
        boxTop + boxH * 0.68,
        { align: 'center' },
      );

      // Thick outer yellow border
      doc.setDrawColor('#F2D335');
      doc.setLineWidth(Math.max(0.9, w * 0.015));
      doc.roundedRect(x, y, w, h, 3.2, 3.2, 'S');

      // Tiny index label below cut line
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor('#6B7770');
      const globalIndex = p * perPage + idx + 1;
      doc.text(`#${globalIndex} • ${record.internalRegCode}`, x, y + h + 3.8);
    }

    // Footer
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor('#6B7770');
    doc.text(
      `Cut along dashed lines • True 1:1 physical print scale (${spec.widthMm}×${spec.heightMm} mm) • Issued ${issuedDisplay}`,
      12,
      pageHeight - 5,
    );
  }

  doc.save(`gatepass_vehicle_stickers_${todayIso()}.pdf`);
}

export function exportRegistryTablePdf(records: VehicleRecord[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = 297;
  const pageHeight = 210;
  const marginX = 10;
  const tableWidth = pageWidth - marginX * 2; // 277 mm

  const today = todayIso();
  let validCount = 0;
  let expiringCount = 0;
  let expiredCount = 0;
  for (const r of records) {
    const s = evaluatePassStatus(r.expirationDateIso, today);
    if (s === 'VALID') validCount++;
    else if (s === 'EXPIRING_SOON') expiringCount++;
    else expiredCount++;
  }

  const columns = [
    { label: '#', width: 9 },
    { label: 'Plate', width: 26 },
    { label: 'Driver Name', width: 42 },
    { label: 'License No.', width: 32 },
    { label: 'Phone', width: 28 },
    { label: 'Type', width: 21 },
    { label: 'Station', width: 41 },
    { label: 'Issued', width: 22 },
    { label: 'Expires', width: 22 },
    { label: 'Status', width: 34 },
  ];

  const drawHeader = (pageNumber: number) => {
    doc.setFillColor('#0B4C2A');
    doc.rect(marginX, 10, tableWidth, 11, 'F');
    doc.setTextColor('#FFFFFF');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('GatePass Verify — Registered Vehicles Report', marginX + 4, 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Generated ${formatDisplayDate(today)}`, pageWidth - marginX - 4, 17, {
      align: 'right',
    });

    doc.setTextColor('#2E3A32');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(
      `Total Vehicles: ${records.length}   |   Valid: ${validCount}   |   Expiring Soon: ${expiringCount}   |   Expired: ${expiredCount}   (Vehicle images excluded)`,
      marginX,
      26.5,
    );

    // Table header row
    const headerTop = 30;
    const headerH = 8;
    doc.setFillColor('#E5EBE3');
    doc.setDrawColor('#B5C0B8');
    doc.setLineWidth(0.25);
    doc.rect(marginX, headerTop, tableWidth, headerH, 'FD');

    let x = marginX;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor('#151D17');
    columns.forEach((col, i) => {
      doc.text(col.label, x + 2, headerTop + 5.2, { maxWidth: col.width - 3 });
      if (i > 0) doc.line(x, headerTop, x, headerTop + headerH);
      x += col.width;
    });

    // Footer
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor('#6B7770');
    doc.text(
      'GatePass Verify Vehicle Registry • Images excluded from table report',
      marginX,
      pageHeight - 6,
    );
    doc.text(`Page ${pageNumber}`, pageWidth - marginX, pageHeight - 6, { align: 'right' });

    return headerTop + headerH;
  };

  let pageNumber = 1;
  let y = drawHeader(pageNumber);
  const rowH = 7.5;
  const maxY = pageHeight - 12;

  if (records.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor('#4A554E');
    doc.text('No registered vehicles in the database.', marginX, y + 10);
  } else {
    records.forEach((record, index) => {
      if (y + rowH > maxY) {
        doc.addPage('a4', 'landscape');
        pageNumber++;
        y = drawHeader(pageNumber);
      }

      const status = evaluatePassStatus(record.expirationDateIso, today);
      const statusText =
        status === 'VALID' ? 'APPROVED' : status === 'EXPIRING_SOON' ? 'EXPIRING' : 'EXPIRED';

      doc.setFillColor(index % 2 === 0 ? '#FFFFFF' : '#F6F8F5');
      doc.setDrawColor('#C7D0C9');
      doc.setLineWidth(0.2);
      doc.rect(marginX, y, tableWidth, rowH, 'FD');

      const values = [
        String(index + 1),
        record.licensePlate,
        record.driverName,
        record.driverLicenseNumber,
        record.phoneNumber,
        record.vehicleType,
        record.stationLocation,
        formatDisplayDate(record.registrationDateIso),
        formatDisplayDate(record.expirationDateIso),
        statusText,
      ];

      let x = marginX;
      columns.forEach((col, i) => {
        if (i === 1) {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor('#151D17');
        } else if (i === 9) {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(
            status === 'VALID' ? '#0A5C2D' : status === 'EXPIRING_SOON' ? '#7A4F00' : '#9B1111',
          );
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor('#151D17');
        }
        doc.setFontSize(7.5);
        const text = values[i].length > 26 && i !== 2 && i !== 6 ? values[i].slice(0, 25) : values[i];
        doc.text(text, x + 1.8, y + 4.9, { maxWidth: col.width - 3.5 });
        if (i > 0) doc.line(x, y, x, y + rowH);
        x += col.width;
      });

      y += rowH;
    });
  }

  doc.save(`gatepass_vehicle_registry_${today}.pdf`);
}
