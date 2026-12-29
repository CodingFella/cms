// editor/src/utils/media.js

// Mirrors canDelete in server/src/api/media.js. Everyone but viewers can add
// images and describe them.
const DELETE_ROLES = ['admin', 'developer', 'editor'];

export const canEditMedia = (user) => !!user && user.role !== 'viewer';
export const canDeleteMedia = (user) => DELETE_ROLES.includes(user?.role);

/** What the file dialog offers. The server checks the file itself. */
export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif';

/** Mirrors MAX_BYTES in server/src/media/process.js. */
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

/** Mirrors MAX_ALT_LENGTH in server/src/models/media.js. */
export const MAX_ALT_LENGTH = 250;

/** 1536 -> "2 KB" */
export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
