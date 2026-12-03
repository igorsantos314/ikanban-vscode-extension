/**
 * Subtracts one value from another.
 * @param {number} left
 * @param {number} right
 * @returns {number}
 */
export function subtract(left, right) {
  return normalize(left - right);
}

/**
 * @param {number} value
 * @returns {number}
 */
export function normalize(value) {
  return Math.max(0, value);
}
