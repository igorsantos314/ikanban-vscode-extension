/**
 * Adds two values and records the result.
 * @param {number} left
 * @param {number} right
 * @returns {number}
 */
function add(left, right) {
  return log(left + right);
}

/**
 * Logs a value through the local audit function.
 * @param {number} value
 * @returns {number}
 */
function log(value) {
  audit(value);
  return value;
}

/**
 * @param {number} value
 */
function audit(value) {
  void value;
}

module.exports = { add, log, audit };
