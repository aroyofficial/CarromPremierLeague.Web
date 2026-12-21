export const PLAYERS_PER_MATCH = 2;

const playerId = (player) => player?.player_id ?? player?.id;

// The season roster of one team in a fixture, as { team_id, players }.
// `players` entries may be roster rows (player_id) or player rows (id).
export function lineupChoices(teams, savedLineup) {
	const saved = new Map(
		(savedLineup?.teams || []).map((team) => [team.team_id, new Set(team.player_ids || [])]),
	);
	return (teams || []).map((team) => {
		const players = team?.players || [];
		const needsSelection = players.length > PLAYERS_PER_MATCH;
		const savedIds = saved.get(team.team_id);
		const validSaved =
			needsSelection &&
			savedIds &&
			savedIds.size === PLAYERS_PER_MATCH &&
			[...savedIds].every((id) => players.some((player) => playerId(player) === id));
		return {
			team_id: team.team_id,
			team_name: team.team_name || "",
			players,
			needsSelection,
			confirmed: Boolean(validSaved),
			selected: validSaved
				? [...savedIds]
				: needsSelection
					? []
					: players.map(playerId).filter((id) => id != null),
		};
	});
}

export function needsLineupConfirmation(choices) {
	return (choices || []).some((choice) => choice.needsSelection && !choice.confirmed);
}

export function lineupReady(choices) {
	return (choices || []).every(
		(choice) =>
			choice.players.length >= PLAYERS_PER_MATCH &&
			(!choice.needsSelection || choice.selected?.length === PLAYERS_PER_MATCH),
	);
}

export function lineupPayload(choices) {
	return (choices || []).map((choice) => ({
		team_id: choice.team_id,
		player_ids: [...(choice.selected || [])],
	}));
}

// The players who take the field: the confirmed two where a lineup was
// saved, otherwise everyone rostered (matches played before lineups existed).
export function playingPlayers(team, savedLineup) {
	const players = team?.players || [];
	if (!savedLineup?.teams?.length) return players;
	const saved = savedLineup.teams.find((entry) => entry.team_id === team.team_id);
	if (!saved?.player_ids?.length) return players;
	const ids = new Set(saved.player_ids);
	const picked = players.filter((player) => ids.has(playerId(player)));
	return picked.length ? picked : players;
}
