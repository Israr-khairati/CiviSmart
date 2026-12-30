/** An error whose status, message and optional machine-readable code are safe to send to the client. */
function httpError(status, message, clientCode) {
  return Object.assign(new Error(message), { status, clientCode });
}

module.exports = httpError;
