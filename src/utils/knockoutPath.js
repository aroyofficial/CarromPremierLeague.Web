/**
 * Knockout qualification path analyzer and probability model for the Teams page.
 *
 * Bracket rules by total season team count (N):
 * - N < 2: No knockout stage.
 * - 2 <= N <= 4: Top 2 qualify. Direct Final between #1 and #2.
 * - 5 <= N <= 7: Top 3 qualify. #1 goes directly to the Final; #2 vs #3 play the Eliminator,
 *   and the Eliminator winner plays #1 in the Final.
 * - N >= 8: Top 4 qualify. Qualifier 1 between #1 and #2 (winner to Final), Eliminator between
 *   #3 and #4, and Qualifier 2 between Loser of Qualifier 1 and Winner of Eliminator (winner to Final).
 */

export const LEAGUE_CATEGORY_ID = 1;
export const SCHEDULED_STATUS_ID = 1;
export const IN_PROGRESS_STATUS_ID = 2;
export const PLAYED_STATUS_ID = 3;

export const TEAM1_WIN_OUTCOME = 1;
export const TEAM2_WIN_OUTCOME = 2;
export const DRAW_OUTCOME = 3;

export const MAX_COIN_MARGIN = 10;
export const WIN_POINTS = 2;
export const DRAW_POINTS = 1;

/**
 * Determine the season's knockout bracket structure from the total number of teams in the season.
 */
export function describeKnockoutFormat(teamCount) {
	const count = Math.max(0, Number(teamCount) || 0);
	if (count < 2) {
		return {
			format: "none",
			teamCount: count,
			spots: 0,
			title: "Knockout stage unavailable",
			summary: "At least 2 teams are required in a season to schedule a knockout stage.",
			steps: [],
			tiers: [],
		};
	}

	if (count <= 4) {
		return {
			format: "final",
			teamCount: count,
			spots: 2,
			title: "Direct Final (Top 2 Qualify)",
			summary: `With ${count} teams in the season, the top 2 teams on the points table advance directly to the Final (#1 vs #2).`,
			steps: [
				{
					stage: "Final",
					matchup: "#1 vs #2",
					detail: "The top two league finishers play directly for the championship title.",
				},
			],
			tiers: [
				{ label: "Final (#1–#2)", maxRank: 2, role: "Direct Finalist" },
			],
		};
	}

	if (count < 8) {
		return {
			format: "eliminator",
			teamCount: count,
			spots: 3,
			title: "Eliminator + Final (Top 3 Qualify)",
			summary: `With ${count} teams in the season (more than 4 and fewer than 8), the top 3 teams qualify: #1 advances straight to the Final, while #2 and #3 play the Eliminator.`,
			steps: [
				{
					stage: "Eliminator",
					matchup: "#2 vs #3",
					detail: "2nd and 3rd place face off in a knockout Eliminator.",
				},
				{
					stage: "Final",
					matchup: "#1 vs Eliminator Winner",
					detail: "1st place advances directly to the Final to face the Eliminator winner.",
				},
			],
			tiers: [
				{ label: "Direct Final (#1)", maxRank: 1, role: "Direct Finalist (#1)" },
				{ label: "Eliminator (#2–#3)", maxRank: 3, role: "Eliminator Berth (#2–#3)" },
			],
		};
	}

	return {
		format: "full",
		teamCount: count,
		spots: 4,
		title: "Qualifier 1, Eliminator, Qualifier 2 & Final (Top 4 Qualify)",
		summary: `With ${count} teams in the season (8 or more), the top 4 teams qualify for the playoffs with double-chance protection for the top two seeds.`,
		steps: [
			{
				stage: "Qualifier 1",
				matchup: "#1 vs #2",
				detail: "Winner advances directly to the Final; loser gets a second chance in Qualifier 2.",
			},
			{
				stage: "Eliminator",
				matchup: "#3 vs #4",
				detail: "Winner advances to Qualifier 2; loser is eliminated.",
			},
			{
				stage: "Qualifier 2",
				matchup: "Qualifier 1 Loser vs Eliminator Winner",
				detail: "Winner claims the second spot in the Final.",
			},
			{
				stage: "Final",
				matchup: "Qualifier 1 Winner vs Qualifier 2 Winner",
				detail: "Decides the season champion.",
			},
		],
		tiers: [
			{ label: "Qualifier 1 (#1–#2)", maxRank: 2, role: "Qualifier 1 Berth (#1–#2)" },
			{ label: "Eliminator (#3–#4)", maxRank: 4, role: "Eliminator Berth (#3–#4)" },
		],
	};
}

/**
 * Check whether the league stage still has unplayed matches (so the knockout info icon should be shown).
 */
export function isLeagueStageOpen(matches = [], seasonStatus = null) {
	// SeasonStatus.FINISHED === 3
	if (Number(seasonStatus) === 3) return false;
	const list = Array.isArray(matches) ? matches : [];
	const leagueMatches = list.filter((m) => Number(m?.category ?? LEAGUE_CATEGORY_ID) === LEAGUE_CATEGORY_ID);
	// If no league matches have been scheduled yet, the league stage has not completed.
	if (leagueMatches.length === 0) return true;
	return leagueMatches.some((m) => Number(m?.status) !== PLAYED_STATUS_ID);
}

function normalizeTeamIds(standings = [], matches = [], explicitTeamIds = []) {
	const ids = new Set();
	for (const id of explicitTeamIds || []) {
		const n = Number(id);
		if (Number.isFinite(n) && n > 0) ids.add(n);
	}
	for (const row of standings || []) {
		const n = Number(row?.team_id ?? row?.TeamId ?? row?.id);
		if (Number.isFinite(n) && n > 0) ids.add(n);
	}
	for (const m of matches || []) {
		if (Number(m?.category ?? LEAGUE_CATEGORY_ID) !== LEAGUE_CATEGORY_ID) continue;
		const t1 = Number(m?.team1_id ?? m?.team1 ?? m?.Team1);
		const t2 = Number(m?.team2_id ?? m?.team2 ?? m?.Team2);
		if (Number.isFinite(t1) && t1 > 0) ids.add(t1);
		if (Number.isFinite(t2) && t2 > 0) ids.add(t2);
	}
	return [...ids];
}

function buildTeamNameMap(standings = [], matches = [], teams = []) {
	const map = new Map();
	for (const t of teams || []) {
		const id = Number(t?.id ?? t?.team_id);
		if (Number.isFinite(id) && id > 0 && t?.name) map.set(id, String(t.name));
	}
	for (const row of standings || []) {
		const id = Number(row?.team_id ?? row?.TeamId ?? row?.id);
		const name = row?.team_name ?? row?.TeamName ?? row?.name;
		if (Number.isFinite(id) && id > 0 && name) map.set(id, String(name));
	}
	for (const m of matches || []) {
		const t1 = Number(m?.team1_id ?? m?.team1);
		const t2 = Number(m?.team2_id ?? m?.team2);
		if (Number.isFinite(t1) && t1 > 0 && m?.team1_name && !map.has(t1)) map.set(t1, String(m.team1_name));
		if (Number.isFinite(t2) && t2 > 0 && m?.team2_name && !map.has(t2)) map.set(t2, String(m.team2_name));
	}
	return map;
}

function normalizeLeagueMatches(matches = []) {
	const out = [];
	for (const raw of matches || []) {
		const category = Number(raw?.category ?? LEAGUE_CATEGORY_ID);
		if (category !== LEAGUE_CATEGORY_ID) continue;
		const team1Id = Number(raw?.team1_id ?? raw?.team1 ?? raw?.Team1);
		const team2Id = Number(raw?.team2_id ?? raw?.team2 ?? raw?.Team2);
		if (!Number.isFinite(team1Id) || !Number.isFinite(team2Id) || team1Id <= 0 || team2Id <= 0) continue;
		const status = Number(raw?.status ?? raw?.Status ?? SCHEDULED_STATUS_ID);
		const outcome = raw?.outcome != null ? Number(raw.outcome) : raw?.Outcome != null ? Number(raw.Outcome) : null;
		const netPoints =
			raw?.net_points != null ? Number(raw.net_points) : raw?.NetPoints != null ? Number(raw.NetPoints) : 0;
		const winProb = raw?.win_probability || null;
		const rawH2h = raw?.head_to_head || raw?.headToHead || null;
		const headToHead =
			rawH2h && Number(rawH2h.matches_played ?? rawH2h.matchesPlayed ?? 0) > 0
				? {
						matchesPlayed: Number(rawH2h.matches_played ?? rawH2h.matchesPlayed ?? 0),
						team1Wins: Number(rawH2h.team1_wins ?? rawH2h.team1Wins ?? 0),
						team2Wins: Number(rawH2h.team2_wins ?? rawH2h.team2Wins ?? 0),
						draws: Number(rawH2h.draws ?? 0),
						team1NetPoints: Number(rawH2h.team1_net_points ?? rawH2h.team1NetPoints ?? 0),
						team2NetPoints: Number(rawH2h.team2_net_points ?? rawH2h.team2NetPoints ?? 0),
					}
				: null;
		out.push({
			id: Number(raw?.id ?? raw?.Id ?? out.length + 1),
			order: Number(raw?.order ?? raw?.Order ?? out.length + 1),
			team1Id,
			team2Id,
			status,
			outcome,
			netPoints: Number.isFinite(netPoints) ? netPoints : 0,
			winProbability: winProb,
			headToHead,
		});
	}
	return out;
}

function buildCurrentRecords(teamIds, standings = [], leagueMatches = []) {
	const records = new Map();
	for (const id of teamIds) {
		records.set(id, {
			teamId: id,
			matchesPlayed: 0,
			wins: 0,
			draws: 0,
			losses: 0,
			points: 0,
			netPoints: 0,
			headToHeadWins: 0,
			goldenStrikeWins: 0,
			winsVs: new Map(),
		});
	}

	const playedMatches = leagueMatches.filter((m) => m.status === PLAYED_STATUS_ID);

	if (standings && standings.length > 0) {
		for (const row of standings) {
			const id = Number(row?.team_id ?? row?.TeamId ?? row?.id);
			if (!records.has(id)) continue;
			const rec = records.get(id);
			const mp = Number(row?.matches_played ?? row?.MatchesPlayed ?? 0);
			const wins = Number(row?.wins ?? row?.Wins ?? 0);
			const draws = Number(row?.draws ?? row?.Draws ?? 0);
			const losses = row?.losses != null ? Number(row.losses) : Math.max(0, mp - wins - draws);
			rec.matchesPlayed = mp;
			rec.wins = wins;
			rec.draws = draws;
			rec.losses = losses;
			rec.points = Number(row?.points ?? row?.Points ?? wins * WIN_POINTS + draws * DRAW_POINTS);
			rec.netPoints = Number(row?.net_points ?? row?.TotalNetPoints ?? 0);
			rec.headToHeadWins = Number(row?.head_to_head_wins ?? row?.HeadToHeadWins ?? 0);
			rec.goldenStrikeWins = Number(row?.golden_strike_wins ?? row?.GoldenStrikeWins ?? 0);
		}
		for (const m of playedMatches) {
			const r1 = records.get(m.team1Id);
			const r2 = records.get(m.team2Id);
			if (!r1 || !r2) continue;
			if (m.outcome === TEAM1_WIN_OUTCOME) {
				r1.winsVs.set(m.team2Id, (r1.winsVs.get(m.team2Id) || 0) + 1);
			} else if (m.outcome === TEAM2_WIN_OUTCOME) {
				r2.winsVs.set(m.team1Id, (r2.winsVs.get(m.team1Id) || 0) + 1);
			}
		}
	} else {
		for (const m of playedMatches) {
			const r1 = records.get(m.team1Id);
			const r2 = records.get(m.team2Id);
			if (!r1 || !r2) continue;
			r1.matchesPlayed += 1;
			r2.matchesPlayed += 1;
			const margin = Math.max(0, Number(m.netPoints) || 0);
			if (m.outcome === TEAM1_WIN_OUTCOME) {
				r1.wins += 1;
				r2.losses += 1;
				r1.points += WIN_POINTS;
				r1.netPoints += margin;
				r2.netPoints -= margin;
				r1.winsVs.set(m.team2Id, (r1.winsVs.get(m.team2Id) || 0) + 1);
			} else if (m.outcome === TEAM2_WIN_OUTCOME) {
				r2.wins += 1;
				r1.losses += 1;
				r2.points += WIN_POINTS;
				r2.netPoints += margin;
				r1.netPoints -= margin;
				r2.winsVs.set(m.team1Id, (r2.winsVs.get(m.team1Id) || 0) + 1);
			} else {
				r1.draws += 1;
				r2.draws += 1;
				r1.points += DRAW_POINTS;
				r2.points += DRAW_POINTS;
			}
		}
	}

	return records;
}

/**
 * Rank teams according to CPL rules:
 * 1. Points DESC
 * 2. Total Net Points DESC
 * 3. Head-to-head wins among tied cluster DESC
 * 4. Golden Strike wins DESC
 * 5. Team ID ASC
 */
export function sortStandings(recordsMap) {
	const rows = [...recordsMap.values()];
	const clusters = new Map();
	for (const r of rows) {
		const key = `${r.points}:${r.netPoints}`;
		if (!clusters.has(key)) clusters.set(key, []);
		clusters.get(key).push(r.teamId);
	}

	return rows.sort((a, b) => {
		if (b.points !== a.points) return b.points - a.points;
		if (b.netPoints !== a.netPoints) return b.netPoints - a.netPoints;
		const cluster = clusters.get(`${a.points}:${a.netPoints}`) || [];
		if (cluster.length > 1) {
			let h2hA = 0;
			let h2hB = 0;
			const hasMatchWins = (a.winsVs?.size || 0) > 0 || (b.winsVs?.size || 0) > 0;
			if (hasMatchWins) {
				for (const otherId of cluster) {
					if (otherId !== a.teamId) h2hA += a.winsVs?.get(otherId) || 0;
					if (otherId !== b.teamId) h2hB += b.winsVs?.get(otherId) || 0;
				}
			} else {
				h2hA = a.headToHeadWins || 0;
				h2hB = b.headToHeadWins || 0;
			}
			if (h2hB !== h2hA) return h2hB - h2hA;
		}
		if ((b.goldenStrikeWins || 0) !== (a.goldenStrikeWins || 0)) {
			return (b.goldenStrikeWins || 0) - (a.goldenStrikeWins || 0);
		}
		return a.teamId - b.teamId;
	});
}

function inferUnscheduledMatches(teamIds, leagueMatches) {
	if (leagueMatches.length > 0 || teamIds.length < 2) return [];
	const synthetic = [];
	let order = 1;
	for (let i = 0; i < teamIds.length; i++) {
		for (let j = i + 1; j < teamIds.length; j++) {
			synthetic.push({
				id: -order,
				order,
				team1Id: teamIds[i],
				team2Id: teamIds[j],
				status: SCHEDULED_STATUS_ID,
				outcome: null,
				netPoints: 0,
				winProbability: null,
				synthetic: true,
			});
			order += 1;
		}
	}
	return synthetic;
}

/**
 * Evaluate whether `targetTeamId` can finish in the top `spots` when `targetTeamId` achieves
 * `targetFinalPoints` and `otherMatches` (matches not involving `targetTeamId`) play out.
 *
 * Returns:
 * - guaranteed: true if `targetTeamId` finishes strictly inside the top `spots` on points alone
 *   even under the worst-case results of all other matches (at most `spots - 1` other teams can
 *   reach `>= targetFinalPoints`).
 * - possible: true if there exists at least one assignment of outcomes to `otherMatches` where
 *   at most `spots - 1` other teams finish strictly above `targetFinalPoints` (or equal with
 *   unbeatable net points).
 * - possibleOutright: true if there exists an assignment where at most `spots - 1` other teams
 *   reach `>= targetFinalPoints` (so `targetTeamId` qualifies on points alone without needing a net-points tie-break).
 * - bestCaseThresholdNet: in the most favorable outcome of `otherMatches`, the net points of the
 *   `(spots)`-th rival at `targetFinalPoints` that `targetTeamId` must beat when tied on points
 *   (or null if `targetTeamId` qualifies outright on points).
 * - rivalAtCut: information about the boundary rival team.
 */
function analyzePointsTarget({
	targetTeamId,
	targetFinalPoints,
	targetMaxNet,
	spots,
	teamIds,
	baseRecords,
	otherMatches,
	teamRemaining = [],
	losses = 0,
	draws = 0,
	nameMap,
}) {
	const otherTeamIds = teamIds.filter((id) => id !== targetTeamId);
	const basePts = new Map();
	const baseNet = new Map();
	const maxPossiblePts = new Map();
	const remainingCount = new Map();

	for (const id of otherTeamIds) {
		const rec = baseRecords.get(id);
		basePts.set(id, rec ? rec.points : 0);
		baseNet.set(id, rec ? rec.netPoints : 0);
		maxPossiblePts.set(id, rec ? rec.points : 0);
		remainingCount.set(id, 0);
	}

	for (const m of otherMatches) {
		if (maxPossiblePts.has(m.team1Id)) {
			maxPossiblePts.set(m.team1Id, maxPossiblePts.get(m.team1Id) + WIN_POINTS);
			remainingCount.set(m.team1Id, remainingCount.get(m.team1Id) + 1);
		}
		if (maxPossiblePts.has(m.team2Id)) {
			maxPossiblePts.set(m.team2Id, maxPossiblePts.get(m.team2Id) + WIN_POINTS);
			remainingCount.set(m.team2Id, remainingCount.get(m.team2Id) + 1);
		}
	}

	// Account for points opponents in `teamRemaining` MUST earn when `targetTeamId` loses (+2) or draws (+1).
	const oppSlots = teamRemaining
		.map((m) => (m.team1Id === targetTeamId ? m.team2Id : m.team1Id))
		.filter((id) => basePts.has(id));

	// 1. Worst-case opponent point allocation (for `guaranteedOnPoints`):
	//    Assign `losses` (+2) and `draws` (+1) to opponents that can be pushed to >= targetFinalPoints.
	const worstMaxPts = new Map(maxPossiblePts);
	if (losses > 0 || draws > 0) {
		if (losses >= oppSlots.length) {
			for (const oppId of oppSlots) {
				worstMaxPts.set(oppId, worstMaxPts.get(oppId) + WIN_POINTS);
			}
		} else {
			let remLosses = losses;
			let remDraws = draws;
			const meetingsByOpp = new Map();
			for (const oppId of oppSlots) {
				meetingsByOpp.set(oppId, (meetingsByOpp.get(oppId) || 0) + 1);
			}
			// Prioritize opponents currently below targetFinalPoints with the smallest gap to reach it
			const candidates = [...meetingsByOpp.entries()]
				.map(([oppId, meetings]) => ({
					oppId,
					meetings,
					gap: targetFinalPoints - worstMaxPts.get(oppId),
				}))
				.filter((c) => c.gap > 0)
				.sort((a, b) => a.gap - b.gap);

			for (const cand of candidates) {
				let slotsLeft = cand.meetings;
				let gained = 0;
				while (slotsLeft > 0 && gained < cand.gap && (remLosses > 0 || remDraws > 0)) {
					if (cand.gap - gained === 1 && remDraws > 0) {
						remDraws -= 1;
						gained += DRAW_POINTS;
						slotsLeft -= 1;
					} else if (remLosses > 0) {
						remLosses -= 1;
						gained += WIN_POINTS;
						slotsLeft -= 1;
					} else if (remDraws > 0) {
						remDraws -= 1;
						gained += DRAW_POINTS;
						slotsLeft -= 1;
					}
				}
				worstMaxPts.set(cand.oppId, worstMaxPts.get(cand.oppId) + gained);
			}
		}
	}

	// 2. Best-case opponent point allocation (for `possible`, `possibleOutright`, `minNetRequired`):
	//    Assign mandatory `losses` (+2, +1 min NET) and `draws` (+1) to opponents that hurt `targetTeamId` the least
	//    (first those already strictly above `targetFinalPoints`, then those farthest below `targetFinalPoints`).
	const bestBasePts = new Map(basePts);
	const bestBaseNet = new Map(baseNet);
	if ((losses > 0 || draws > 0) && oppSlots.length > 0) {
		const orderedSlots = [...oppSlots].sort((a, b) => {
			const pa = bestBasePts.get(a);
			const pb = bestBasePts.get(b);
			const aAbove = pa > targetFinalPoints ? 0 : 1;
			const bAbove = pb > targetFinalPoints ? 0 : 1;
			if (aAbove !== bAbove) return aAbove - bAbove;
			if (pa !== pb) return pa - pb;
			return bestBaseNet.get(a) - bestBaseNet.get(b);
		});
		let remLosses = losses;
		let remDraws = draws;
		for (const oppId of orderedSlots) {
			if (remLosses > 0) {
				remLosses -= 1;
				bestBasePts.set(oppId, bestBasePts.get(oppId) + WIN_POINTS);
				bestBaseNet.set(oppId, bestBaseNet.get(oppId) + 1);
			} else if (remDraws > 0) {
				remDraws -= 1;
				bestBasePts.set(oppId, bestBasePts.get(oppId) + DRAW_POINTS);
			}
		}
	}

	// Teams that ALREADY have strictly more points than targetFinalPoints:
	let alreadyStrictlyAbove = 0;
	// Teams that can reach >= targetFinalPoints in the worst case:
	let canReachOrBeat = 0;
	for (const id of otherTeamIds) {
		if (bestBasePts.get(id) > targetFinalPoints) {
			alreadyStrictlyAbove += 1;
		}
		if (worstMaxPts.get(id) >= targetFinalPoints) {
			canReachOrBeat += 1;
		}
	}

	// If even if every rival won all their matches, fewer than `spots` rivals can reach >= targetFinalPoints,
	// then targetTeamId is guaranteed to finish in top `spots` on points alone!
	const guaranteedOnPoints = canReachOrBeat < spots;

	if (alreadyStrictlyAbove >= spots) {
		return {
			guaranteed: false,
			possible: false,
			possibleOutright: false,
			minNetRequired: null,
			cutRival: null,
		};
	}

	// Exact search when otherMatches is small (<= 6), and fast greedy heuristic otherwise.
	const pts = new Map(bestBasePts);
	const net = new Map(bestBaseNet);

	const evaluateBoard = () => {
		let strictlyAbove = 0;
		const tiedRivals = [];
		for (const id of otherTeamIds) {
			const p = pts.get(id);
			const n = net.get(id);
			if (p > targetFinalPoints) {
				strictlyAbove += 1;
			} else if (p === targetFinalPoints) {
				tiedRivals.push({ teamId: id, net: n, name: nameMap.get(id) || `Team #${id}` });
			}
		}
		tiedRivals.sort((a, b) => b.net - a.net || a.teamId - b.teamId);
		const atOrAbove = strictlyAbove + tiedRivals.length;
		// How many tied rivals must targetTeamId outrank on net points to be in top `spots`?
		// To finish at rank <= spots, the number of teams above targetTeamId must be <= spots - 1.
		// Already `strictlyAbove` teams are above. So at most `(spots - 1 - strictlyAbove)` tied rivals can stay above targetTeamId.
		// Therefore targetTeamId must beat the tied rival at index `spots - 1 - strictlyAbove` (0-indexed in descending net order)!
		const rivalIdxToBeat = spots - 1 - strictlyAbove;
		const rivalToBeat =
			rivalIdxToBeat >= 0 && rivalIdxToBeat < tiedRivals.length ? tiedRivals[rivalIdxToBeat] : null;
		return {
			strictlyAbove,
			atOrAbove,
			rivalToBeat,
		};
	};

	let best = null;
	let worstAtOrAbove = 0;

	const betterCandidate = (cand, curr) => {
		if (!curr) return true;
		const candQualifies = cand.strictlyAbove < spots;
		const currQualifies = curr.strictlyAbove < spots;
		if (candQualifies !== currQualifies) return candQualifies;
		const candOutright = cand.atOrAbove < spots;
		const currOutright = curr.atOrAbove < spots;
		if (candOutright !== currOutright) return candOutright;
		if (cand.strictlyAbove !== curr.strictlyAbove) return cand.strictlyAbove < curr.strictlyAbove;
		const candRivalNet = cand.rivalToBeat ? cand.rivalToBeat.net : -Infinity;
		const currRivalNet = curr.rivalToBeat ? curr.rivalToBeat.net : -Infinity;
		if (candRivalNet !== currRivalNet) return candRivalNet < currRivalNet;
		return cand.atOrAbove < curr.atOrAbove;
	};

	if (otherMatches.length <= 6) {
		const dfs = (idx) => {
			if (idx === otherMatches.length) {
				const state = evaluateBoard();
				if (state.atOrAbove > worstAtOrAbove) worstAtOrAbove = state.atOrAbove;
				if (betterCandidate(state, best)) best = state;
				return;
			}
			const m = otherMatches[idx];
			const t1 = m.team1Id;
			const t2 = m.team2Id;

			// Option 1: t1 wins (choose margin that helps keep the higher-points or tied rival's net lower)
			// If t1 is likely to land on targetFinalPoints and t2 is not, minimum margin (1) is best for t1; if t2 is on targetFinalPoints, larger margin hurts t2's net.
			const p1 = pts.get(t1) || 0;
			const p2 = pts.get(t2) || 0;
			const marginFor1 = p2 === targetFinalPoints && p1 + 2 !== targetFinalPoints ? 5 : 2;
			pts.set(t1, p1 + 2);
			net.set(t1, (net.get(t1) || 0) + marginFor1);
			net.set(t2, (net.get(t2) || 0) - marginFor1);
			dfs(idx + 1);
			pts.set(t1, p1);
			net.set(t1, (net.get(t1) || 0) - marginFor1);
			net.set(t2, (net.get(t2) || 0) + marginFor1);

			// Option 2: t2 wins
			const marginFor2 = p1 === targetFinalPoints && p2 + 2 !== targetFinalPoints ? 5 : 2;
			pts.set(t2, p2 + 2);
			net.set(t2, (net.get(t2) || 0) + marginFor2);
			net.set(t1, (net.get(t1) || 0) - marginFor2);
			dfs(idx + 1);
			pts.set(t2, p2);
			net.set(t2, (net.get(t2) || 0) - marginFor2);
			net.set(t1, (net.get(t1) || 0) + marginFor2);

			// Option 3: Draw
			pts.set(t1, p1 + 1);
			pts.set(t2, p2 + 1);
			dfs(idx + 1);
			pts.set(t1, p1);
			pts.set(t2, p2);
		};
		dfs(0);
	} else {
		// Smart heuristic simulation for large remaining schedules (> 10 other matches):
		// To help `targetTeamId` finish in top `spots` with `targetFinalPoints`:
		// Rivals already above `targetFinalPoints` (up to `spots - 1` of them) can absorb wins against rivals near and below `targetFinalPoints`;
		// between two rivals below `targetFinalPoints`, prefer a draw (1+1=2 pts spread thinly) or a win for the lower-points team so neither crosses `targetFinalPoints`.
		for (const m of otherMatches) {
			const t1 = m.team1Id;
			const t2 = m.team2Id;
			const p1 = pts.get(t1) || 0;
			const p2 = pts.get(t2) || 0;
			const n1 = net.get(t1) || 0;
			const n2 = net.get(t2) || 0;

			const options = [
				{ dp1: 2, dp2: 0, dn1: 3, dn2: -3 },
				{ dp1: 0, dp2: 2, dn1: -3, dn2: 3 },
				{ dp1: 1, dp2: 1, dn1: 0, dn2: 0 },
			];

			let bestOpt = options[0];
			let bestCost = Infinity;
			for (const opt of options) {
				const np1 = p1 + opt.dp1;
				const np2 = p2 + opt.dp2;
				// Cost penalizes pushing a new team strictly above targetFinalPoints, or onto targetFinalPoints
				let cost = 0;
				if (p1 <= targetFinalPoints && np1 > targetFinalPoints) cost += 1000;
				if (p2 <= targetFinalPoints && np2 > targetFinalPoints) cost += 1000;
				if (p1 < targetFinalPoints && np1 === targetFinalPoints) cost += 100 + (n1 + opt.dn1);
				if (p2 < targetFinalPoints && np2 === targetFinalPoints) cost += 100 + (n2 + opt.dn2);
				cost += Math.max(np1, np2);
				if (cost < bestCost) {
					bestCost = cost;
					bestOpt = opt;
				}
			}
			pts.set(t1, p1 + bestOpt.dp1);
			pts.set(t2, p2 + bestOpt.dp2);
			net.set(t1, n1 + bestOpt.dn1);
			net.set(t2, n2 + bestOpt.dn2);
		}
		best = evaluateBoard();
		worstAtOrAbove = canReachOrBeat;
	}

	if (!best || best.strictlyAbove >= spots) {
		return {
			guaranteed: false,
			possible: false,
			possibleOutright: false,
			minNetRequired: null,
			cutRival: null,
		};
	}

	const possibleOutright = best.atOrAbove < spots;
	const minNetRequired = possibleOutright
		? null
		: best.rivalToBeat
			? best.rivalToBeat.net
			: null;

	// Check if targetMaxNet can even reach minNetRequired when a tie-break is needed
	if (!possibleOutright && minNetRequired != null && targetMaxNet < minNetRequired) {
		return {
			guaranteed: false,
			possible: false,
			possibleOutright: false,
			minNetRequired,
			cutRival: best.rivalToBeat,
		};
	}

	return {
		guaranteed: guaranteedOnPoints && worstAtOrAbove < spots,
		possible: true,
		possibleOutright,
		minNetRequired,
		cutRival: best.rivalToBeat,
	};
}

function computePlayerImpact(p) {
	const mp = Math.max(1, Number(p?.matches_played ?? p?.MatchesPlayed ?? 1));
	const coins = Number(p?.coins_pocketed ?? p?.CoinsPocketed ?? 0);
	const oppCoins = Number(p?.opponent_coins_pocketed ?? p?.OpponentCoinsPocketed ?? 0);
	const fines =
		Number(p?.coins_fined ?? p?.CoinsFined ?? 0) ||
		Number(p?.single_fines ?? 0) + 2 * Number(p?.double_fines ?? 0);
	const strikers = Number(p?.strikers_pocketed ?? p?.StrikersPocketed ?? 0);
	const netCoins = coins - fines;
	const impactPerMatch = (coins - fines - oppCoins * 0.5 - strikers * 0.25) / mp;
	return { mp, coins, oppCoins, fines, strikers, netCoins, impactPerMatch };
}

/**
 * Compute per-team player strength from one or more seasons of player stats.
 *
 * When `seasonHistoryStats` (`[{ seasonId, seasonName, players }]`, newest first) and
 * `rosterByTeam` (`Map<teamId, players[]>`) are supplied, every rostered player's performance
 * across each and every season they played is combined with recency weighting (current season
 * weighted highest, prior seasons decayed by 0.65 per season).
 */
export function evaluatePlayerStatsStrength(
	playerStats = [],
	rosterByTeam = new Map(),
	seasonHistoryStats = [],
	currentSeasonId = null,
) {
	const historyList = Array.isArray(seasonHistoryStats)
		? seasonHistoryStats.filter((entry) => Array.isArray(entry?.players))
		: [];

	if (historyList.length > 0) {
		// Sort current season first, then newest seasonId descending so recency decay is deterministic.
		const orderedSeasons = [...historyList].sort((a, b) => {
			if (currentSeasonId != null) {
				if (Number(a.seasonId) === Number(currentSeasonId)) return -1;
				if (Number(b.seasonId) === Number(currentSeasonId)) return 1;
			}
			return Number(b.seasonId || 0) - Number(a.seasonId || 0);
		});

		// Index every player's performance by season.
		const playerSeasons = new Map();
		const playerMeta = new Map();
		const currentSeasonTeamByPlayer = new Map();
		let seasonsWithData = 0;

		orderedSeasons.forEach((entry, ageIndex) => {
			const seasonId = Number(entry.seasonId || 0);
			const seasonName = String(entry.seasonName || `Season ${seasonId}`);
			const decay = Math.pow(0.65, ageIndex);
			let hadActive = false;

			for (const p of entry.players || []) {
				const mpRaw = Number(p?.matches_played ?? p?.MatchesPlayed ?? 0);
				if (mpRaw <= 0) continue;
				hadActive = true;
				const playerId = Number(p?.player_id ?? p?.PlayerId ?? 0);
				if (!playerId) continue;
				const stats = computePlayerImpact(p);
				const name = [p?.first_name ?? p?.FirstName, p?.last_name ?? p?.LastName]
					.filter(Boolean)
					.join(" ")
					.trim();
				if (name && !playerMeta.has(playerId)) {
					playerMeta.set(playerId, {
						name,
						avatarUrl: p?.avatar_url ?? p?.AvatarUrl ?? "",
					});
				}
				if (ageIndex === 0 && Number(p?.team_id ?? p?.TeamId ?? 0) > 0) {
					currentSeasonTeamByPlayer.set(playerId, Number(p?.team_id ?? p?.TeamId));
				}
				if (!playerSeasons.has(playerId)) playerSeasons.set(playerId, []);
				playerSeasons.get(playerId).push({
					seasonId,
					seasonName,
					matchesPlayed: stats.mp,
					coinsPocketed: stats.coins,
					fines: stats.fines,
					netCoins: stats.netCoins,
					impactPerMatch: stats.impactPerMatch,
					weight: decay * Math.min(stats.mp, 6),
				});
			}
			if (hadActive) seasonsWithData += 1;
		});

		// Map players to current-season teams via rosterByTeam (falls back to currentSeasonTeamByPlayer).
		const teamPlayerIds = new Map();
		const hasExplicitRoster = rosterByTeam instanceof Map && rosterByTeam.size > 0;
		if (hasExplicitRoster) {
			for (const [rawTeamId, members] of rosterByTeam.entries()) {
				const teamId = Number(rawTeamId);
				if (!teamId) continue;
				const ids = [];
				for (const member of members || []) {
					const pid = Number(member?.player_id ?? member?.PlayerId ?? member?.id ?? 0);
					if (!pid) continue;
					ids.push(pid);
					const name = [member?.first_name ?? member?.FirstName, member?.last_name ?? member?.LastName]
						.filter(Boolean)
						.join(" ")
						.trim();
					if (name) {
						playerMeta.set(pid, {
							name,
							avatarUrl: member?.avatar_url ?? member?.AvatarUrl ?? playerMeta.get(pid)?.avatarUrl ?? "",
						});
					}
				}
				if (ids.length) teamPlayerIds.set(teamId, ids);
			}
		} else {
			for (const [pid, tid] of currentSeasonTeamByPlayer.entries()) {
				if (!teamPlayerIds.has(tid)) teamPlayerIds.set(tid, []);
				teamPlayerIds.get(tid).push(pid);
			}
		}

		const teamBuckets = new Map();
		for (const [teamId, pids] of teamPlayerIds.entries()) {
			const players = [];
			let totalCoins = 0;
			let totalFines = 0;
			let totalMatches = 0;
			for (const pid of pids) {
				const seasons = playerSeasons.get(pid) || [];
				if (!seasons.length) continue;
				const weightSum = seasons.reduce((acc, s) => acc + s.weight, 0);
				const weightedImpact =
					weightSum > 0
						? seasons.reduce((acc, s) => acc + s.impactPerMatch * s.weight, 0) / weightSum
						: 0;
				const mp = seasons.reduce((acc, s) => acc + s.matchesPlayed, 0);
				const coins = seasons.reduce((acc, s) => acc + s.coinsPocketed, 0);
				const fines = seasons.reduce((acc, s) => acc + s.fines, 0);
				const meta = playerMeta.get(pid) || { name: `Player #${pid}`, avatarUrl: "" };
				players.push({
					playerId: pid,
					name: meta.name,
					avatarUrl: meta.avatarUrl,
					matchesPlayed: mp,
					coinsPocketed: coins,
					fines,
					impactPerMatch: weightedImpact,
					seasons: seasons.map(({ weight, ...rest }) => rest),
				});
				totalCoins += coins;
				totalFines += fines;
				totalMatches += mp;
			}
			if (players.length) {
				teamBuckets.set(teamId, { players, totalCoins, totalFines, totalMatches });
			}
		}

		if (teamBuckets.size > 0) {
			const ratings = new Map();
			let sum = 0;
			let count = 0;
			for (const [teamId, bucket] of teamBuckets.entries()) {
				const avgImpact =
					bucket.players.reduce((acc, pl) => acc + pl.impactPerMatch, 0) / Math.max(1, bucket.players.length);
				ratings.set(teamId, {
					avgImpact,
					totalCoins: bucket.totalCoins,
					totalFines: bucket.totalFines,
					players: bucket.players,
				});
				sum += avgImpact;
				count += 1;
			}
			const leagueMean = count > 0 ? sum / count : 0;
			for (const info of ratings.values()) {
				info.relativeEdge = Math.max(-1, Math.min(1, (info.avgImpact - leagueMean) / 4.0));
			}
			return {
				available: true,
				seasonsCount: seasonsWithData,
				byTeam: ratings,
				note:
					seasonsWithData > 1
						? `Recency-weighted player performance across ${seasonsWithData} seasons (coins, fines, and match impact).`
						: "Includes player coin-potting efficiency, fine discipline, and match form.",
			};
		}
	}

	const rawList = Array.isArray(playerStats)
		? playerStats
		: Array.isArray(playerStats?.players)
			? playerStats.players
			: [];

	const activePlayers = rawList.filter((p) => Number(p?.matches_played ?? p?.MatchesPlayed ?? 0) > 0);
	if (activePlayers.length === 0) {
		return {
			available: false,
			seasonsCount: 0,
			byTeam: new Map(),
			note: "Player match statistics are not recorded yet — prediction uses standings, form, and head-to-head.",
		};
	}

	const teamBuckets = new Map();
	for (const p of activePlayers) {
		const teamId = Number(p?.team_id ?? p?.TeamId ?? 0);
		if (!teamId) continue;
		const stats = computePlayerImpact(p);
		if (!teamBuckets.has(teamId)) {
			teamBuckets.set(teamId, {
				players: [],
				totalCoins: 0,
				totalFines: 0,
				totalMatches: 0,
			});
		}
		const bucket = teamBuckets.get(teamId);
		bucket.players.push({
			playerId: Number(p?.player_id ?? p?.PlayerId),
			name: [p?.first_name ?? p?.FirstName, p?.last_name ?? p?.LastName].filter(Boolean).join(" ").trim(),
			avatarUrl: p?.avatar_url ?? p?.AvatarUrl ?? "",
			matchesPlayed: stats.mp,
			coinsPocketed: stats.coins,
			fines: stats.fines,
			impactPerMatch: stats.impactPerMatch,
			seasons: [
				{
					seasonId: Number(currentSeasonId || 0),
					seasonName: "Current Season",
					matchesPlayed: stats.mp,
					coinsPocketed: stats.coins,
					fines: stats.fines,
					netCoins: stats.netCoins,
					impactPerMatch: stats.impactPerMatch,
				},
			],
		});
		bucket.totalCoins += stats.coins;
		bucket.totalFines += stats.fines;
		bucket.totalMatches += stats.mp;
	}

	const ratings = new Map();
	let sum = 0;
	let count = 0;
	for (const [teamId, bucket] of teamBuckets.entries()) {
		const avgImpact =
			bucket.players.reduce((acc, pl) => acc + pl.impactPerMatch, 0) / Math.max(1, bucket.players.length);
		ratings.set(teamId, {
			avgImpact,
			totalCoins: bucket.totalCoins,
			totalFines: bucket.totalFines,
			players: bucket.players,
		});
		sum += avgImpact;
		count += 1;
	}
	const leagueMean = count > 0 ? sum / count : 0;
	for (const info of ratings.values()) {
		info.relativeEdge = Math.max(-1, Math.min(1, (info.avgImpact - leagueMean) / 4.0));
	}

	return {
		available: true,
		seasonsCount: 1,
		byTeam: ratings,
		note: "Includes player coin-potting efficiency, fine discipline, and match form.",
	};
}

function computeRecentForm(teamIds, leagueMatches) {
	const formMap = new Map();
	for (const id of teamIds) formMap.set(id, { results: [], edge: 0 });
	const played = [...leagueMatches]
		.filter((m) => m.status === PLAYED_STATUS_ID)
		.sort((a, b) => a.order - b.order || a.id - b.id);

	for (const m of played) {
		const f1 = formMap.get(m.team1Id);
		const f2 = formMap.get(m.team2Id);
		if (!f1 || !f2) continue;
		const margin = Math.max(0, Number(m.netPoints) || 0);
		if (m.outcome === TEAM1_WIN_OUTCOME) {
			f1.results.push({ result: "W", pts: 2, net: margin });
			f2.results.push({ result: "L", pts: 0, net: -margin });
		} else if (m.outcome === TEAM2_WIN_OUTCOME) {
			f1.results.push({ result: "L", pts: 0, net: -margin });
			f2.results.push({ result: "W", pts: 2, net: margin });
		} else {
			f1.results.push({ result: "D", pts: 1, net: 0 });
			f2.results.push({ result: "D", pts: 1, net: 0 });
		}
	}

	for (const info of formMap.values()) {
		const recent = info.results.slice(-5);
		info.recent = recent.map((item) => item.result);
		if (recent.length > 0) {
			const avgPts = recent.reduce((acc, item) => acc + item.pts, 0) / recent.length;
			const avgNet = recent.reduce((acc, item) => acc + item.net, 0) / recent.length;
			info.edge = Math.max(-1, Math.min(1, 0.6 * ((avgPts - 1) / 1.0) + 0.4 * (avgNet / 5.0)));
		} else {
			info.edge = 0;
		}
	}
	return formMap;
}

/**
 * Estimate win/draw/loss probabilities and expected coin margin for an unplayed fixture between team1 and team2.
 * Transparently combines season standings, recent momentum, all-time head-to-head, and multi-season player performance.
 */
export function predictFixtureOutcome(match, baseRecords, playerStrength, recentFormByTeam = new Map()) {
	const r1 = baseRecords.get(match.team1Id);
	const r2 = baseRecords.get(match.team2Id);

	const weightedEdges = [];

	// 1. Current season standings (points/match + NET/match)
	const mp1 = r1?.matchesPlayed || 0;
	const mp2 = r2?.matchesPlayed || 0;
	if (mp1 > 0 || mp2 > 0) {
		const ppm1 = mp1 > 0 ? r1.points / mp1 : 1.0;
		const ppm2 = mp2 > 0 ? r2.points / mp2 : 1.0;
		const npm1 = mp1 > 0 ? r1.netPoints / mp1 : 0.0;
		const npm2 = mp2 > 0 ? r2.netPoints / mp2 : 0.0;
		const seasonEdge =
			0.55 * Math.max(-1, Math.min(1, (ppm1 - ppm2) / 2.0)) +
			0.45 * Math.max(-1, Math.min(1, (npm1 - npm2) / 4.5));
		weightedEdges.push({ edge: seasonEdge, weight: 0.35 });
	}

	// 2. All-time Head-to-Head across seasons (when prior meetings exist)
	const h2h = match.headToHead;
	if (h2h && h2h.matchesPlayed > 0) {
		const winEdge = (h2h.team1Wins - h2h.team2Wins) / h2h.matchesPlayed;
		const netDiff = (h2h.team1NetPoints - h2h.team2NetPoints) / (h2h.matchesPlayed * 4.0);
		const h2hEdge = 0.7 * Math.max(-1, Math.min(1, winEdge)) + 0.3 * Math.max(-1, Math.min(1, netDiff));
		const confidence = Math.min(1, h2h.matchesPlayed / 3);
		weightedEdges.push({ edge: h2hEdge, weight: 0.25 * (0.5 + 0.5 * confidence) });
	}

	// 3. Multi-season player performance
	if (playerStrength?.available) {
		const pEdge1 = playerStrength?.byTeam?.get(match.team1Id)?.relativeEdge || 0;
		const pEdge2 = playerStrength?.byTeam?.get(match.team2Id)?.relativeEdge || 0;
		const playerEdge = Math.max(-1, Math.min(1, pEdge1 - pEdge2));
		weightedEdges.push({ edge: playerEdge, weight: 0.25 });
	}

	// 4. Recent match momentum in current season
	const f1 = recentFormByTeam?.get?.(match.team1Id);
	const f2 = recentFormByTeam?.get?.(match.team2Id);
	if (f1?.recent?.length || f2?.recent?.length) {
		const momentumEdge = Math.max(-1, Math.min(1, ((f1?.edge || 0) - (f2?.edge || 0)) / 1.5));
		weightedEdges.push({ edge: momentumEdge, weight: 0.15 });
	}

	let team1WinShare = 0.5;
	if (weightedEdges.length > 0) {
		const totalWeight = weightedEdges.reduce((acc, item) => acc + item.weight, 0);
		const signal = weightedEdges.reduce((acc, item) => acc + item.edge * item.weight, 0) / totalWeight;
		team1WinShare = 1 / (1 + Math.exp(-2.2 * signal));
		if (
			match.winProbability &&
			Number.isFinite(Number(match.winProbability.team1_percent)) &&
			Number(match.winProbability.team1_percent) > 0
		) {
			const apiShare = Number(match.winProbability.team1_percent) / 100;
			team1WinShare = 0.7 * team1WinShare + 0.3 * apiShare;
		}
	} else if (
		match.winProbability &&
		Number.isFinite(Number(match.winProbability.team1_percent)) &&
		Number(match.winProbability.team1_percent) > 0
	) {
		team1WinShare = Number(match.winProbability.team1_percent) / 100;
	}

	// Carrom league matches can tie in regulation (~8% baseline when evenly matched, lower when lopsided)
	const closeness = 1 - Math.min(1, Math.abs(team1WinShare - 0.5) * 2);
	const pDraw = Math.round(0.08 * closeness * 1000) / 1000;
	const decisive = 1 - pDraw;
	const pTeam1 = Math.max(0.02, Math.min(0.96, decisive * team1WinShare));
	const pTeam2 = Math.max(0.02, Math.min(0.96, decisive - pTeam1));

	const expectedMargin = Math.max(1, Math.min(6, Math.round(2 + Math.abs(team1WinShare - 0.5) * 6)));

	return {
		pTeam1,
		pTeam2,
		pDraw,
		expectedMargin,
	};
}

/**
 * Compute Monte Carlo / exact probability of each team finishing in the top `spots` (and top tier).
 */
function computeQualificationProbabilities({
	teamIds,
	spots,
	baseRecords,
	remainingMatches,
	playerStrength,
	recentFormByTeam,
	clinchedByTeam,
	eliminatedByTeam,
}) {
	const result = new Map();
	if (spots <= 0 || teamIds.length < 2) {
		for (const id of teamIds) result.set(id, { probability: 0, topSeedProbability: 0 });
		return result;
	}

	if (remainingMatches.length === 0) {
		const ordered = sortStandings(baseRecords);
		ordered.forEach((row, idx) => {
			const rank = idx + 1;
			result.set(row.teamId, {
				probability: rank <= spots ? 100 : 0,
				topSeedProbability: rank === 1 ? 100 : 0,
			});
		});
		return result;
	}

	const allZeroPlayed = [...baseRecords.values()].every((r) => (r.matchesPlayed || 0) === 0);
	const anyExplicitSignal = remainingMatches.some(
		(m) =>
			(m.winProbability && Number.isFinite(Number(m.winProbability.team1_percent))) ||
			(m.headToHead && m.headToHead.matchesPlayed > 0),
	);
	if (allZeroPlayed && !playerStrength?.available && !anyExplicitSignal) {
		const equalQual = Math.max(1, Math.min(99, Math.round((spots / teamIds.length) * 100)));
		const equalFirst = Math.max(1, Math.min(99, Math.round((1 / teamIds.length) * 100)));
		for (const id of teamIds) {
			result.set(id, {
				probability: equalQual,
				topSeedProbability: equalFirst,
			});
		}
		return result;
	}

	const fixtureProbs = remainingMatches.map((m) => ({
		match: m,
		...predictFixtureOutcome(m, baseRecords, playerStrength, recentFormByTeam),
	}));

	const qualWeight = new Map(teamIds.map((id) => [id, 0]));
	const firstPlaceWeight = new Map(teamIds.map((id) => [id, 0]));

	// If <= 9 remaining matches (3^9 = 19,683 states), enumerate exact probability distribution!
	if (fixtureProbs.length <= 6) {
		const working = new Map();
		for (const id of teamIds) {
			const base = baseRecords.get(id);
			working.set(id, {
				teamId: id,
				points: base.points,
				netPoints: base.netPoints,
				headToHeadWins: base.headToHeadWins,
				goldenStrikeWins: base.goldenStrikeWins,
				winsVs: new Map(base.winsVs),
			});
		}

		const walk = (idx, prob) => {
			if (prob <= 1e-9) return;
			if (idx === fixtureProbs.length) {
				const ranked = sortStandings(working);
				for (let i = 0; i < ranked.length; i++) {
					const tid = ranked[i].teamId;
					if (i < spots) qualWeight.set(tid, qualWeight.get(tid) + prob);
					if (i === 0) firstPlaceWeight.set(tid, firstPlaceWeight.get(tid) + prob);
				}
				return;
			}

			const fp = fixtureProbs[idx];
			const r1 = working.get(fp.match.team1Id);
			const r2 = working.get(fp.match.team2Id);
			const margin = fp.expectedMargin;

			// Team 1 wins
			r1.points += WIN_POINTS;
			r1.netPoints += margin;
			r2.netPoints -= margin;
			r1.winsVs.set(r2.teamId, (r1.winsVs.get(r2.teamId) || 0) + 1);
			walk(idx + 1, prob * fp.pTeam1);
			r1.winsVs.set(r2.teamId, (r1.winsVs.get(r2.teamId) || 1) - 1);
			r1.points -= WIN_POINTS;
			r1.netPoints -= margin;
			r2.netPoints += margin;

			// Team 2 wins
			r2.points += WIN_POINTS;
			r2.netPoints += margin;
			r1.netPoints -= margin;
			r2.winsVs.set(r1.teamId, (r2.winsVs.get(r1.teamId) || 0) + 1);
			walk(idx + 1, prob * fp.pTeam2);
			r2.winsVs.set(r1.teamId, (r2.winsVs.get(r1.teamId) || 1) - 1);
			r2.points -= WIN_POINTS;
			r2.netPoints -= margin;
			r1.netPoints += margin;

			// Draw
			if (fp.pDraw > 0) {
				r1.points += DRAW_POINTS;
				r2.points += DRAW_POINTS;
				walk(idx + 1, prob * fp.pDraw);
				r1.points -= DRAW_POINTS;
				r2.points -= DRAW_POINTS;
			}
		};

		walk(0, 1.0);
	} else {
		// Deterministic quasi-Monte Carlo simulation (1,200 runs with Halton/LCG sequence so output is stable & fast)
		const SIMULATIONS = 600;
		let seed = 1337;
		const nextRand = () => {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			return seed / 4294967296;
		};

		for (let s = 0; s < SIMULATIONS; s++) {
			const simRecords = new Map();
			for (const id of teamIds) {
				const base = baseRecords.get(id);
				simRecords.set(id, {
					teamId: id,
					points: base.points,
					netPoints: base.netPoints,
					headToHeadWins: base.headToHeadWins,
					goldenStrikeWins: base.goldenStrikeWins,
					winsVs: new Map(base.winsVs),
				});
			}

			for (const fp of fixtureProbs) {
				const u = nextRand();
				const margin = 1 + Math.floor(nextRand() * 5);
				const r1 = simRecords.get(fp.match.team1Id);
				const r2 = simRecords.get(fp.match.team2Id);
				if (u < fp.pTeam1) {
					r1.points += WIN_POINTS;
					r1.netPoints += margin;
					r2.netPoints -= margin;
					r1.winsVs.set(r2.teamId, (r1.winsVs.get(r2.teamId) || 0) + 1);
				} else if (u < fp.pTeam1 + fp.pTeam2) {
					r2.points += WIN_POINTS;
					r2.netPoints += margin;
					r1.netPoints -= margin;
					r2.winsVs.set(r1.teamId, (r2.winsVs.get(r1.teamId) || 0) + 1);
				} else {
					r1.points += DRAW_POINTS;
					r2.points += DRAW_POINTS;
				}
			}

			const ranked = sortStandings(simRecords);
			for (let i = 0; i < ranked.length; i++) {
				const tid = ranked[i].teamId;
				if (i < spots) qualWeight.set(tid, qualWeight.get(tid) + 1 / SIMULATIONS);
				if (i === 0) firstPlaceWeight.set(tid, firstPlaceWeight.get(tid) + 1 / SIMULATIONS);
			}
		}
	}

	for (const id of teamIds) {
		if (clinchedByTeam.get(id)) {
			result.set(id, {
				probability: 100,
				topSeedProbability: Math.min(100, Math.round((firstPlaceWeight.get(id) || 0) * 100)),
			});
		} else if (eliminatedByTeam.get(id)) {
			result.set(id, {
				probability: 0,
				topSeedProbability: 0,
			});
		} else {
			const rawPct = Math.round((qualWeight.get(id) || 0) * 100);
			const clamped = Math.max(1, Math.min(99, rawPct));
			result.set(id, {
				probability: clamped,
				topSeedProbability: Math.max(0, Math.min(99, Math.round((firstPlaceWeight.get(id) || 0) * 100))),
			});
		}
	}

	return result;
}

function formatSignedNet(value) {
	const num = Number(value) || 0;
	return num > 0 ? `+${num}` : `${num}`;
}

/**
 * Build the complete season knockout path analysis for all teams in the season.
 *
 * @param {Object} params
 * @param {Array} params.teams - Season teams or all teams
 * @param {Array} params.standings - Standings from `seasons/{id}/league-table`
 * @param {Array} params.matches - Schedule matches from `seasons/{id}/schedule` or `matches?seasonId=`
 * @param {Array|Object} params.playerStats - Player stats from `stats/season/{id}/players`
 * @param {Number} params.seasonStatus - Optional season status
 */
export function buildSeasonKnockoutAnalysis({
	teams = [],
	standings = [],
	matches = [],
	playerStats = [],
	seasonHistoryStats = [],
	rosterByTeam = new Map(),
	currentSeasonId = null,
	seasonStatus = null,
	skipWhenNotReady = false,
} = {}) {
	const explicitIds = (teams || []).map((t) => Number(t?.id ?? t?.team_id)).filter((id) => Number.isFinite(id) && id > 0);
	const teamIds = normalizeTeamIds(standings, matches, explicitIds);
	const nameMap = buildTeamNameMap(standings, matches, teams);
	const formatInfo = describeKnockoutFormat(teamIds.length);
	const leagueOpen = isLeagueStageOpen(matches, seasonStatus);

	let leagueMatches = normalizeLeagueMatches(matches);
	const scheduleGenerated = leagueMatches.length > 0;
	if (!scheduleGenerated && teamIds.length >= 2) {
		leagueMatches = inferUnscheduledMatches(teamIds, leagueMatches);
	}

	const baseRecords = buildCurrentRecords(teamIds, standings, leagueMatches);
	const currentOrdered = sortStandings(baseRecords);
	const rankByTeam = new Map();
	currentOrdered.forEach((row, idx) => rankByTeam.set(row.teamId, idx + 1));

	const remainingMatches = leagueMatches.filter((m) => m.status !== PLAYED_STATUS_ID);
	const playedCount = leagueMatches.filter((m) => m.status === PLAYED_STATUS_ID).length;
	const teamsPlayedCount = [...baseRecords.values()].filter((r) => (r.matchesPlayed || 0) >= 1).length;
	const everyTeamPlayedAtLeastOne = teamIds.length >= 2 && teamsPlayedCount === teamIds.length;
	const spots = formatInfo.spots;
	const predictionsReady = Boolean(leagueOpen && spots > 0 && everyTeamPlayedAtLeastOne);

	if (skipWhenNotReady && !predictionsReady) {
		return {
			leagueOpen,
			predictionsReady: false,
			everyTeamPlayedAtLeastOne,
			teamsPlayedCount,
			totalTeamsCount: teamIds.length,
			scheduleGenerated,
			totalLeagueMatches: leagueMatches.length,
			playedLeagueMatches: playedCount,
			remainingLeagueMatches: remainingMatches.length,
			format: formatInfo,
			standings: currentOrdered.map((r, idx) => ({
				rank: idx + 1,
				teamId: r.teamId,
				teamName: nameMap.get(r.teamId) || `Team #${r.teamId}`,
				matchesPlayed: r.matchesPlayed,
				wins: r.wins,
				draws: r.draws,
				losses: r.losses,
				points: r.points,
				netPoints: r.netPoints,
			})),
			byTeam: new Map(),
		};
	}

	const playerStrength = evaluatePlayerStatsStrength(
		playerStats,
		rosterByTeam,
		seasonHistoryStats,
		currentSeasonId,
	);
	const recentFormByTeam = computeRecentForm(teamIds, leagueMatches);

	const cutStanding = spots > 0 && currentOrdered.length >= spots ? currentOrdered[spots - 1] : null;

	const rawScenariosByTeam = new Map();
	const clinchedByTeam = new Map();
	const eliminatedByTeam = new Map();

	for (const teamId of teamIds) {
		const rec = baseRecords.get(teamId);
		const teamRemaining = remainingMatches.filter((m) => m.team1Id === teamId || m.team2Id === teamId);
		const otherMatches = remainingMatches.filter((m) => m.team1Id !== teamId && m.team2Id !== teamId);
		const remCount = teamRemaining.length;

		if (spots <= 0) {
			clinchedByTeam.set(teamId, false);
			eliminatedByTeam.set(teamId, true);
			rawScenariosByTeam.set(teamId, { teamRemaining, combinations: [] });
			continue;
		}

		// Enumerate all (wins, draws, losses) combinations for this team's remaining matches
		// where wins + draws + losses === remCount.
		const combinations = [];
		for (let wins = remCount; wins >= 0; wins--) {
			for (let draws = remCount - wins; draws >= 0; draws--) {
				const losses = remCount - wins - draws;
				const addedPoints = wins * WIN_POINTS + draws * DRAW_POINTS;
				const finalPoints = rec.points + addedPoints;

				// Net points swing bounds for (wins, draws, losses):
				// Each win adds at least +1 and at most +MAX_COIN_MARGIN (+10).
				// Each loss subtracts at least -1 and at most -MAX_COIN_MARGIN (-10).
				// Draws add 0 net points.
				const minNetDelta = wins * 1 - losses * MAX_COIN_MARGIN;
				const maxNetDelta = wins * MAX_COIN_MARGIN - losses * 1;
				const minPossibleNet = rec.netPoints + minNetDelta;
				const maxPossibleNet = rec.netPoints + maxNetDelta;

				const targetCheck = analyzePointsTarget({
					targetTeamId: teamId,
					targetFinalPoints: finalPoints,
					targetMaxNet: maxPossibleNet,
					spots,
					teamIds,
					baseRecords,
					otherMatches,
					teamRemaining,
					losses,
					draws,
					nameMap,
				});

				let status = "eliminated";
				let netRequirementText = "Cannot reach top " + spots;
				let requiredNetSwing = null;

				if (targetCheck.guaranteed) {
					status = "guaranteed";
					netRequirementText = "Qualifies outright on points (any NET margin)";
				} else if (targetCheck.possibleOutright) {
					status = "outright_or_net";
					netRequirementText =
						"Can qualify on points if other fixtures go favorably, or via higher NET points on a tie";
				} else if (targetCheck.possible) {
					status = "net_tiebreak";
					const targetNet = targetCheck.minNetRequired ?? (cutStanding ? cutStanding.netPoints + 1 : 1);
					const neededSwing = targetNet - rec.netPoints;
					requiredNetSwing = neededSwing;
					const rivalLabel = targetCheck.cutRival ? ` (${targetCheck.cutRival.name})` : "";
					if (neededSwing > 0) {
						netRequirementText = `Needs NET swing of at least +${neededSwing} (to reach ${formatSignedNet(targetNet)} NET)${rivalLabel} and favorable rival results`;
					} else {
						netRequirementText = `Hold NET above ${formatSignedNet(targetNet)}${rivalLabel} with favorable rival results`;
					}
				}

				combinations.push({
					wins,
					draws,
					losses,
					recordLabel: draws > 0 ? `${wins}W – ${draws}D – ${losses}L` : `${wins}W – ${losses}L`,
					addedPoints,
					finalPoints,
					minPossibleNet,
					maxPossibleNet,
					status,
					qualifies: status !== "eliminated",
					guaranteed: status === "guaranteed",
					requiredNetSwing,
					targetNet: targetCheck.minNetRequired,
					cutRival: targetCheck.cutRival,
					netRequirementText,
				});
			}
		}

		// A team has clinched if even losing all remaining matches by maximum margin still guarantees top `spots`.
		const worstCaseCombo = combinations.find((c) => c.wins === 0 && c.draws === 0 && c.losses === remCount);
		const worstCaseCheck = worstCaseCombo
			? analyzePointsTarget({
					targetTeamId: teamId,
					targetFinalPoints: rec.points,
					targetMaxNet: rec.netPoints - remCount * MAX_COIN_MARGIN,
					spots,
					teamIds,
					baseRecords,
					otherMatches,
					teamRemaining,
					losses: remCount,
					draws: 0,
					nameMap,
				})
			: { guaranteed: false };

		const isClinched = Boolean(worstCaseCheck.guaranteed);
		const isEliminated = combinations.every((c) => !c.qualifies);

		clinchedByTeam.set(teamId, isClinched);
		eliminatedByTeam.set(teamId, isEliminated);
		rawScenariosByTeam.set(teamId, { teamRemaining, combinations });
	}

	const probabilities = computeQualificationProbabilities({
		teamIds,
		spots,
		baseRecords,
		remainingMatches,
		playerStrength,
		recentFormByTeam,
		clinchedByTeam,
		eliminatedByTeam,
	});

	const byTeam = new Map();
	for (const teamId of teamIds) {
		const rec = baseRecords.get(teamId);
		const rank = rankByTeam.get(teamId) || 1;
		const { teamRemaining, combinations } = rawScenariosByTeam.get(teamId);
		const isClinched = clinchedByTeam.get(teamId);
		const isEliminated = eliminatedByTeam.get(teamId);
		const probInfo = probabilities.get(teamId) || { probability: 0, topSeedProbability: 0 };
		const qualifyingCombos = combinations.filter((c) => c.qualifies);
		const guaranteedCombos = combinations.filter((c) => c.guaranteed);

		// Minimum wins / points needed
		const easiestCombo = qualifyingCombos.length
			? qualifyingCombos[qualifyingCombos.length - 1]
			: null;
		const safestCombo = guaranteedCombos.length
			? guaranteedCombos[guaranteedCombos.length - 1]
			: qualifyingCombos[0] || null;

		let h2hTotalMeetings = 0;
		let h2hWins = 0;
		let h2hLosses = 0;
		let h2hDraws = 0;

		const fixtures = teamRemaining.map((m) => {
			const isTeam1 = m.team1Id === teamId;
			const oppId = isTeam1 ? m.team2Id : m.team1Id;
			const pred = predictFixtureOutcome(m, baseRecords, playerStrength, recentFormByTeam);
			const winPct = Math.round((isTeam1 ? pred.pTeam1 : pred.pTeam2) * 100);
			let h2h = null;
			if (m.headToHead && m.headToHead.matchesPlayed > 0) {
				const teamWins = isTeam1 ? m.headToHead.team1Wins : m.headToHead.team2Wins;
				const oppWins = isTeam1 ? m.headToHead.team2Wins : m.headToHead.team1Wins;
				const draws = m.headToHead.draws || 0;
				h2hTotalMeetings += m.headToHead.matchesPlayed;
				h2hWins += teamWins;
				h2hLosses += oppWins;
				h2hDraws += draws;
				h2h = {
					played: m.headToHead.matchesPlayed,
					teamWins,
					opponentWins: oppWins,
					draws,
					label: draws > 0 ? `H2H ${teamWins}–${oppWins}–${draws}` : `H2H ${teamWins}–${oppWins}`,
				};
			}
			return {
				matchId: m.id,
				order: m.order,
				opponentId: oppId,
				opponentName: nameMap.get(oppId) || `Team #${oppId}`,
				winPercent: winPct,
				h2h,
				synthetic: Boolean(m.synthetic),
			};
		});

		const h2hSummary = {
			hasHistory: h2hTotalMeetings > 0,
			totalMeetings: h2hTotalMeetings,
			wins: h2hWins,
			losses: h2hLosses,
			draws: h2hDraws,
		};

		const recentForm = recentFormByTeam.get(teamId)?.recent || [];

		let headline = "";
		let state = "contending";
		if (spots <= 0) {
			state = "unavailable";
			headline = "At least 2 teams are required in the season to play a knockout stage.";
		} else if (isClinched) {
			state = "clinched";
			headline = `Clinched a Top ${spots} knockout spot with ${rec.points} pts (${formatSignedNet(rec.netPoints)} NET).`;
		} else if (isEliminated) {
			state = "eliminated";
			headline = `Eliminated — cannot finish inside the Top ${spots} even by winning out.`;
		} else if (teamRemaining.length === 0) {
			state = "waiting";
			headline = `Finished league play on ${rec.points} pts (${formatSignedNet(rec.netPoints)} NET); awaiting remaining results.`;
		} else if (safestCombo?.guaranteed) {
			headline =
				easiestCombo && easiestCombo.recordLabel !== safestCombo.recordLabel
					? `Go ${safestCombo.recordLabel} (${safestCombo.finalPoints} pts) to qualify outright, or down to ${easiestCombo.recordLabel} on NET.`
					: `Go ${safestCombo.recordLabel} (${safestCombo.finalPoints} pts) to qualify outright.`;
		} else if (easiestCombo) {
			headline = `Needs ${qualifyingCombos[0].recordLabel} (${qualifyingCombos[0].finalPoints} pts) and favorable NET / rival results.`;
		}

		const teamPlayerStats = playerStrength.byTeam.get(teamId) || null;
		const avgFixtureWin = fixtures.length
			? Math.round(fixtures.reduce((acc, f) => acc + f.winPercent, 0) / fixtures.length)
			: null;

		const factors = [
			{
				key: "season_form",
				label: "Season Standings & Form",
				active: rec.matchesPlayed > 0,
				summary:
					rec.matchesPlayed > 0
						? `${rec.points} pts · ${formatSignedNet(rec.netPoints)} NET (${rec.wins}W–${rec.draws}D–${rec.losses}L)`
						: "Awaiting first match",
				detail: "Weights points per match, NET coin differential, and recent match momentum.",
			},
			{
				key: "h2h",
				label: "Past Head-to-Head",
				active: h2hSummary.hasHistory,
				summary: h2hSummary.hasHistory
					? `${h2hSummary.wins}W–${h2hSummary.losses}L${h2hSummary.draws ? `–${h2hSummary.draws}D` : ""} vs remaining rivals`
					: "No prior meetings with remaining rivals",
				detail: "Uses all-time head-to-head win rate and coin margin across every past season.",
			},
			{
				key: "players",
				label:
					playerStrength.seasonsCount > 1
						? `Player Form (${playerStrength.seasonsCount} Seasons)`
						: "Player Form",
				active: Boolean(teamPlayerStats?.players?.length),
				summary: teamPlayerStats?.players?.length
					? `Avg impact ${teamPlayerStats.avgImpact >= 0 ? "+" : ""}${teamPlayerStats.avgImpact.toFixed(1)}/match across ${teamPlayerStats.players.length} players`
					: "No recorded player scorecards yet",
				detail: playerStrength.note,
			},
			{
				key: "schedule",
				label: "Remaining Schedule",
				active: fixtures.length > 0,
				summary: fixtures.length
					? `${fixtures.length} left · avg ${avgFixtureWin}% win chance`
					: "All league matches played",
				detail: "Simulates remaining league fixtures to estimate Top-" + spots + " and #1 seed odds.",
			},
		];

		byTeam.set(teamId, {
			teamId,
			teamName: nameMap.get(teamId) || `Team #${teamId}`,
			rank,
			spots,
			inQualifyingSpotNow: spots > 0 && rank <= spots,
			state,
			isClinched,
			isEliminated,
			probability: probInfo.probability,
			topSeedProbability: probInfo.topSeedProbability,
			headline,
			scheduleGenerated,
			current: {
				matchesPlayed: rec.matchesPlayed,
				wins: rec.wins,
				draws: rec.draws,
				losses: rec.losses,
				points: rec.points,
				netPoints: rec.netPoints,
				netPointsFormatted: formatSignedNet(rec.netPoints),
				cutPoints: cutStanding ? cutStanding.points : 0,
				cutNetPoints: cutStanding ? cutStanding.netPoints : 0,
			},
			recentForm,
			directPath: safestCombo,
			minimumPath: easiestCombo,
			h2hSummary,
			factors,
			remainingCount: teamRemaining.length,
			remainingFixtures: fixtures,
			combinations,
			qualifyingCombinations: qualifyingCombos,
			playerStatsAvailable: playerStrength.available,
			playerStatsSeasonsCount: playerStrength.seasonsCount || 0,
			playerStatsNote: playerStrength.note,
			teamPlayerStats,
		});
	}

	return {
		leagueOpen,
		predictionsReady,
		everyTeamPlayedAtLeastOne,
		teamsPlayedCount,
		totalTeamsCount: teamIds.length,
		scheduleGenerated,
		totalLeagueMatches: leagueMatches.length,
		playedLeagueMatches: playedCount,
		remainingLeagueMatches: remainingMatches.length,
		format: formatInfo,
		standings: currentOrdered.map((r, idx) => ({
			rank: idx + 1,
			teamId: r.teamId,
			teamName: nameMap.get(r.teamId) || `Team #${r.teamId}`,
			matchesPlayed: r.matchesPlayed,
			wins: r.wins,
			draws: r.draws,
			losses: r.losses,
			points: r.points,
			netPoints: r.netPoints,
		})),
		byTeam,
	};
}
