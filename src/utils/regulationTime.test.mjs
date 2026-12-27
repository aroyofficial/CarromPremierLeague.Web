import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRestoredClock, regulationMinuteLabel } from "./regulationTime.js";

test("the home page uses the configured regulation length", () => {
	assert.equal(regulationMinuteLabel(12), "12-minute");
	assert.equal(regulationMinuteLabel(15), "15-minute");
	assert.equal(regulationMinuteLabel(1), "1-minute");
});

test("a missing regulation length stays on the fifteen-minute default", () => {
	assert.equal(regulationMinuteLabel(undefined), "15-minute");
	assert.equal(regulationMinuteLabel(0), "15-minute");
	assert.equal(regulationMinuteLabel("nope"), "15-minute");
});

test("resuming mid-regulation keeps ticking from the server start time", () => {
	const startedAtMs = 1_000_000;
	const nowMs = startedAtMs + 6 * 60 * 1000;
	const state = computeRestoredClock({ startedAtMs, regulationSec: 900, nowMs });
	assert.equal(state.live, true);
	assert.equal(state.targetMs, startedAtMs + 900 * 1000);
	assert.equal(state.regulationTimeExhausted, false);
	assert.equal(state.timerFrozenAtZero, false);
	assert.equal(state.extraTimeStarted, false);
});

test("resuming after regulation time passed freezes cleanly at regulation end", () => {
	const startedAtMs = 1_000_000;
	const nowMs = startedAtMs + 22 * 60 * 1000;
	const state = computeRestoredClock({ startedAtMs, regulationSec: 900, nowMs });
	assert.equal(state.live, true);
	assert.equal(state.regulationTimeExhausted, true);
	assert.equal(state.timerFrozenAtZero, true);
	assert.equal(state.extraTimeStarted, false);
});

test("resuming during and after extra time restores the extra-time window", () => {
	const startedAtMs = 1_000_000;
	const extraStartedAtMs = startedAtMs + 16 * 60 * 1000;
	const midExtra = computeRestoredClock({
		startedAtMs,
		extraStartedAtMs,
		regulationSec: 900,
		extraSec: 300,
		nowMs: extraStartedAtMs + 2 * 60 * 1000,
	});
	assert.equal(midExtra.regulationTimeExhausted, true);
	assert.equal(midExtra.extraTimeStarted, true);
	assert.equal(midExtra.extraTimeExhausted, false);
	assert.equal(midExtra.timerFrozenAtZero, false);

	const afterExtra = computeRestoredClock({
		startedAtMs,
		extraStartedAtMs,
		regulationSec: 900,
		extraSec: 300,
		nowMs: extraStartedAtMs + 7 * 60 * 1000,
	});
	assert.equal(afterExtra.extraTimeStarted, true);
	assert.equal(afterExtra.extraTimeExhausted, true);
	assert.equal(afterExtra.timerFrozenAtZero, true);
});

test("resuming a Golden Strike match skips the clock and opens winner selection", () => {
	const state = computeRestoredClock({ isGoldenStrike: true, nowMs: 2_000_000 });
	assert.equal(state.live, false);
	assert.equal(state.timerFrozenAtZero, true);
	assert.equal(state.enableFinishBtn, true);
	assert.equal(state.openGoldenStrike, true);
});
