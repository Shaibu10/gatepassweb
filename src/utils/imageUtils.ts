import jsQR from 'jsqr';
import QRCode from 'qrcode';

export async function generateQrDataUrl(content: string, width = 420): Promise<string | null> {
  if (!content.trim()) return null;
  try {
    return await QRCode.toDataURL(content, {
      width,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });
  } catch {
    return null;
  }
}

export async function compressImageFileToDataUrl(
  file: File,
  options: { maxDimensionPx: number; mimeType: 'image/jpeg' | 'image/png'; quality?: number },
): Promise<string> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(bitmapUrl);
    const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = maxSide > options.maxDimensionPx ? options.maxDimensionPx / maxSide : 1;
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    return canvas.toDataURL(options.mimeType, options.quality ?? 0.85);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function decodeQrFromImageFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(url);
    const maxScanDim = 1400;
    const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = maxSide > maxScanDim ? maxScanDim / maxSide : 1;
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to read image pixels');
    ctx.drawImage(img, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });

    if (!code || !code.data.trim()) {
      throw new Error('No QR code detected in the selected photo.');
    }
    return code.data.trim();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}
