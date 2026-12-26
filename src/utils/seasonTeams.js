export function resolveSeasonTeams(seasonTeams, allTeams) {
	const links = Array.isArray(seasonTeams) ? seasonTeams : [];
	const byId = new Map(
		(Array.isArray(allTeams) ? allTeams : []).map((team) => [Number(team.id), team]),
	);

	return links.map((link) => {
		const id = Number(link.team_id);
		const full = byId.get(id);
		if (full) {
			return {
				...full,
				name: full.name || link.team_name || "",
				logo_url: full.logo_url ?? link.logo_url ?? null,
			};
		}
		return {
			id,
			name: link.team_name || "",
			slogan: "",
			logo_url: link.logo_url ?? null,
		};
	});
}
