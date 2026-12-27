import { MatchCategory, MatchOutcome, MatchStatus, TossOutcome } from "./constants.js";
import { broadcastFormatLabel } from "./queenRules.js";

// Mirrors the scoring the public schedule uses, so a widget shows the same numbers as the site.
export const COINS_PER_COLOR = 9;

const statusId = (name) => MatchStatus.find((status) => status.name === name)?.id;

export const fineCoins = (player) => {
	const split = (player.single_fines || 0) + 2 * (player.double_fines || 0);
	return split || player.coins_fined || 0;
};

/** The scoreboard names a player by their first name, so the strip stays readable. */
export const firstName = (player) => {
	const name = typeof player === "string" ? player : player?.name;
	return String(name || "").trim().split(/\s+/)[0] || "";
};

/** Single fines and double fines added up for a whole side, shown once. */
export const sideFines = (players = []) => players.reduce((sum, player) => sum + fineCoins(player), 0);

export const tallyTeam = (players = []) =>
	players.reduce(
		(sum, player) => {
			sum.coins += player.coins_pocketed || 0;
			sum.opponent += player.opponent_coins_pocketed || 0;
			sum.fines += fineCoins(player);
			sum.strikers += player.strikers_pocketed || 0;
			return sum;
		},
		{ coins: 0, opponent: 0, fines: 0, strikers: 0 },
	);

// Own coins of this colour count less any fine owed; coins the other side pocketed count for this side.
export const teamScore = (own, other) => Math.max(0, own.coins - own.fines) + (other.opponent || 0);

export const scorecardTotals = (players = {}) => {
	const home = tallyTeam(players.team1 || []);
	const away = tallyTeam(players.team2 || []);
	return { team1: teamScore(home, away), team2: teamScore(away, home) };
};

export const isLive = (match) => match?.status === statusId("In Progress");
export const isPlayed = (match) => match?.status === statusId("Played");
export const hasToss = (match) =>
	match?.toss_outcome === TossOutcome.Team1Won || match?.toss_outcome === TossOutcome.Team2Won;
export const isReady = (match) => match?.status === statusId("Scheduled") && Boolean(match?.ready_at);
/** A finished match stays on the stream until an operator marks it complete (`concluded_at` set). */
export const isConcluded = (match) => isPlayed(match) && Boolean(match?.concluded_at);
/** `concluded_at === null` means the API tracks completion and this result is still on screen. */
export const awaitsCompletion = (match) => isPlayed(match) && match?.concluded_at === null;

/** Exact stage in the matchday workflow: scheduled -> ready -> toss_done -> live -> played. */
export const matchStage = (match) => {
	if (isPlayed(match)) return "played";
	if (isLive(match)) return "live";
	if (match?.status === statusId("Scheduled") && hasToss(match)) return "toss_done";
	if (isReady(match)) return "ready";
	return "scheduled";
};

export const MATCH_STAGE_META = Object.freeze({
	scheduled: { label: "Scheduled", tag: "info" },
	ready: { label: "Ready", tag: "primary" },
	toss_done: { label: "Toss done", tag: "warning" },
	live: { label: "In Progress", tag: "danger" },
	played: { label: "Played", tag: "success" },
});

export const statusLabel = (match) => {
	if (isLive(match)) return "Live";
	if (isPlayed(match)) return "Final";
	if (isReady(match) || hasToss(match)) return "Ready";
	return "Upcoming";
};

export const categoryName = (category) => MatchCategory.find((item) => item.id === category)?.name || "Match";

export const matchLabel = (match) => {
	const name = categoryName(match?.category);
	const num = match?.order ?? match?.match_order;
	if (num == null) return name;
	return name === "League" ? `Match ${num}` : `${name} · Match ${num}`;
};

export const matchFormatLabel = (category, clock = {}) => broadcastFormatLabel(category, clock);

export const teamInitials = (name) => {
	const cleaned = String(name || "").trim();
	if (!cleaned || cleaned.toUpperCase() === "TBD") return "TB";
	const parts = cleaned.split(/\s+/).filter(Boolean);
	if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
	return cleaned.slice(0, 2).toUpperCase();
};

export const coinPips = (score, total = COINS_PER_COLOR) => {
	const filled = Math.max(0, Math.min(total, Number(score) || 0));
	return Array.from({ length: total }, (_, idx) => idx < filled);
};

export const winnerTeam = (match) => {
	if (match?.outcome === MatchOutcome.Team1Won) return match.team1;
	if (match?.outcome === MatchOutcome.Team2Won) return match.team2;
	return null;
};

const teamSide = (match, side) => {
	const value = match?.[side];
	const idKey = `${side}_id`;
	const nameKey = `${side}_name`;
	if (value && typeof value === "object") {
		return { id: value.id ?? match?.[idKey] ?? null, name: String(value.name || match?.[nameKey] || "").trim() };
	}
	if (typeof value === "number") {
		return { id: value, name: String(match?.[nameKey] || "").trim() };
	}
	return { id: match?.[idKey] ?? null, name: String(match?.[nameKey] || "").trim() };
};

const sameTeam = (left, right) => left != null && right != null && Number(left) === Number(right);

const winningSide = (match) => {
	if (match?.outcome === MatchOutcome.Team1Won) return teamSide(match, "team1");
	if (match?.outcome === MatchOutcome.Team2Won) return teamSide(match, "team2");
	const winnerId = match?.winner_team_id;
	if (winnerId == null) return null;
	const home = teamSide(match, "team1");
	const away = teamSide(match, "team2");
	if (sameTeam(home.id, winnerId)) return home;
	if (sameTeam(away.id, winnerId)) return away;
	return null;
};

// A surrender is stored as a win for the other team with 0 net coins. The caption must not read as a coin margin.
const surrenderSentence = (match) => {
	if (match?.surrendered_by == null) return "";
	const home = teamSide(match, "team1");
	const away = teamSide(match, "team2");
	let giver = null;
	let receiver = null;
	if (sameTeam(home.id, match.surrendered_by)) {
		giver = home;
		receiver = away;
	} else if (sameTeam(away.id, match.surrendered_by)) {
		giver = away;
		receiver = home;
	} else {
		receiver = winningSide(match);
	}
	const giverName = giver?.name || "One team";
	const receiverName = receiver?.name || "The other team";
	const category = match?.category != null ? Number(match.category) : 1;
	if (category === 2) {
		return `${giverName} surrendered. ${receiverName} wins the Final.`;
	}
	if (category !== 1) {
		return `${giverName} surrendered. ${receiverName} wins the match.`;
	}
	return `${giverName} surrendered. ${receiverName} is awarded 2 points.`;
};

export const resultLine = (match) => {
	if (!match) return "";
	const surrendered = surrenderSentence(match);
	if (surrendered) return surrendered;
	const side = winningSide(match);
	const legacy = winnerTeam(match);
	const winnerName = side?.name || (legacy && typeof legacy === "object" ? String(legacy.name || "").trim() : "");
	if (!winnerName) {
		const decided =
			match.outcome === MatchOutcome.Team1Won ||
			match.outcome === MatchOutcome.Team2Won ||
			match.winner_team_id != null;
		if (!decided) {
			if (!isPlayed(match)) return "";
			// A finished match with no winner is a tie; a knockout tie was not taken to a Golden Strike.
			if (match.category === 1) return "Match tied";
			return "Tied · no winner decided";
		}
	}
	const name = winnerName || "Winner";
	if (match.golden_strike) return `${name} won via Golden Strike`;
	if (match.net_points != null) return `${name} won by ${match.net_points} coins`;
	return `${name} won`;
};

export const tossWinnerSide = (match) => {
	if (match?.toss_outcome === TossOutcome.Team1Won) return "team1";
	if (match?.toss_outcome === TossOutcome.Team2Won) return "team2";
	return null;
};

export const tossLine = (match) => {
	if (match?.toss_outcome === TossOutcome.Team1Won && match.team1) return `${match.team1.name} won the toss`;
	if (match?.toss_outcome === TossOutcome.Team2Won && match.team2) return `${match.team2.name} won the toss`;
	return "Toss not decided yet";
};

// A window of fixtures around the first match that is not finished yet, so the widget always shows what is next.
export const fixtureWindow = (matches = [], size = 10) => {
	if (matches.length <= size) return matches;
	const firstOpen = matches.findIndex((match) => !isPlayed(match));
	const anchor = firstOpen === -1 ? matches.length - 1 : firstOpen;
	const start = Math.min(Math.max(0, anchor - 3), matches.length - size);
	return matches.slice(start, start + size);
};

const STAT_KEYS = [
	"coins_pocketed",
	"opponent_coins_pocketed",
	"single_fines",
	"double_fines",
	"strikers_pocketed",
	"coins_fined",
	"shots_taken",
];

const patchPlayersMap = (players, byPlayer) => {
	if (!players || typeof players !== "object") return { players, changed: false };
	let changed = false;
	const next = { ...players };
	for (const side of ["team1", "team2"]) {
		const rows = Array.isArray(players[side]) ? players[side] : null;
		if (!rows) continue;
		let sideChanged = false;
		const updatedRows = rows.map((player) => {
			const stat = byPlayer.get(Number(player.player_id));
			if (!stat) return player;
			sideChanged = true;
			const merged = { ...player };
			for (const key of STAT_KEYS) {
				if (key in stat) merged[key] = Number(stat[key] || 0);
			}
			return merged;
		});
		if (sideChanged) {
			next[side] = updatedRows;
			changed = true;
		}
	}
	return { players: changed ? next : players, changed };
};

// Applies a pushed live scorecard update directly to the current widget snapshot so scores change with zero extra round-trip.
export const patchSnapshotMatchStats = (snapshot, matchId, stats) => {
	if (!snapshot || matchId == null || !Array.isArray(stats) || !stats.length) {
		return { snapshot, patched: false };
	}
	const targetId = Number(matchId);
	const byPlayer = new Map(stats.map((row) => [Number(row.player_id), row]));
	let patched = false;
	const next = { ...snapshot };

	if (Number(snapshot.match?.id) === targetId && snapshot.players) {
		const result = patchPlayersMap(snapshot.players, byPlayer);
		if (result.changed) {
			next.players = result.players;
			patched = true;
		}
	}

	for (const slot of ["active_match", "pinned_match", "last_completed_match", "next_scheduled_match"]) {
		const bundle = snapshot[slot];
		if (!bundle || Number(bundle.match?.id) !== targetId || !bundle.players) continue;
		const result = patchPlayersMap(bundle.players, byPlayer);
		if (result.changed) {
			next[slot] = { ...bundle, players: result.players };
			patched = true;
		}
	}

	return { snapshot: patched ? next : snapshot, patched };
};
