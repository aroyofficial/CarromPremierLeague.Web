import { test } from "node:test";
import assert from "node:assert/strict";
import {
	applyQueenCoin,
	broadcastFormatLabel,
	countedQueenTeam,
	heroQueenClause,
	leagueBoardSentence,
	leagueFormatLabel,
	leagueQueenSentence,
	leagueTieSentence,
	leagueWinnerSentence,
	matchCreateRule,
	rulesCardText,
} from "./queenRules.js";

const off = { regulation_minutes: 12, extra_minutes: 5, league_queen: false, queen_needs_cover: true };
const covered = { regulation_minutes: 12, extra_minutes: 5, league_queen: true, queen_needs_cover: true };
const open = { regulation_minutes: 12, extra_minutes: 5, league_queen: true, queen_needs_cover: false };

test("a league with the Queen off keeps the nine-and-nine board", () => {
	assert.match(leagueBoardSentence(off), /9 white coins and 9 black coins/);
	assert.doesNotMatch(leagueBoardSentence(off), /Queen at the centre/);
	assert.match(leagueQueenSentence(off), /stays off the board/);
	assert.equal(leagueFormatLabel(off), "12 min regulation");
	assert.equal(broadcastFormatLabel(1, off), "12 min Regulation");
	assert.equal(heroQueenClause(off), "");
	assert.equal(rulesCardText(off), "12-minute games and Golden Strike");
	assert.doesNotMatch(leagueTieSentence(off, 5), /Queen/);
	assert.doesNotMatch(leagueWinnerSentence(off), /Queen/);
});

test("a covered Queen is on the board and counts only after it is covered", () => {
	assert.match(leagueBoardSentence(covered), /Queen at the centre/);
	assert.match(leagueQueenSentence(covered), /covered by another coin before it counts/);
	assert.match(leagueWinnerSentence(covered), /covered Queen counts/);
	assert.match(leagueTieSentence(covered, 5), /neither team has a covered Queen/);
	assert.equal(leagueFormatLabel(covered), "12 min regulation · Queen must be covered");
	assert.equal(broadcastFormatLabel(1, covered), "12 min Regulation · Queen covered");
	assert.match(rulesCardText(covered), /covered Queen/);
	assert.match(heroQueenClause(covered), /must be covered/);
	assert.match(matchCreateRule(covered, 1), /must be covered/);
	assert.match(matchCreateRule(covered, 3), /does not apply/);
});

test("a Queen without a cover counts as soon as it is pocketed", () => {
	assert.match(leagueQueenSentence(open), /no cover is required/);
	assert.match(leagueWinnerSentence(open), /team that pocketed it/);
	assert.match(leagueTieSentence(open, 5), /neither team has pocketed the Queen/);
	assert.equal(broadcastFormatLabel(1, open), "12 min Regulation · Queen");
	assert.match(rulesCardText(open), /Queen in play/);
});

test("the cover switch does nothing while the league Queen is off", () => {
	assert.match(leagueQueenSentence(off), /stays off the board/);
	assert.equal(broadcastFormatLabel(1, off), "12 min Regulation");
});

test("a covered Queen adds one coin only after it is covered, and only in a league match", () => {
	assert.equal(countedQueenTeam(covered, 1, 20, false), null);
	assert.equal(countedQueenTeam(covered, 1, 20, true), 20);
	assert.equal(countedQueenTeam(open, 1, 20, false), 20);
	assert.equal(countedQueenTeam(covered, 2, 20, true), null);
	assert.equal(countedQueenTeam(off, 1, 20, true), null);
	assert.deepEqual(applyQueenCoin(9, 8, 10, 20, 10), { team1: 10, team2: 8 });
	assert.deepEqual(applyQueenCoin(5, 5, 10, 20, null), { team1: 5, team2: 5 });
});

test("Golden Strike and knockout clocks do not pick up the league Queen", () => {
	assert.equal(broadcastFormatLabel(7, covered), "Golden Strike · Sudden Death");
	assert.equal(broadcastFormatLabel(2, covered), "12 min + 5 min Extra Time");
	assert.match(matchCreateRule(covered, 7), /No cover is required/);
});
