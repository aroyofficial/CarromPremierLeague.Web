export const PLAYERS_PER_MATCH = 2;

export function unassignedPlayers(players, rosters) {
	const taken = new Set((rosters || []).map((row) => row.player_id));
	return (players || []).filter((player) => player && !taken.has(player.id));
}

// A season roster has no upper limit: every season team can take another
// player. The two who actually play a match are picked before that match.
export function teamsWithRoom(teams) {
	return [...(teams || [])];
}
