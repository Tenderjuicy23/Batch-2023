import { UPLOAD_CONFIG } from '../config/constants';

/**
 * Validates an image file's MIME type and size before upload.
 */
export function validateImageFile(file, maxSizeBytes = UPLOAD_CONFIG.maxFileSizeBytes) {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }
  if (!UPLOAD_CONFIG.acceptedMimeTypes.includes(file.type)) {
    return {
      valid: false,
      error: `Unsupported format "${file.type || file.name}". Please upload JPEG, PNG, WebP, or GIF images.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }
  if (file.size > maxSizeBytes) {
    const limitMB = Math.round(maxSizeBytes / (1024 * 1024));
    return {
      valid: false,
      error: `File exceeds the ${limitMB} MB limit (${formatFileSize(file.size)}).`,
    };
  }
  return { valid: true, error: null };
}

/**
 * Computes a SHA-256 hex digest of a File/Blob for practical duplicate detection.
 */
export async function computeFileHash(file) {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return null;
  }
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Client-side image optimization (resize oversized images & compress while keeping crisp quality).
 * GIF files are preserved as-is to avoid losing animation frames.
 */
export async function optimizeImageForUpload(
  file,
  {
    maxDimension = UPLOAD_CONFIG.clientMaxDimension,
    quality = UPLOAD_CONFIG.clientCompressionQuality,
  } = {}
) {
  if (file.type === 'image/gif') {
    const dims = await getImageDimensions(file);
    return { blob: file, width: dims.width, height: dims.height, contentType: file.type };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { naturalWidth: width, naturalHeight: height } = img;

      const needsResize = width > maxDimension || height > maxDimension;
      if (needsResize) {
        const scale = Math.min(maxDimension / width, maxDimension / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }

      // Skip re-encoding small files that don't need resizing
      if (!needsResize && file.size < 1.2 * 1024 * 1024) {
        resolve({ blob: file, width, height, contentType: file.type });
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const outputType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve({ blob: file, width, height, contentType: file.type });
            return;
          }
          // Only use compressed output if it is actually smaller than original
          if (blob.size < file.size || needsResize) {
            resolve({ blob, width, height, contentType: outputType });
          } else {
            resolve({ blob: file, width, height, contentType: file.type });
          }
        },
        outputType,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };

    img.src = objectUrl;
  });
}

export function getImageDimensions(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth || null, height: img.naturalHeight || null });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: null, height: null });
    };
    img.src = url;
  });
}

export function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function parseEventDateMetadata(eventDate) {
  if (!eventDate || typeof eventDate !== 'string') {
    return { eventDate: null, eventYear: null, eventMonthDay: null };
  }
  const trimmed = eventDate.trim().slice(0, 32);
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (year >= 2005 && year <= 2035 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        eventDate: trimmed,
        eventYear: year,
        eventMonthDay: `${isoMatch[2]}-${isoMatch[3]}`,
      };
    }
  }
  const yearMatch = trimmed.match(/\b(20\d{2})\b/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : null;
  return {
    eventDate: trimmed || null,
    eventYear: year && year >= 2005 && year <= 2035 ? year : null,
    eventMonthDay: null,
  };
}

export function formatDisplayDate(value) {
  if (!value) return '';
  try {
    // Firestore Timestamp
    if (typeof value === 'object' && typeof value.toDate === 'function') {
      return value.toDate().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    }
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    }
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    }
    return String(value);
  } catch {
    return String(value);
  }
}

export function getTodayMonthDay() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${mm}-${dd}`;
}

export function sanitizeFilename(name) {
  return String(name || 'photo.jpg')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
}
