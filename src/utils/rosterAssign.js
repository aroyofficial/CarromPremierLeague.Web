export const TEAM_PLACES = 2;

export function unassignedPlayers(players, rosters) {
	const taken = new Set((rosters || []).map((row) => row.player_id));
	return (players || []).filter((player) => player && !taken.has(player.id));
}

export function teamsWithRoom(teams, rosters, places = TEAM_PLACES) {
	const counts = new Map();
	for (const row of rosters || []) {
		counts.set(row.team_id, (counts.get(row.team_id) || 0) + 1);
	}
	return (teams || []).filter((team) => (counts.get(team.team_id) || 0) < places);
}
