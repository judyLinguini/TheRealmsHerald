import { SecurityError, ValidationError } from '@core/errors/DomainError';
import { MAX_IMAGE_BYTES } from '@core/security/securityGuards';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const MAX_DIMENSION_PX = 1400;

export function validateImageFile(file: File): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new SecurityError('Formato de imagen no permitido. Usa PNG, JPG, WebP o GIF.');
  }
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    throw new ValidationError('La imagen debe pesar menos de 5 MB.');
  }
}

export async function readAndCompressImageFile(
  file: File,
  maxDimensionPx: number = MAX_DIMENSION_PX,
  quality: number = 0.85,
): Promise<string> {
  validateImageFile(file);
  const rawDataUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return rawDataUrl;
  }
  const safeMaxDim = Math.max(320, Math.min(3000, Math.round(maxDimensionPx)));
  const safeQuality = Math.max(0.5, Math.min(0.95, quality));
  return compressDataUrl(rawDataUrl, safeMaxDim, safeQuality);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new ValidationError('No se pudo leer el contenido de la imagen.'));
      }
    };
    reader.onerror = () => reject(new ValidationError('Error leyendo el archivo de imagen.'));
    reader.readAsDataURL(file);
  });
}

function compressDataUrl(
  rawDataUrl: string,
  maxDimensionPx: number,
  quality: number,
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDimensionPx / Math.max(img.width, img.height));
      const targetWidth = Math.max(1, Math.round(img.width * scale));
      const targetHeight = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      const compressed = canvas.toDataURL('image/webp', quality);
      resolve(
        compressed.startsWith('data:image/webp') ? compressed : canvas.toDataURL('image/jpeg', quality),
      );
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
