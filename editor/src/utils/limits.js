// editor/src/utils/limits.js

/** "Minimum 1. Maximum 3.", or only the one there is; '' for neither. */
export function limitsText(min, max) {
  return [min !== undefined && `Minimum ${min}.`, max !== undefined && `Maximum ${max}.`]
    .filter(Boolean)
    .join(' ');
}
