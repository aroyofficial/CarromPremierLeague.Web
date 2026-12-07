import { regulationMinuteLabel } from "./regulationTime.js";

export function queenInLeague(settings) {
	return Boolean(settings?.league_queen);
}

export function queenCoverRequired(settings) {
	return queenInLeague(settings) && Boolean(settings?.queen_needs_cover);
}

function wholeMinutes(value, fallback) {
	const count = Number(value);
	return Number.isFinite(count) && count > 0 ? count : fallback;
}

export function leagueQueenSentence(settings) {
	if (!queenInLeague(settings)) return "The Queen stays off the board during league regulation.";
	if (queenCoverRequired(settings)) {
		return "The Queen is in play during league regulation. A pocketed Queen has to be covered by another coin before it counts.";
	}
	return "The Queen is in play during league regulation. Pocketing the Queen counts at once, and no cover is required.";
}

export function leagueBoardSentence(settings) {
	if (!queenInLeague(settings)) return "The board has 9 white coins and 9 black coins.";
	return "The board has 9 white coins, 9 black coins, and the Queen at the centre.";
}

export function leagueWinnerSentence(settings) {
	if (!queenInLeague(settings)) {
		return "The team with more coins pocketed wins the match and receives 2 points. An equal score is a tie.";
	}
	if (queenCoverRequired(settings)) {
		return "The team with more coins pocketed wins the match and receives 2 points. A covered Queen counts for the team that covered it. An equal score is a tie.";
	}
	return "The team with more coins pocketed wins the match and receives 2 points. The Queen counts for the team that pocketed it. An equal score is a tie.";
}

export function leagueTieSentence(settings, extraMinutes) {
	const extra = wholeMinutes(extraMinutes, 5);
	const rest = `Each team receives 1 point. A final or eliminator that is still tied after ${extra} extra minutes is decided by Golden Strike, so those matches do not share the point.`;
	if (!queenInLeague(settings)) {
		return `A league tie is awarded when regulation time ends with the same number of white and black coins left. ${rest}`;
	}
	if (queenCoverRequired(settings)) {
		return `A league tie is awarded when regulation time ends with the same number of white and black coins left, and neither team has a covered Queen. ${rest}`;
	}
	return `A league tie is awarded when regulation time ends with the same number of white and black coins left, and neither team has pocketed the Queen. ${rest}`;
}

export function goldenStrikeQueenNote() {
	return "A Golden Strike is separate from a league match. It uses one Queen, and no cover is required even when league matches require a cover.";
}

export function rulesCardText(settings) {
	const length = regulationMinuteLabel(settings?.regulation_minutes);
	if (!queenInLeague(settings)) return `${length} games and Golden Strike`;
	if (queenCoverRequired(settings)) return `${length} games, a covered Queen, and Golden Strike`;
	return `${length} games, the Queen in play, and Golden Strike`;
}

export function heroQueenClause(settings) {
	if (!queenInLeague(settings)) return "";
	if (queenCoverRequired(settings)) return " The Queen is in play and must be covered.";
	return " The Queen is in play, and no cover is required.";
}

export function leagueFormatLabel(settings) {
	const clock = `${wholeMinutes(settings?.regulation_minutes, 15)} min regulation`;
	if (!queenInLeague(settings)) return clock;
	if (queenCoverRequired(settings)) return `${clock} · Queen must be covered`;
	return `${clock} · Queen, no cover`;
}

export function knockoutFormatLabel(settings) {
	const minutes = wholeMinutes(settings?.regulation_minutes, 15);
	const extra = wholeMinutes(settings?.extra_minutes, 5);
	return `${minutes} min + ${extra} min if tied`;
}

export function broadcastFormatLabel(category, clock = {}) {
	const reg = wholeMinutes(clock?.regulation_minutes, 15);
	const extra = wholeMinutes(clock?.extra_minutes, 5);
	if (category === 7) return "Golden Strike · Sudden Death";
	if (category === 1) {
		const base = `${reg} min Regulation`;
		if (!queenInLeague(clock)) return base;
		if (queenCoverRequired(clock)) return `${base} · Queen covered`;
		return `${base} · Queen`;
	}
	return `${reg} min + ${extra} min Extra Time`;
}

export function countedQueenTeam(settings, category, queenTeamId, covered) {
	const teamId = Number(queenTeamId);
	if (category !== 1 || !queenInLeague(settings) || !Number.isFinite(teamId) || teamId <= 0) return null;
	if (queenCoverRequired(settings) && !covered) return null;
	return teamId;
}

export function applyQueenCoin(team1Score, team2Score, team1Id, team2Id, queenTeamId) {
	const queen = Number(queenTeamId);
	return {
		team1: team1Score + (queen === Number(team1Id) ? 1 : 0),
		team2: team2Score + (queen === Number(team2Id) ? 1 : 0),
	};
}

export function matchCreateRule(settings, category) {
	if (category === 7) {
		return "Golden Strike: record the winner. It does not use the match clock. No cover is required.";
	}
	if (category === 1) return `League: ${leagueFormatLabel(settings)}. ${leagueQueenSentence(settings)}`;
	const queen = queenInLeague(settings) ? " The league Queen setting does not apply." : "";
	return `Knockout: ${knockoutFormatLabel(settings)}, then Golden Strike.${queen}`;
}
