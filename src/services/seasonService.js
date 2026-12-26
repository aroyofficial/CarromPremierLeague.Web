import api from "./api";

export const seasonService = {
	async getAll() {
		return await api.get("seasons");
	},

	async getById(id) {
		return await api.get(`seasons/${id}`);
	},

	async getTeams(seasonId) {
		return await api.get(`seasons/${seasonId}/teams`);
	},

	async getLeagueTable(seasonId) {
		return await api.get(`seasons/${seasonId}/league-table`);
	},

	async getSchedule(seasonId) {
		return await api.get(`seasons/${seasonId}/schedule`);
	},
};
