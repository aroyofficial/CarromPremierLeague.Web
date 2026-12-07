// The admin session ends after five quiet minutes, matching services/admin_sessions.py IDLE_MINUTES,
// or when the bearer token's own exp passes. The console leaves at that moment instead of waiting
// for the next click.
export const ADMIN_IDLE_MS = 5 * 60 * 1000;
const MAX_TIMER_MS = 2147483647;

export const IDLE_EXPIRED_MESSAGE = "This session expired after 5 minutes without activity. Sign in again.";

export function tokenExpiryMs(expSeconds) {
	const exp = Number(expSeconds);
	if (!Number.isFinite(exp) || exp <= 0) return null;
	return exp * 1000;
}

/** "idle", "token", or null when the session is still inside both limits. */
export function sessionEndReason(now, { tokenExpiresAt = null, lastTouchAt, idleMs = ADMIN_IDLE_MS } = {}) {
	if (tokenExpiresAt != null && now >= tokenExpiresAt) return "token";
	if (Number.isFinite(lastTouchAt) && now >= lastTouchAt + idleMs) return "idle";
	return null;
}

/** Milliseconds until the session must be checked again. Zero means it is already over. */
export function sessionWaitMs(now, clocks) {
	if (sessionEndReason(now, clocks)) return 0;
	const idleMs = clocks.idleMs ?? ADMIN_IDLE_MS;
	const idleAt = clocks.lastTouchAt + idleMs;
	const at = clocks.tokenExpiresAt == null ? idleAt : Math.min(clocks.tokenExpiresAt, idleAt);
	return Math.min(Math.max(0, at - now), MAX_TIMER_MS);
}

// A 401 on the signed-in admin's token ends the session. A wrong password, a public widget link,
// and the other device collecting a sign-in do not.
export function bearerRejectionEndsSession(url) {
	const path = String(url || "");
	if (/auth\/login\/?$/.test(path)) return false;
	if (path.includes("widgets/t/")) return false;
	if (/auth\/login-request\/(?:claim|take)(?:\?|$)/.test(path)) return false;
	return true;
}
