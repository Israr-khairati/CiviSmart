/** Close the live connections of a user, for example after a suspension or password change. */
function disconnectUser(app, userId) {
  app.get('socketio')?.in(userId.toString()).disconnectSockets(true);
}

/** Close the live connections of one signed-in session. */
function disconnectSession(app, sessionId) {
  app.get('socketio')?.in(`session:${sessionId}`).disconnectSockets(true);
}

module.exports = { disconnectUser, disconnectSession };
