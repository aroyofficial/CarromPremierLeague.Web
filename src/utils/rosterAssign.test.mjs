import { test } from "node:test";
import assert from "node:assert/strict";
import { teamsWithRoom, unassignedPlayers } from "./rosterAssign.js";

const players = [
	{ id: 1, first_name: "Samrat" },
	{ id: 2, first_name: "Open" },
	{ id: 3, first_name: "Also" },
];

const teams = [
	{ team_id: 10, team_name: "Full" },
	{ team_id: 11, team_name: "One place" },
	{ team_id: 12, team_name: "Empty" },
];

const rosters = [
	{ player_id: 1, team_id: 10 },
	{ player_id: 9, team_id: 10 },
	{ player_id: 8, team_id: 11 },
];

test("assignment offers only players who are not already on a team", () => {
	assert.deepEqual(unassignedPlayers(players, rosters).map((player) => player.id), [2, 3]);
});

test("assignment offers every team, however many players it already has", () => {
	assert.deepEqual(teamsWithRoom(teams, rosters).map((team) => team.team_id), [10, 11, 12]);
});
