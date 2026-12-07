import { test } from "node:test";
import assert from "node:assert/strict";
import {
	ADMIN_IDLE_MS,
	bearerRejectionEndsSession,
	sessionEndReason,
	sessionWaitMs,
	tokenExpiryMs,
} from "./sessionClock.js";

const now = 1_700_000_000_000;

test("the token expiry is the exp claim in milliseconds", () => {
	assert.equal(tokenExpiryMs(1_700_000_100), 1_700_000_100_000);
	assert.equal(tokenExpiryMs(undefined), null);
	assert.equal(tokenExpiryMs("nope"), null);
});

test("five quiet minutes ends the session even while the token is still valid", () => {
	const clocks = { tokenExpiresAt: now + 60 * 60 * 1000, lastTouchAt: now - ADMIN_IDLE_MS };
	assert.equal(sessionEndReason(now, clocks), "idle");
	assert.equal(sessionWaitMs(now, clocks), 0);
});

test("a token that has reached exp ends the session before the idle window", () => {
	const clocks = { tokenExpiresAt: now, lastTouchAt: now };
	assert.equal(sessionEndReason(now, clocks), "token");
});

test("a fresh touch waits until the idle limit", () => {
	const clocks = { tokenExpiresAt: now + 60 * 60 * 1000, lastTouchAt: now };
	assert.equal(sessionEndReason(now, clocks), null);
	assert.equal(sessionWaitMs(now, clocks), ADMIN_IDLE_MS);
});

test("a rejected admin call ends the session, and a bad password or widget link does not", () => {
	assert.equal(bearerRejectionEndsSession("auth/refresh"), true);
	assert.equal(bearerRejectionEndsSession("realtime/ticket"), true);
	assert.equal(bearerRejectionEndsSession("auth/login-request"), true);
	assert.equal(bearerRejectionEndsSession("seasons"), true);
	assert.equal(bearerRejectionEndsSession("auth/login"), false);
	assert.equal(bearerRejectionEndsSession("auth/login/"), false);
	assert.equal(bearerRejectionEndsSession("widgets/t/abc"), false);
	assert.equal(bearerRejectionEndsSession("auth/login-request/claim"), false);
	assert.equal(bearerRejectionEndsSession("auth/login-request/take"), false);
});
