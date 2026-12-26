import test from "node:test";
import assert from "node:assert/strict";
import { resolveSeasonTeams } from "./seasonTeams.js";

test("returns only teams linked to the selected season and preserves full team metadata", () => {
	const allTeams = [
		{ id: 1, name: "Dum Dum Diamonds", slogan: "Shine bright", logo_url: "/ddd.png" },
		{ id: 2, name: "Palpara Panthers", slogan: "Prowl", logo_url: "/pp.png" },
		{ id: 3, name: "Salt Lake Strikers", slogan: "Strike first", logo_url: "/sls.png" },
		{ id: 4, name: "Howrah Hawks", slogan: "Fly high", logo_url: "/hh.png" },
	];
	const seasonTeams = [
		{ team_id: 4, team_name: "Howrah Hawks", logo_url: "/hh.png" },
		{ team_id: 3, team_name: "Salt Lake Strikers", logo_url: "/sls.png" },
	];

	const result = resolveSeasonTeams(seasonTeams, allTeams);

	assert.deepEqual(result, [
		{ id: 4, name: "Howrah Hawks", slogan: "Fly high", logo_url: "/hh.png" },
		{ id: 3, name: "Salt Lake Strikers", slogan: "Strike first", logo_url: "/sls.png" },
	]);
});

test("returns an empty list when the season has no linked teams instead of falling back to all teams", () => {
	const allTeams = [
		{ id: 1, name: "Dum Dum Diamonds", slogan: "Shine bright", logo_url: "/ddd.png" },
	];

	assert.deepEqual(resolveSeasonTeams([], allTeams), []);
});

test("falls back to season team link fields when a team is not yet in the global team store", () => {
	const seasonTeams = [
		{ team_id: 9, team_name: "New Town Knights", logo_url: "/ntk.png" },
	];

	assert.deepEqual(resolveSeasonTeams(seasonTeams, []), [
		{ id: 9, name: "New Town Knights", slogan: "", logo_url: "/ntk.png" },
	]);
});
