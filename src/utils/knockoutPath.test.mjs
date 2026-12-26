import { test } from "node:test";
import assert from "node:assert/strict";
import {
	buildSeasonKnockoutAnalysis,
	describeKnockoutFormat,
	isLeagueStageOpen,
	sortStandings,
} from "./knockoutPath.js";

test("describeKnockoutFormat returns the three bracket formats based on season team count", () => {
	// <= 4 teams: direct final #1 vs #2
	const f4 = describeKnockoutFormat(4);
	assert.equal(f4.format, "final");
	assert.equal(f4.spots, 2);
	assert.equal(f4.steps.length, 1);
	assert.equal(f4.steps[0].stage, "Final");
	assert.equal(f4.steps[0].matchup, "#1 vs #2");

	// > 4 and < 8 teams (5 to 7): eliminator #2 vs #3, winner plays #1 in final
	const f6 = describeKnockoutFormat(6);
	assert.equal(f6.format, "eliminator");
	assert.equal(f6.spots, 3);
	assert.equal(f6.steps.length, 2);
	assert.equal(f6.steps[0].stage, "Eliminator");
	assert.equal(f6.steps[0].matchup, "#2 vs #3");
	assert.equal(f6.steps[1].stage, "Final");
	assert.equal(f6.steps[1].matchup, "#1 vs Eliminator Winner");

	// >= 8 teams: Qualifier 1 (#1 vs #2), Eliminator (#3 vs #4), Qualifier 2 (Q1 Loser vs Eliminator Winner), Final
	const f8 = describeKnockoutFormat(8);
	assert.equal(f8.format, "full");
	assert.equal(f8.spots, 4);
	assert.equal(f8.steps.length, 4);
	assert.equal(f8.steps[0].stage, "Qualifier 1");
	assert.equal(f8.steps[0].matchup, "#1 vs #2");
	assert.equal(f8.steps[1].stage, "Eliminator");
	assert.equal(f8.steps[1].matchup, "#3 vs #4");
	assert.equal(f8.steps[2].stage, "Qualifier 2");
	assert.match(f8.steps[2].matchup, /Qualifier 1 Loser/i);
	assert.match(f8.steps[2].matchup, /Eliminator Winner/i);
	assert.equal(f8.steps[3].stage, "Final");
});

test("isLeagueStageOpen is true while league matches remain unplayed and false once all are played", () => {
	const openMatches = [
		{ id: 1, category: 1, status: 3 },
		{ id: 2, category: 1, status: 1 },
	];
	assert.equal(isLeagueStageOpen(openMatches, 2), true);

	const completedLeague = [
		{ id: 1, category: 1, status: 3 },
		{ id: 2, category: 1, status: 3 },
		{ id: 3, category: 2, status: 1 }, // Final still scheduled
	];
	assert.equal(isLeagueStageOpen(completedLeague, 2), false);
});

test("4-team season detects clinched, contending (via wins or NET points), and eliminated teams", () => {
	const teams = [
		{ id: 1, name: "Alpha" },
		{ id: 2, name: "Bravo" },
		{ id: 3, name: "Charlie" },
		{ id: 4, name: "Delta" },
	];

	// 4 teams single round-robin = 6 matches total; 5 played, 1 remaining (Bravo vs Charlie)
	const matches = [
		{ id: 1, order: 1, category: 1, status: 3, team1: 1, team2: 2, outcome: 1, net_points: 5 }, // Alpha +2 (+5), Bravo 0 (-5)
		{ id: 2, order: 2, category: 1, status: 3, team1: 1, team2: 3, outcome: 1, net_points: 4 }, // Alpha +2 (+9), Charlie 0 (-4)
		{ id: 3, order: 3, category: 1, status: 3, team1: 1, team2: 4, outcome: 1, net_points: 6 }, // Alpha +2 (+15), Delta 0 (-6)
		{ id: 4, order: 4, category: 1, status: 3, team1: 2, team2: 4, outcome: 1, net_points: 3 }, // Bravo +2 (-2), Delta 0 (-9)
		{ id: 5, order: 5, category: 1, status: 3, team1: 3, team2: 4, outcome: 1, net_points: 2 }, // Charlie +2 (-2), Delta 0 (-11)
		{ id: 6, order: 6, category: 1, status: 1, team1: 2, team2: 3, outcome: null, net_points: null }, // Remaining!
	];

	const analysis = buildSeasonKnockoutAnalysis({ teams, matches, playerStats: [] });
	assert.equal(analysis.leagueOpen, true);
	assert.equal(analysis.format.spots, 2);

	// Alpha has 6 pts (finished all 3 matches); max anyone else can reach is 4 pts -> Clinched!
	const alpha = analysis.byTeam.get(1);
	assert.equal(alpha.isClinched, true);
	assert.equal(alpha.isEliminated, false);
	assert.equal(alpha.probability, 100);

	// Delta has 0 pts and 0 remaining matches -> Eliminated!
	const delta = analysis.byTeam.get(4);
	assert.equal(delta.isEliminated, true);
	assert.equal(delta.probability, 0);

	// Bravo (2 pts, -2 NET) vs Charlie (2 pts, -2 NET) play each other in the last match:
	// Winner reaches 4 pts and qualifies outright.
	const bravo = analysis.byTeam.get(2);
	assert.equal(bravo.isClinched, false);
	assert.equal(bravo.isEliminated, false);
	assert.equal(bravo.remainingCount, 1);
	const winCombo = bravo.combinations.find((c) => c.wins === 1 && c.losses === 0);
	assert.ok(winCombo);
	assert.equal(winCombo.guaranteed, true);
	assert.equal(winCombo.finalPoints, 4);

	const lossCombo = bravo.combinations.find((c) => c.wins === 0 && c.losses === 1);
	assert.ok(lossCombo);
	assert.equal(lossCombo.qualifies, false);
});

test("NET points requirement is computed when a team can only catch a rival on equal points", () => {
	const teams = [
		{ id: 1, name: "Alpha" },
		{ id: 2, name: "Bravo" },
		{ id: 3, name: "Charlie" },
		{ id: 4, name: "Delta" },
	];

	// Suppose Alpha has 6 pts (+12 NET, all 3 played), Bravo has 4 pts (+4 NET, all 3 played),
	// Charlie has 2 pts (+1 NET, 2 played) and plays Delta (0 pts, -17 NET, 2 played).
	// Charlie can reach 4 pts with a win over Delta, tying Bravo at 4 pts, and needs NET swing >= +3 to reach +4 NET.
	const standings = [
		{ team_id: 1, team_name: "Alpha", matches_played: 3, wins: 3, draws: 0, points: 6, net_points: 12 },
		{ team_id: 2, team_name: "Bravo", matches_played: 3, wins: 2, draws: 0, points: 4, net_points: 4 },
		{ team_id: 3, team_name: "Charlie", matches_played: 2, wins: 1, draws: 0, points: 2, net_points: 1 },
		{ team_id: 4, team_name: "Delta", matches_played: 2, wins: 0, draws: 0, points: 0, net_points: -17 },
	];
	const matches = [
		{ id: 1, order: 1, category: 1, status: 3, team1: 1, team2: 2, outcome: 1, net_points: 4 },
		{ id: 2, order: 2, category: 1, status: 3, team1: 1, team2: 3, outcome: 1, net_points: 4 },
		{ id: 3, order: 3, category: 1, status: 3, team1: 1, team2: 4, outcome: 1, net_points: 4 },
		{ id: 4, order: 4, category: 1, status: 3, team1: 2, team2: 3, outcome: 1, net_points: 3 },
		{ id: 5, order: 5, category: 1, status: 3, team1: 2, team2: 4, outcome: 1, net_points: 5 },
		{ id: 6, order: 6, category: 1, status: 1, team1: 3, team2: 4, outcome: null, net_points: null },
	];

	const analysis = buildSeasonKnockoutAnalysis({ teams, standings, matches, playerStats: [] });
	const charlie = analysis.byTeam.get(3);
	assert.equal(charlie.isEliminated, false);
	const winCombo = charlie.combinations.find((c) => c.wins === 1);
	assert.equal(winCombo.status, "net_tiebreak");
	assert.equal(winCombo.requiredNetSwing, 3);
	assert.match(winCombo.netRequirementText, /\+3/);
	assert.match(winCombo.netRequirementText, /Bravo/);
});

test("probability algorithm uses player stats when available and falls back cleanly when unavailable", () => {
	const teams = [
		{ id: 1, name: "Titans" },
		{ id: 2, name: "Royals" },
		{ id: 3, name: "Strikers" },
		{ id: 4, name: "Kings" },
		{ id: 5, name: "Warriors" },
		{ id: 6, name: "Falcons" },
	];

	const withoutStats = buildSeasonKnockoutAnalysis({
		teams,
		standings: [],
		matches: [],
		playerStats: [],
	});
	assert.equal(withoutStats.format.spots, 3);
	assert.equal(withoutStats.byTeam.get(1).playerStatsAvailable, false);
	assert.ok(withoutStats.byTeam.get(1).probability >= 45 && withoutStats.byTeam.get(1).probability <= 55);

	// Now provide strong player stats for Team 1
	const playerStats = [
		{ player_id: 101, first_name: "A", last_name: "One", team_id: 1, matches_played: 3, coins_pocketed: 24, coins_fined: 0, strikers_pocketed: 0 },
		{ player_id: 102, first_name: "B", last_name: "Two", team_id: 2, matches_played: 3, coins_pocketed: 6, coins_fined: 4, strikers_pocketed: 3 },
	];
	const withStats = buildSeasonKnockoutAnalysis({
		teams,
		standings: [],
		matches: [],
		playerStats,
	});
	assert.equal(withStats.byTeam.get(1).playerStatsAvailable, true);
	assert.ok(withStats.byTeam.get(1).probability > withStats.byTeam.get(2).probability);
});

test("8-team season uses Qualifier 1, Eliminator, Qualifier 2 & Final (Top 4)", () => {
	const teams = Array.from({ length: 8 }, (_, idx) => ({ id: idx + 1, name: `Team ${idx + 1}` }));
	const analysis = buildSeasonKnockoutAnalysis({ teams, standings: [], matches: [], playerStats: [] });
	assert.equal(analysis.format.format, "full");
	assert.equal(analysis.format.spots, 4);
	assert.equal(analysis.byTeam.get(1).spots, 4);
	assert.ok(analysis.byTeam.get(1).combinations.length > 0);
});

test("predictionsReady stays false until every team plays at least 1 match", () => {
	const teams = [
		{ id: 1, name: "Alpha" },
		{ id: 2, name: "Bravo" },
		{ id: 3, name: "Charlie" },
		{ id: 4, name: "Delta" },
	];

	// Only 1 match played: Alpha & Bravo have played 1, Charlie & Delta have played 0
	const partialMatches = [
		{ id: 1, order: 1, category: 1, status: 3, team1: 1, team2: 2, outcome: 1, net_points: 3 },
		{ id: 2, order: 2, category: 1, status: 1, team1: 3, team2: 4, outcome: null, net_points: null },
		{ id: 3, order: 3, category: 1, status: 1, team1: 1, team2: 3, outcome: null, net_points: null },
		{ id: 4, order: 4, category: 1, status: 1, team1: 2, team2: 4, outcome: null, net_points: null },
		{ id: 5, order: 5, category: 1, status: 1, team1: 1, team2: 4, outcome: null, net_points: null },
		{ id: 6, order: 6, category: 1, status: 1, team1: 2, team2: 3, outcome: null, net_points: null },
	];
	const partial = buildSeasonKnockoutAnalysis({ teams, matches: partialMatches });
	assert.equal(partial.leagueOpen, true);
	assert.equal(partial.teamsPlayedCount, 2);
	assert.equal(partial.totalTeamsCount, 4);
	assert.equal(partial.everyTeamPlayedAtLeastOne, false);
	assert.equal(partial.predictionsReady, false);

	const skipped = buildSeasonKnockoutAnalysis({
		teams,
		matches: partialMatches,
		skipWhenNotReady: true,
	});
	assert.equal(skipped.predictionsReady, false);
	assert.equal(skipped.teamsPlayedCount, 2);
	assert.equal(skipped.totalTeamsCount, 4);
	assert.equal(skipped.byTeam.size, 0);

	// Now Charlie vs Delta is also played -> every team has played >= 1 match
	const readyMatches = partialMatches.map((m) =>
		m.id === 2 ? { ...m, status: 3, outcome: 1, net_points: 2 } : m,
	);
	const ready = buildSeasonKnockoutAnalysis({ teams, matches: readyMatches });
	assert.equal(ready.teamsPlayedCount, 4);
	assert.equal(ready.everyTeamPlayedAtLeastOne, true);
	assert.equal(ready.predictionsReady, true);
	assert.deepEqual(ready.byTeam.get(1).recentForm, ["W"]);
	assert.deepEqual(ready.byTeam.get(2).recentForm, ["L"]);
});

test("past head-to-head and multi-season player history influence fixture & qualification odds", () => {
	const teams = [
		{ id: 1, name: "Alpha" },
		{ id: 2, name: "Bravo" },
		{ id: 3, name: "Charlie" },
		{ id: 4, name: "Delta" },
	];

	// All 4 teams tied at 1 match played, 1 draw, 1 pt, 0 NET so season form is identical
	const matches = [
		{ id: 1, order: 1, category: 1, status: 3, team1: 1, team2: 3, outcome: 3, net_points: 0 },
		{ id: 2, order: 2, category: 1, status: 3, team1: 2, team2: 4, outcome: 3, net_points: 0 },
		{
			id: 3,
			order: 3,
			category: 1,
			status: 1,
			team1: 1,
			team2: 2,
			outcome: null,
			net_points: null,
			head_to_head: {
				matches_played: 5,
				team1_wins: 5,
				team2_wins: 0,
				draws: 0,
				team1_net_points: 20,
				team2_net_points: -20,
			},
		},
		{ id: 4, order: 4, category: 1, status: 1, team1: 3, team2: 4, outcome: null, net_points: null },
		{ id: 5, order: 5, category: 1, status: 1, team1: 1, team2: 4, outcome: null, net_points: null },
		{ id: 6, order: 6, category: 1, status: 1, team1: 2, team2: 3, outcome: null, net_points: null },
	];

	// Roster: Player 101 now plays for Alpha (team 1), even though in Season 1 they played for another team
	const rosterByTeam = new Map([
		[1, [{ id: 101, first_name: "Star", last_name: "Striker" }]],
		[2, [{ id: 202, first_name: "Cold", last_name: "Player" }]],
		[3, []],
		[4, []],
	]);

	const seasonHistoryStats = [
		{
			seasonId: 2,
			seasonName: "Season 2",
			players: [
				{ player_id: 101, first_name: "Star", last_name: "Striker", team_id: 1, matches_played: 1, coins_pocketed: 9, coins_fined: 0, strikers_pocketed: 0 },
				{ player_id: 202, first_name: "Cold", last_name: "Player", team_id: 2, matches_played: 1, coins_pocketed: 2, coins_fined: 3, strikers_pocketed: 2 },
			],
		},
		{
			seasonId: 1,
			seasonName: "Season 1",
			players: [
				// Played for team 4 in Season 1, transferred to team 1 in Season 2!
				{ player_id: 101, first_name: "Star", last_name: "Striker", team_id: 4, matches_played: 5, coins_pocketed: 42, coins_fined: 2, strikers_pocketed: 0 },
				{ player_id: 202, first_name: "Cold", last_name: "Player", team_id: 2, matches_played: 5, coins_pocketed: 12, coins_fined: 10, strikers_pocketed: 4 },
			],
		},
	];

	const analysis = buildSeasonKnockoutAnalysis({
		teams,
		matches,
		rosterByTeam,
		seasonHistoryStats,
		currentSeasonId: 2,
	});

	assert.equal(analysis.predictionsReady, true);
	const alpha = analysis.byTeam.get(1);
	const bravo = analysis.byTeam.get(2);

	// Alpha dominates H2H vs Bravo + has stronger multi-season player stats
	const alphaVsBravo = alpha.remainingFixtures.find((f) => f.opponentId === 2);
	assert.ok(alphaVsBravo.h2h);
	assert.equal(alphaVsBravo.h2h.label, "H2H 5–0");
	assert.ok(alphaVsBravo.winPercent > 65, `Expected Alpha >65% vs Bravo, got ${alphaVsBravo.winPercent}%`);
	assert.ok(alpha.probability > bravo.probability);
	assert.equal(alpha.h2hSummary.hasHistory, true);
	assert.equal(alpha.h2hSummary.wins, 5);
	assert.equal(alpha.playerStatsSeasonsCount, 2);

	// Player 101's multi-season history should attach to Alpha (team 1) with both Season 2 and Season 1 entries
	const starPlayer = alpha.teamPlayerStats.players.find((p) => p.playerId === 101);
	assert.ok(starPlayer);
	assert.equal(starPlayer.seasons.length, 2);
	assert.equal(starPlayer.seasons[0].seasonName, "Season 2");
	assert.equal(starPlayer.seasons[1].seasonName, "Season 1");
});

test("buildSeasonKnockoutAnalysis accounts for opponent points gained from target team's own losses", () => {
	// 4 teams -> top 2 qualify for Final.
	// T1: 4 pts (2 played), T2: 4 pts (2 played), T3: 2 pts (2 played), T4: 0 pts (2 played).
	// Remaining matches: T1 vs T3, T2 vs T4.
	// If T1 loses to T3, T3 jumps to 4 pts (tying T1!), and T2 already has 4 pts (>= 4).
	// Therefore T1 has NOT clinched top 2 on points alone (T2 and T3 can both finish >= 4 pts).
	const teams = [
		{ id: 1, name: "Alpha" },
		{ id: 2, name: "Beta" },
		{ id: 3, name: "Gamma" },
		{ id: 4, name: "Delta" },
	];
	const standings = [
		{ team_id: 1, team_name: "Alpha", matches_played: 2, wins: 2, losses: 0, draws: 0, points: 4, net_points: 6 },
		{ team_id: 2, team_name: "Beta", matches_played: 2, wins: 2, losses: 0, draws: 0, points: 4, net_points: 5 },
		{ team_id: 3, team_name: "Gamma", matches_played: 2, wins: 1, losses: 1, draws: 0, points: 2, net_points: 1 },
		{ team_id: 4, team_name: "Delta", matches_played: 2, wins: 0, losses: 2, draws: 0, points: 0, net_points: -12 },
	];
	const matches = [
		{ id: 101, order: 5, team1: 1, team2: 3, category: 1, status: 1, outcome: null, net_points: null },
		{ id: 102, order: 6, team1: 2, team2: 4, category: 1, status: 1, outcome: null, net_points: null },
	];

	const analysis = buildSeasonKnockoutAnalysis({ teams, matches, standings, playerStats: [] });
	const alpha = analysis.byTeam.get(1);
	assert.ok(alpha);
	assert.equal(alpha.isClinched, false, "Alpha must NOT be clinched because losing to Gamma puts Gamma on 4 pts");

	// The 0W-0D-1L combo leaves Alpha at 4 pts while Gamma reaches 4 pts and Beta is >= 4 pts,
	// so 0W-0D-1L is NOT guaranteed outright on points.
	const lossCombo = alpha.combinations.find((c) => c.wins === 0 && c.draws === 0 && c.losses === 1);
	assert.ok(lossCombo);
	assert.equal(lossCombo.guaranteed, false);
	assert.equal(lossCombo.qualifies, true);

	// The 1W-0D-0L combo puts Alpha at 6 pts; only Beta can reach 6 pts -> guaranteed top 2.
	const winCombo = alpha.combinations.find((c) => c.wins === 1 && c.draws === 0 && c.losses === 0);
	assert.ok(winCombo);
	assert.equal(winCombo.guaranteed, true);
});

test("buildSeasonKnockoutAnalysis still marks a genuinely clinched team as clinched when losing to bottom rival", () => {
	// 4 teams -> top 2 qualify for Final.
	// T1: 6 pts, T2: 4 pts, T3: 2 pts, T4: 0 pts.
	// Remaining match: T1 vs T4 (T4 can reach at most 2 pts; T3 has no matches left and stays at 2 pts).
	// Even if T1 loses to T4, only T2 (4 pts) is below 6, so 0 rivals can reach 6 pts -> T1 IS clinched!
	const teams = [
		{ id: 1, name: "Alpha" },
		{ id: 2, name: "Beta" },
		{ id: 3, name: "Gamma" },
		{ id: 4, name: "Delta" },
	];
	const standings = [
		{ team_id: 1, team_name: "Alpha", matches_played: 3, wins: 3, losses: 0, draws: 0, points: 6, net_points: 10 },
		{ team_id: 2, team_name: "Beta", matches_played: 4, wins: 2, losses: 2, draws: 0, points: 4, net_points: 2 },
		{ team_id: 3, team_name: "Gamma", matches_played: 4, wins: 1, losses: 3, draws: 0, points: 2, net_points: -4 },
		{ team_id: 4, team_name: "Delta", matches_played: 3, wins: 0, losses: 3, draws: 0, points: 0, net_points: -8 },
	];
	const matches = [
		{ id: 201, order: 7, team1: 1, team2: 4, category: 1, status: 1, outcome: null, net_points: null },
	];

	const analysis = buildSeasonKnockoutAnalysis({ teams, matches, standings, playerStats: [] });
	const alpha = analysis.byTeam.get(1);
	assert.ok(alpha);
	assert.equal(alpha.isClinched, true);
	assert.equal(alpha.probability, 100);
});

test("sortStandings respects headToHeadWins fallback when per-match winsVs maps are empty", () => {
	// T2 and T3 are tied on points (4) and netPoints (2), but T3 has headToHeadWins: 1 vs T2's 0.
	const records = new Map([
		[1, { teamId: 1, points: 6, netPoints: 10, headToHeadWins: 0, goldenStrikeWins: 0, winsVs: new Map() }],
		[2, { teamId: 2, points: 4, netPoints: 2, headToHeadWins: 0, goldenStrikeWins: 0, winsVs: new Map() }],
		[3, { teamId: 3, points: 4, netPoints: 2, headToHeadWins: 1, goldenStrikeWins: 0, winsVs: new Map() }],
		[4, { teamId: 4, points: 0, netPoints: -14, headToHeadWins: 0, goldenStrikeWins: 0, winsVs: new Map() }],
	]);

	const ranked = sortStandings(records);
	assert.deepEqual(
		ranked.map((r) => r.teamId),
		[1, 3, 2, 4],
	);
});

