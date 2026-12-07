import { test } from "node:test";
import assert from "node:assert/strict";
import { regulationMinuteLabel } from "./regulationTime.js";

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
