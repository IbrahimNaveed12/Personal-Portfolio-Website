export interface CompressedImage {
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
  byteSize: number;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = url;
  });
}

function approxDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.ceil((base64.length * 3) / 4);
}

/**
 * Compresses an uploaded image in the browser into WebP (or JPEG fallback)
 * to store directly in its own Firestore document without Firebase Storage.
 * - Projects: targets <= 200KB (long edge up to 1200px)
 * - Certificates: keeps text crisp (long edge up to 1600px, <= 650KB to stay well under 1MB doc limit)
 */
export async function compressImageInBrowser(
  file: File,
  kind: 'project' | 'certificate'
): Promise<CompressedImage> {
  const img = await loadImage(file);
  const maxEdge = kind === 'certificate' ? 1600 : 1200;
  const maxBytes = kind === 'certificate' ? 650 * 1024 : 200 * 1024;

  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  let width = Math.max(1, Math.round(img.naturalWidth * scale));
  let height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  const tryEncode = (mimeType: 'image/webp' | 'image/jpeg', quality: number, w: number, h: number) => {
    canvas.width = w;
    canvas.height = h;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL(mimeType, quality);
  };

  let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
  const qualities = kind === 'certificate' ? [0.88, 0.80, 0.72, 0.62, 0.50] : [0.82, 0.72, 0.60, 0.48, 0.36];

  for (let pass = 0; pass < 3; pass++) {
    for (const q of qualities) {
      let dataUrl = tryEncode(mimeType, q, width, height);
      if (!dataUrl.startsWith('data:image/webp')) {
        mimeType = 'image/jpeg';
        dataUrl = tryEncode(mimeType, q, width, height);
      }
      const byteSize = dataUrl.length; // string length bounded by Firestore rule
      if (byteSize <= maxBytes && approxDataUrlBytes(dataUrl) <= maxBytes) {
        return { dataUrl, mimeType, width, height, byteSize: dataUrl.length };
      }
    }
    // Scale down gently if still above byte cap
    width = Math.max(400, Math.round(width * 0.82));
    height = Math.max(400, Math.round(height * 0.82));
  }

  const finalUrl = tryEncode(mimeType, 0.42, width, height);
  if (finalUrl.length > 880000) {
    throw new Error('Image is still too large after compression. Please use a smaller file.');
  }
  return {
    dataUrl: finalUrl,
    mimeType,
    width,
    height,
    byteSize: finalUrl.length,
  };
}
