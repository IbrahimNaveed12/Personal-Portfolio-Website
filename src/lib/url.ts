/**
 * Lightweight URL/path sanitizer kept separate from portfolioService
 * so public components don't pull Firebase into the initial JS bundle.
 */
export function sanitizePathOrUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed.slice(0, 500);
  }
  return '';
}

const LEGACY_CERT_PNG_TO_WEBP = new Set([
  '/assets/aistudio/9a979867-3870-47ba-9952-9c35fe26b190_aa277d0d.png',
  '/assets/aistudio/image_033ea933.png',
  '/assets/aistudio/image_34e389f2.png',
  '/assets/aistudio/image_ad59e6c9.png',
  '/assets/aistudio/image_be8b1a89.png',
  '/assets/aistudio/image_cc306d3e.png',
  '/assets/aistudio/image_fe5e9358.png',
]);

/** Maps the 7 converted certificate PNG paths to WebP so existing Firestore docs keep loading. */
export function normalizeAssetImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (LEGACY_CERT_PNG_TO_WEBP.has(trimmed)) {
    return trimmed.replace(/\.png$/i, '.webp');
  }
  return trimmed;
}
