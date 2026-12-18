import type { ParsedQrPayload } from '../types/gatepass.ts';

export function normalizePlate(plate: string): string {
  return plate.trim().toUpperCase().replace(/\s+/g, ' ');
}

export function compactPlate(plate: string): string {
  return plate.trim().toUpperCase().replace(/[\s-]+/g, '');
}

export function normalizeLicenseNumber(license: string): string {
  return license.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Parses QR sticker strings matching:
 * - "GR 9206-19(shaibu Sulemana,UMAT-SRID-2026"
 * - "GR 9206-19(shaibu Sulemana,UMAT-SRID-2026)"
 * - "GR 9206-19 (Shaibu Sulemana, UMAT-SRID-2026)"
 * - Pipe separated "PLATE|NAME|CODE"
 * - Plain plate ("GR 9206-19") or internal code ("UMAT-SRID-2026")
 */
export function parseStickerQr(rawInput: string): ParsedQrPayload {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      rawText: rawInput,
      licensePlate: null,
      driverName: null,
      internalRegCode: null,
      isStructuredSticker: false,
    };
  }

  const openParenIdx = trimmed.indexOf('(');
  if (openParenIdx > 0) {
    const platePart = trimmed.slice(0, openParenIdx).trim();
    const afterParen = trimmed.slice(openParenIdx + 1).trim().replace(/\)$/, '').trim();
    const commaIdx = afterParen.lastIndexOf(',');
    if (commaIdx >= 0) {
      const driverPart = afterParen.slice(0, commaIdx).trim() || null;
      const codePart = afterParen.slice(commaIdx + 1).trim() || null;
      return {
        rawText: trimmed,
        licensePlate: platePart || null,
        driverName: driverPart,
        internalRegCode: codePart,
        isStructuredSticker: true,
      };
    }
    return {
      rawText: trimmed,
      licensePlate: platePart || null,
      driverName: afterParen || null,
      internalRegCode: null,
      isStructuredSticker: true,
    };
  }

  if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map((p) => p.trim());
    if (parts.length >= 2) {
      return {
        rawText: trimmed,
        licensePlate: parts[0] || null,
        driverName: parts[1] || null,
        internalRegCode: parts[2] || null,
        isStructuredSticker: true,
      };
    }
  }

  return {
    rawText: trimmed,
    licensePlate: trimmed,
    driverName: null,
    internalRegCode: trimmed,
    isStructuredSticker: false,
  };
}

export function formatStickerQrText(
  licensePlate: string,
  driverName: string,
  internalRegCode: string,
): string {
  return `${licensePlate.trim()}(${driverName.trim()},${internalRegCode.trim()})`;
}
