import { test } from "node:test";
import assert from "node:assert/strict";
import { lineupChoices, lineupPayload, lineupReady, needsLineupConfirmation, playingPlayers } from "./matchLineup.js";

const player = (id) => ({ player_id: id, first_name: `P${id}`, last_name: "" });
const teams = [
	{ team_id: 10, team_name: "Deep bench", players: [player(1), player(2), player(3)] },
	{ team_id: 20, team_name: "Exact two", players: [player(4), player(5)] },
];

test("a team with more than two players needs its playing two confirmed", () => {
	const choices = lineupChoices(teams, null);
	assert.equal(choices[0].needsSelection, true);
	assert.equal(choices[1].needsSelection, false);
	assert.equal(needsLineupConfirmation(choices), true);
	assert.equal(lineupReady(choices), false);
});

test("a saved lineup of two rostered players confirms the team", () => {
	const saved = { match_id: 9, teams: [{ team_id: 10, player_ids: [1, 3] }, { team_id: 20, player_ids: [4, 5] }] };
	const choices = lineupChoices(teams, saved);
	assert.equal(needsLineupConfirmation(choices), false);
	assert.equal(lineupReady(choices), true);
	assert.deepEqual(lineupPayload(choices), [
		{ team_id: 10, player_ids: [1, 3] },
		{ team_id: 20, player_ids: [4, 5] },
	]);
});

test("a saved lineup naming a player no longer rostered is not confirmed", () => {
	const saved = { match_id: 9, teams: [{ team_id: 10, player_ids: [1, 99] }] };
	const choices = lineupChoices(teams, saved);
	assert.equal(choices[0].confirmed, false);
	assert.equal(needsLineupConfirmation(choices), true);
});

test("the playing players are the confirmed two, or the whole roster when none was saved", () => {
	const saved = { match_id: 9, teams: [{ team_id: 10, player_ids: [2, 3] }] };
	assert.deepEqual(playingPlayers(teams[0], saved).map((item) => item.player_id), [2, 3]);
	assert.deepEqual(playingPlayers(teams[0], null).map((item) => item.player_id), [1, 2, 3]);
	assert.deepEqual(playingPlayers(teams[1], saved).map((item) => item.player_id), [4, 5]);
});
