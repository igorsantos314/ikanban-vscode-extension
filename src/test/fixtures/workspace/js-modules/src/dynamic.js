const handlers = {
  ping: () => 'pong',
};

/**
 * Calls a dynamically selected handler. This call is intentionally not
 * statically resolvable by name.
 * @param {string} name
 */
function invoke(name) {
  const target = handlers[name];
  return target();
}

module.exports = { invoke, handlers };
