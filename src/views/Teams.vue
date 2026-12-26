<template>
	<div id="teams-wrapper" class="page-container">
		<div class="teams-shell d-flex flex-column">
			<header class="page-heading">
				<div>
					<span class="page-eyebrow">Squads</span>
					<h1 class="page-title">Teams</h1>
					<p class="page-subtitle">Season-wise lineup, roster overview, and live knockout qualification paths</p>
				</div>
				<div class="page-filters">
					<el-select
						v-model="selectedSeason"
						placeholder="Select Season"
						class="season-select"
						size="large"
						:popper-options="dropdownPopperOptions"
						@change="fetchRosterForSeason"
					>
						<el-option
							v-for="item in seasons"
							:key="item.id"
							:label="item.name"
							:value="item.id"
						/>
					</el-select>
				</div>
			</header>

			<div v-loading="loading" id="teams-body">
				<div v-if="!loading && showKnockoutBanner && knockoutAnalysis.format.spots > 0" class="ko-season-banner">
					<div class="ko-season-banner-main">
						<span class="ko-banner-pill">Knockout Race Live</span>
						<span class="ko-banner-title">{{ knockoutAnalysis.format.title }}</span>
						<span class="ko-banner-sub">{{ knockoutAnalysis.format.summary }}</span>
					</div>
					<div class="ko-season-banner-meta">
						<span>
							<strong>{{ knockoutAnalysis.playedLeagueMatches }}</strong> / {{ knockoutAnalysis.totalLeagueMatches }}
							league matches played
						</span>
					</div>
				</div>

				<div v-if="!loading && teams.length > 0" class="teams-grid">
					<div
						v-for="team in teams"
						:key="team.id"
						class="team-card"
					>
						<div class="team-head">
							<EntityImage :src="team.logo_url || ''" :name="team.name" kind="team" class="team-logo" />
							<div class="team-head-copy">
								<div class="team-name-row">
									<div class="team-name poppins-semibold">{{ team.name }}</div>
									<span
										v-if="getChampionSeasons(team.id).length > 0"
										class="champion-badges"
									>
										<span
											v-for="(seasonName, idx) in getChampionSeasons(team.id)"
											:key="`${team.id}-${seasonName}-${idx}`"
											class="champion-trophy"
											:title="seasonName"
										>
											&#127942;
										</span>
									</span>
								</div>
								<div class="team-slogan">{{ team.slogan || "No slogan available" }}</div>
							</div>

							<button
								v-if="canShowTeamKnockoutInfo(team.id)"
								type="button"
								class="ko-info-btn"
								:class="teamKnockoutStateClass(team.id)"
								:title="`View ${team.name} knockout qualification scenarios and probability`"
								:aria-label="`View ${team.name} knockout qualification scenarios and probability`"
								@click="openKnockoutModal(team.id)"
							>
								<el-icon class="ko-info-icon"><InfoFilled /></el-icon>
								<span class="ko-info-pct">{{ teamKnockoutSummary(team.id)?.probability ?? 0 }}%</span>
								<span class="ko-info-label">Knockout Path</span>
							</button>
						</div>

						<div class="team-divider"></div>

						<div class="player-list">
							<div
								v-for="(player, index) in teamSlots(team.id)"
								:key="player ? player.player_id : `tbd-${team.id}-${index}`"
								class="player-item"
								:class="{ 'is-open': !player }"
							>
								<EntityImage v-if="player" :src="player.avatar_url || ''" :name="playerName(player)" kind="player" class="player-avatar" />
								<span v-else class="player-avatar is-open" aria-hidden="true"></span>
								<div class="player-name">{{ player ? playerName(player) : "TBD" }}</div>
							</div>
						</div>
					</div>
				</div>
				<div v-else-if="!loading" class="empty-state">No teams found.</div>
			</div>
		</div>

		<el-dialog
			v-model="knockoutDialogVisible"
			:title="activeTeamAnalysis ? `${activeTeamAnalysis.teamName} · Knockout Qualification Path` : 'Knockout Qualification Path'"
			width="min(780px, 95vw)"
			align-center
			class="ko-dialog"
		>
			<div v-if="activeTeamAnalysis" class="ko-modal-body">
				<!-- Top hero card: Probability + current standing + status -->
				<div class="ko-hero" :class="`is-${activeTeamAnalysis.state}`">
					<div class="ko-hero-left">
						<div class="ko-status-row">
							<span class="ko-status-badge" :class="`is-${activeTeamAnalysis.state}`">
								{{ statusBadgeLabel(activeTeamAnalysis) }}
							</span>
							<span class="ko-rank-chip">
								Current Rank: <strong>#{{ activeTeamAnalysis.rank }}</strong> of {{ knockoutAnalysis.format.teamCount }}
								(Top {{ activeTeamAnalysis.spots }} qualify)
							</span>
						</div>
						<p class="ko-headline">{{ activeTeamAnalysis.headline }}</p>
						<div class="ko-stat-strip">
							<div class="ko-stat-pill">
								<span class="ko-stat-k">Played</span>
								<span class="ko-stat-v">{{ activeTeamAnalysis.current.matchesPlayed }}</span>
							</div>
							<div class="ko-stat-pill">
								<span class="ko-stat-k">W – D – L</span>
								<span class="ko-stat-v">
									{{ activeTeamAnalysis.current.wins }} – {{ activeTeamAnalysis.current.draws }} – {{ activeTeamAnalysis.current.losses }}
								</span>
							</div>
							<div class="ko-stat-pill">
								<span class="ko-stat-k">Points</span>
								<span class="ko-stat-v">{{ activeTeamAnalysis.current.points }}</span>
							</div>
							<div class="ko-stat-pill">
								<span class="ko-stat-k">NET Coins</span>
								<span
									class="ko-stat-v"
									:class="{
										'is-pos': activeTeamAnalysis.current.netPoints > 0,
										'is-neg': activeTeamAnalysis.current.netPoints < 0,
									}"
								>
									{{ activeTeamAnalysis.current.netPointsFormatted }}
								</span>
							</div>
							<div class="ko-stat-pill">
								<span class="ko-stat-k">Remaining</span>
								<span class="ko-stat-v">{{ activeTeamAnalysis.remainingCount }}</span>
							</div>
						</div>
					</div>

					<div class="ko-prob-box">
						<div class="ko-prob-num">{{ activeTeamAnalysis.probability }}<span>%</span></div>
						<div class="ko-prob-caption">Knockout Chance</div>
						<div v-if="activeTeamAnalysis.topSeedProbability > 0" class="ko-prob-sub">
							#1 Seed Chance: <strong>{{ activeTeamAnalysis.topSeedProbability }}%</strong>
						</div>
					</div>
				</div>

				<!-- Season Knockout Format Blueprint -->
				<section class="ko-section">
					<div class="ko-section-head">
						<h3>Season Knockout Format ({{ knockoutAnalysis.format.teamCount }} Teams)</h3>
						<span class="ko-format-badge">{{ knockoutAnalysis.format.title }}</span>
					</div>
					<p class="ko-section-desc">{{ knockoutAnalysis.format.summary }}</p>
					<div v-if="knockoutAnalysis.format.steps.length" class="ko-steps-grid">
						<div
							v-for="(step, idx) in knockoutAnalysis.format.steps"
							:key="step.stage"
							class="ko-step-card"
						>
							<div class="ko-step-head">
								<span class="ko-step-index">{{ idx + 1 }}</span>
								<strong>{{ step.stage }}</strong>
							</div>
							<div class="ko-step-matchup">{{ step.matchup }}</div>
							<div class="ko-step-detail">{{ step.detail }}</div>
						</div>
					</div>
				</section>

				<!-- Win / Loss / Draw & NET Points Combinations Table -->
				<section class="ko-section">
					<div class="ko-section-head">
						<h3>Win / Loss &amp; NET Points Qualification Combinations</h3>
						<span class="ko-section-tag">
							{{ activeTeamAnalysis.remainingCount }} remaining league
							{{ activeTeamAnalysis.remainingCount === 1 ? "match" : "matches" }}
						</span>
					</div>

					<div v-if="activeTeamAnalysis.isEliminated" class="ko-eliminated-callout" role="alert">
						<strong>Knockout Stage Out of Reach:</strong>
						{{ activeTeamAnalysis.teamName }} cannot finish in the Top {{ activeTeamAnalysis.spots }} under any
						remaining win, draw, loss, or NET coin margin combination.
					</div>

					<div v-else-if="activeTeamAnalysis.isClinched && activeTeamAnalysis.remainingCount === 0" class="ko-clinched-callout">
						<strong>Knockout Berth Clinched:</strong>
						{{ activeTeamAnalysis.teamName }} has completed all league fixtures and is locked into the Top
						{{ activeTeamAnalysis.spots }}.
					</div>

					<div v-if="activeTeamAnalysis.combinations.length > 0" class="ko-combo-table-wrap">
						<table class="ko-combo-table">
							<thead>
								<tr>
									<th>Remaining Record</th>
									<th>Final Points</th>
									<th>Possible Final NET</th>
									<th>Outcome</th>
									<th>NET Points &amp; Tie-Break Requirement</th>
								</tr>
							</thead>
							<tbody>
								<tr
									v-for="combo in activeTeamAnalysis.combinations"
									:key="combo.recordLabel"
									:class="{
										'is-guaranteed': combo.status === 'guaranteed',
										'is-contending': combo.status === 'outright_or_net' || combo.status === 'net_tiebreak',
										'is-out': !combo.qualifies,
									}"
								>
									<td class="ko-col-record">
										<strong>{{ combo.recordLabel }}</strong>
									</td>
									<td class="ko-col-pts">
										<strong>{{ combo.finalPoints }}</strong> pts
										<small v-if="combo.addedPoints > 0">(+{{ combo.addedPoints }})</small>
									</td>
									<td class="ko-col-net">
										<span v-if="combo.minPossibleNet === combo.maxPossibleNet">
											{{ formatNet(combo.minPossibleNet) }}
										</span>
										<span v-else>
											{{ formatNet(combo.minPossibleNet) }} to {{ formatNet(combo.maxPossibleNet) }}
										</span>
									</td>
									<td>
										<span class="ko-combo-pill" :class="`is-${combo.status}`">
											{{ comboStatusLabel(combo.status) }}
										</span>
									</td>
									<td class="ko-col-req">{{ combo.netRequirementText }}</td>
								</tr>
							</tbody>
						</table>
					</div>
				</section>

				<!-- Remaining Fixtures & Player Stats Algorithm Breakdown -->
				<div class="ko-bottom-grid">
					<section class="ko-section">
						<div class="ko-section-head">
							<h3>Remaining League Fixtures</h3>
						</div>
						<div v-if="activeTeamAnalysis.remainingFixtures.length" class="ko-fixture-list">
							<div
								v-for="fix in activeTeamAnalysis.remainingFixtures"
								:key="fix.matchId"
								class="ko-fixture-item"
							>
								<div>
									<span class="ko-fixture-order">
										{{ fix.synthetic ? "Unscheduled" : `Match #${fix.order}` }}
									</span>
									<strong class="ko-fixture-opp">vs {{ fix.opponentName }}</strong>
								</div>
								<span class="ko-fixture-prob" :title="'Estimated win probability against ' + fix.opponentName">
									{{ fix.winPercent }}% win est.
								</span>
							</div>
						</div>
						<p v-else class="ko-muted-note">All league matches for {{ activeTeamAnalysis.teamName }} have been played.</p>
					</section>

					<section class="ko-section">
						<div class="ko-section-head">
							<h3>Probability Model Inputs</h3>
						</div>
						<p class="ko-muted-note">{{ activeTeamAnalysis.playerStatsNote }}</p>
						<div v-if="activeTeamAnalysis.teamPlayerStats?.players?.length" class="ko-player-stats-list">
							<div
								v-for="pl in activeTeamAnalysis.teamPlayerStats.players"
								:key="pl.playerId"
								class="ko-player-stat-row"
							>
								<span class="ko-pl-name">{{ pl.name }}</span>
								<span class="ko-pl-metrics">
									{{ pl.coinsPocketed }}c · {{ pl.fines }}f · {{ pl.matchesPlayed }}m
									(<strong>{{ pl.impactPerMatch >= 0 ? `+${pl.impactPerMatch.toFixed(1)}` : pl.impactPerMatch.toFixed(1) }}</strong>/m)
								</span>
							</div>
						</div>
						<div v-else class="ko-fallback-badge">
							Fallback active: using played match points, NET coin differential, and remaining schedule balance.
						</div>
					</section>
				</div>
			</div>
		</el-dialog>
	</div>
</template>

<script setup>
import { InfoFilled } from "@element-plus/icons-vue";
import { playerName } from "@/utils/media";
import EntityImage from "@/components/EntityImage.vue";
import { ref, computed, onMounted, watch } from "vue";
import { useSeasonStore } from "@/store/seasonStore";
import { useTeamStore } from "@/store/teamStore";
import { useRosterStore } from "@/store/rosterStore";
import { seasonService } from "@/services/seasonService";
import { statsService } from "@/services/statsService";
import { isSeasonFinished } from "@/utils/season";
import { buildSeasonKnockoutAnalysis } from "@/utils/knockoutPath";
import { resolveSeasonTeams } from "@/utils/seasonTeams";
import { settlePageLoader } from "@/utils/common";
import { areas } from "@/utils/realtimeRules";
import { useLive } from "@/utils/useLive";

const seasonStore = useSeasonStore();
const teamStore = useTeamStore();
const rosterStore = useRosterStore();
const selectedSeason = ref(null);
const seasons = ref([]);
const loading = ref(false);
const seasonTeams = ref([]);
const seasonRosters = ref([]);
const seasonStandings = ref([]);
const seasonMatches = ref([]);
const seasonPlayerStats = ref([]);
const seasonTableStatus = ref(null);
const championSeasonsByTeamId = ref(new Map());
const knockoutDialogVisible = ref(false);
const selectedKnockoutTeamId = ref(null);
let rosterRequest = 0;
const dropdownPopperOptions = ref({
	placement: "bottom-start",
	modifiers: [
		{
			name: "flip",
			enabled: false,
		},
	],
});

const rosterByTeamId = computed(() => {
	const map = new Map();
	for (const teamHistory of seasonRosters.value || []) {
		map.set(teamHistory.team_id, teamHistory.players || []);
	}
	return map;
});

const teams = computed(() => resolveSeasonTeams(seasonTeams.value, teamStore.teams));

const seasonParticipantTeams = computed(() => {
	const ids = new Set();
	for (const row of seasonStandings.value || []) {
		if (row?.team_id) ids.add(Number(row.team_id));
	}
	for (const r of seasonRosters.value || []) {
		if (r?.team_id) ids.add(Number(r.team_id));
	}
	for (const m of seasonMatches.value || []) {
		const t1 = Number(m?.team1_id ?? m?.team1);
		const t2 = Number(m?.team2_id ?? m?.team2);
		if (t1 > 0) ids.add(t1);
		if (t2 > 0) ids.add(t2);
	}
	if (ids.size === 0) return teams.value;
	return teams.value.filter((t) => ids.has(Number(t.id)));
});

const selectedSeasonObj = computed(() =>
	(seasons.value || []).find((s) => s.id === selectedSeason.value) || null,
);

const knockoutAnalysis = computed(() =>
	buildSeasonKnockoutAnalysis({
		teams: seasonParticipantTeams.value,
		standings: seasonStandings.value,
		matches: seasonMatches.value,
		playerStats: seasonPlayerStats.value,
		seasonStatus:
			isSeasonFinished(selectedSeasonObj.value) ? 3 : seasonTableStatus.value,
	}),
);

const showKnockoutBanner = computed(() => Boolean(selectedSeason.value && knockoutAnalysis.value.leagueOpen));

const canShowTeamKnockoutInfo = (teamId) => {
	if (!selectedSeason.value || !knockoutAnalysis.value.leagueOpen) return false;
	return knockoutAnalysis.value.byTeam.has(Number(teamId));
};

const teamKnockoutSummary = (teamId) => knockoutAnalysis.value.byTeam.get(Number(teamId)) || null;

const teamKnockoutStateClass = (teamId) => {
	const info = teamKnockoutSummary(teamId);
	if (!info) return "";
	return `is-${info.state}`;
};

const activeTeamAnalysis = computed(() =>
	selectedKnockoutTeamId.value != null
		? knockoutAnalysis.value.byTeam.get(Number(selectedKnockoutTeamId.value)) || null
		: null,
);

const openKnockoutModal = (teamId) => {
	selectedKnockoutTeamId.value = Number(teamId);
	knockoutDialogVisible.value = true;
};

const statusBadgeLabel = (analysis) => {
	if (!analysis) return "";
	if (analysis.isClinched) return "Clinched Knockout";
	if (analysis.isEliminated) return "Eliminated";
	if (analysis.inQualifyingSpotNow) return "In Qualifying Position";
	return "In Contention";
};

const comboStatusLabel = (status) => {
	if (status === "guaranteed") return "Direct Qualification";
	if (status === "outright_or_net") return "Points or NET Tie-Break";
	if (status === "net_tiebreak") return "Via NET Points";
	return "Not Enough";
};

const formatNet = (val) => {
	const num = Number(val) || 0;
	return num > 0 ? `+${num}` : `${num}`;
};

const getTeamPlayers = (teamId) => rosterByTeamId.value.get(teamId) || [];

const teamSlots = (teamId) => {
	const slots = [...getTeamPlayers(teamId)];
	while (slots.length < 2) slots.push(null);
	return slots;
};

const getChampionSeasons = (teamId) => championSeasonsByTeamId.value.get(teamId) || [];

const fetchRosterForSeason = async (options) => {
	const quiet = Boolean(options && options.quiet);
	if (!selectedSeason.value) {
		seasonRosters.value = [];
		seasonStandings.value = [];
		seasonMatches.value = [];
		seasonPlayerStats.value = [];
		return;
	}

	if (!quiet) loading.value = true;
	const seasonId = selectedSeason.value;
	try {
		seasonStore.setSeason(seasonId);
		const [rosterRes, tableRes, scheduleRes, playerStatsRes] = await Promise.allSettled([
			quiet || !rosterStore.teams.has(seasonId)
				? rosterStore.fetchTeamDetails(seasonId)
				: Promise.resolve(),
			seasonService.getLeagueTable(seasonId),
			seasonService.getSchedule(seasonId),
			statsService.getSeasonPlayerStats(seasonId),
		]);

		if (rosterRes.status === "fulfilled") {
			seasonRosters.value = rosterStore.teams.get(seasonId) || [];
		} else if (!quiet) {
			seasonRosters.value = [];
		}

		if (tableRes.status === "fulfilled") {
			const tableData = tableRes.value?.data || {};
			seasonStandings.value = tableData.standings || [];
			seasonTableStatus.value = tableData.season_status ?? null;
		} else if (!quiet) {
			seasonStandings.value = [];
			seasonTableStatus.value = null;
		}

		if (scheduleRes.status === "fulfilled") {
			seasonMatches.value = scheduleRes.value?.data?.matches || [];
		} else if (!quiet) {
			seasonMatches.value = [];
		}

		if (playerStatsRes.status === "fulfilled") {
			seasonPlayerStats.value = playerStatsRes.value?.data?.players || [];
		} else {
			seasonPlayerStats.value = [];
		}
	} catch (error) {
		console.error("Failed to fetch team rosters and knockout context", error);
		if (!quiet) {
			seasonRosters.value = [];
			seasonStandings.value = [];
			seasonMatches.value = [];
			seasonPlayerStats.value = [];
		}
	} finally {
		if (!quiet) loading.value = false;
	}
};

const fetchChampionCounts = async () => {
	const completedSeasons = (seasonStore.seasons || []).filter(isSeasonFinished);
	if (completedSeasons.length === 0) {
		championSeasonsByTeamId.value = new Map();
		return;
	}

	const results = await Promise.allSettled(
		completedSeasons.map((season) => seasonService.getLeagueTable(season.id)),
	);
	const championSeasons = new Map();

	for (let index = 0; index < results.length; index++) {
		const result = results[index];
		if (result.status !== "fulfilled") {
			continue;
		}
		const seasonName = completedSeasons[index]?.name;
		const winnerId = result.value?.data?.winner_id;
		if (!winnerId || !seasonName) {
			continue;
		}
		const wonSeasons = championSeasons.get(winnerId) || [];
		championSeasons.set(winnerId, [...wonSeasons, seasonName]);
	}

	championSeasonsByTeamId.value = championSeasons;
};

useLive(() => Promise.all([fetchRosterForSeason({ quiet: true }), fetchChampionCounts()]), {
	areas: areas.teams,
});

watch(
	() => seasonStore.visibleSeasons,
	(next) => {
		seasons.value = next;
	},
);

onMounted(() =>
	settlePageLoader(async () => {
		seasons.value = seasonStore.visibleSeasons;
		selectedSeason.value = seasonStore.selectedSeason;
		await Promise.all([fetchRosterForSeason(), fetchChampionCounts()]);
	}),
);
</script>

<style scoped lang="scss">
::v-deep(.el-select__wrapper.is-focused),
::v-deep(.el-input__wrapper.is-focus) {
	box-shadow: 0 0 0 1px var(--el-border-color) inset;
}

.teams-shell {
	width: 100%;
}

#teams-body {
	min-height: 220px;
	border: 1px solid var(--pl-body-line);
	padding: clamp(10px, 2vw, 16px);
	border-radius: var(--cpl-radius-lg);
	background: var(--pl-body-bg);
	box-shadow: var(--pl-body-shadow);
}

.ko-season-banner {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px 16px;
	margin-bottom: 14px;
	padding: 10px 14px;
	border-radius: 12px;
	border: 1px solid var(--pl-line);
	background: var(--pl-sunken);
}

.ko-season-banner-main {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px 10px;
	min-width: 0;
}

.ko-banner-pill {
	display: inline-flex;
	align-items: center;
	padding: 3px 9px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	background: rgba(245, 184, 46, 0.2);
	color: var(--pl-ink);
	border: 1px solid rgba(245, 184, 46, 0.45);
}

.ko-banner-title {
	font-size: 13px;
	font-weight: 700;
	color: var(--pl-ink);
}

.ko-banner-sub {
	font-size: 12px;
	color: var(--pl-muted);
}

.ko-season-banner-meta {
	font-size: 12px;
	color: var(--pl-ink-2);
}

.teams-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 14px;
}

.team-card {
	border: 1px solid var(--pl-line);
	border-radius: 12px;
	padding: 12px;
	background: var(--pl-card);
	min-width: 0;
	transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.team-card:hover {
	transform: translateY(-2px);
	box-shadow: 0 12px 20px rgba(17, 63, 103, 0.08);
}

.team-head {
	display: grid;
	grid-template-columns: auto 1fr auto;
	align-items: center;
	gap: 10px;
}

.team-head-copy {
	min-width: 0;
}

.team-logo {
	width: 44px;
	height: 44px;
	border-radius: 50%;
	object-fit: cover;
	border: 2px solid var(--pl-sunken);
}

.team-name {
	font-size: 16px;
	color: var(--pl-ink);
}

.team-name-row {
	display: flex;
	align-items: center;
	gap: 6px;
}

.champion-badges {
	display: inline-flex;
	align-items: center;
	gap: 2px;
}

.champion-trophy {
	font-size: 12px;
	line-height: 1;
}

.team-slogan {
	font-size: 12px;
	color: var(--pl-muted);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.ko-info-btn {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 5px 10px;
	border-radius: 999px;
	border: 1px solid var(--pl-line);
	background: var(--pl-sunken);
	color: var(--pl-ink);
	font-size: 11.5px;
	font-weight: 600;
	cursor: pointer;
	transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
	white-space: nowrap;

	&:hover {
		transform: translateY(-1px);
		border-color: rgba(245, 184, 46, 0.7);
	}

	&.is-clinched {
		border-color: rgba(22, 163, 74, 0.45);
		background: rgba(22, 163, 74, 0.12);
	}

	&.is-eliminated {
		border-color: rgba(220, 38, 38, 0.4);
		background: rgba(220, 38, 38, 0.1);
		opacity: 0.88;
	}
}

.ko-info-icon {
	font-size: 14px;
	color: #d99b16;
}

.ko-info-pct {
	font-weight: 700;
}

.ko-info-label {
	font-size: 11px;
	color: var(--pl-muted);
}

.team-divider {
	margin: 10px 0;
	border-top: 1px dashed var(--pl-line);
}

.player-list {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 8px;
}

.player-item {
	display: flex;
	align-items: center;
	gap: 8px;
	border: 1px solid var(--pl-line-soft);
	background: var(--pl-sunken);
	border-radius: 10px;
	padding: 6px;
}

.player-avatar {
	width: 28px;
	height: 28px;
	border-radius: 50%;
	object-fit: cover;
}

.player-avatar.is-open {
	border: 1px dashed var(--pl-line);
	background: transparent;
}

.player-item.is-open .player-name {
	color: var(--pl-muted);
}

.player-name {
	font-size: 12px;
	color: var(--pl-ink-2);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.empty-state {
	color: var(--pl-muted);
	font-size: 13px;
	text-align: center;
	padding: 12px 0;
}

/* Knockout Dialog Styles */
.ko-modal-body {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.ko-hero {
	display: grid;
	grid-template-columns: 1fr auto;
	gap: 16px;
	align-items: center;
	padding: 14px 16px;
	border-radius: 12px;
	border: 1px solid var(--pl-line);
	background: var(--pl-sunken);
}

.ko-status-row {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	margin-bottom: 6px;
}

.ko-status-badge {
	display: inline-block;
	padding: 3px 10px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	background: rgba(245, 184, 46, 0.22);
	color: var(--pl-ink);

	&.is-clinched {
		background: rgba(22, 163, 74, 0.2);
		color: #15803d;
	}

	&.is-eliminated {
		background: rgba(220, 38, 38, 0.18);
		color: #b91c1c;
	}
}

.ko-rank-chip {
	font-size: 12.5px;
	color: var(--pl-ink-2);
}

.ko-headline {
	margin: 0 0 10px;
	font-size: 13.5px;
	line-height: 1.45;
	color: var(--pl-ink);
	font-weight: 500;
}

.ko-stat-strip {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.ko-stat-pill {
	display: flex;
	flex-direction: column;
	padding: 5px 10px;
	border-radius: 8px;
	background: var(--pl-card);
	border: 1px solid var(--pl-line-soft);
	min-width: 72px;
}

.ko-stat-k {
	font-size: 10.5px;
	color: var(--pl-muted);
	text-transform: uppercase;
}

.ko-stat-v {
	font-size: 13px;
	font-weight: 700;
	color: var(--pl-ink);

	&.is-pos {
		color: #15803d;
	}

	&.is-neg {
		color: #b91c1c;
	}
}

.ko-prob-box {
	text-align: center;
	padding: 10px 16px;
	border-radius: 12px;
	background: var(--pl-card);
	border: 1px solid var(--pl-line);
	min-width: 128px;
}

.ko-prob-num {
	font-size: 30px;
	font-weight: 800;
	line-height: 1.05;
	color: var(--pl-ink);

	span {
		font-size: 16px;
		font-weight: 700;
	}
}

.ko-prob-caption {
	font-size: 11px;
	font-weight: 600;
	color: var(--pl-muted);
	margin-top: 2px;
}

.ko-prob-sub {
	font-size: 11px;
	color: var(--pl-ink-2);
	margin-top: 4px;
}

.ko-section {
	border: 1px solid var(--pl-line);
	border-radius: 12px;
	padding: 12px 14px;
	background: var(--pl-card);
}

.ko-section-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px;
	margin-bottom: 6px;

	h3 {
		margin: 0;
		font-size: 14px;
		font-weight: 700;
		color: var(--pl-ink);
	}
}

.ko-format-badge,
.ko-section-tag {
	font-size: 11.5px;
	font-weight: 600;
	padding: 2px 8px;
	border-radius: 999px;
	background: var(--pl-sunken);
	color: var(--pl-ink-2);
	border: 1px solid var(--pl-line-soft);
}

.ko-section-desc {
	margin: 0 0 10px;
	font-size: 12.5px;
	color: var(--pl-muted);
}

.ko-steps-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
	gap: 8px;
}

.ko-step-card {
	padding: 9px 10px;
	border-radius: 10px;
	border: 1px solid var(--pl-line-soft);
	background: var(--pl-sunken);
}

.ko-step-head {
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: 12.5px;
	color: var(--pl-ink);
	margin-bottom: 3px;
}

.ko-step-index {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 18px;
	height: 18px;
	border-radius: 50%;
	font-size: 11px;
	font-weight: 700;
	background: rgba(245, 184, 46, 0.25);
	color: var(--pl-ink);
}

.ko-step-matchup {
	font-size: 12px;
	font-weight: 700;
	color: var(--pl-ink-2);
	margin-bottom: 2px;
}

.ko-step-detail {
	font-size: 11.5px;
	color: var(--pl-muted);
	line-height: 1.35;
}

.ko-eliminated-callout,
.ko-clinched-callout {
	padding: 10px 12px;
	border-radius: 10px;
	font-size: 12.5px;
	margin-bottom: 10px;
}

.ko-eliminated-callout {
	background: rgba(220, 38, 38, 0.1);
	border: 1px solid rgba(220, 38, 38, 0.35);
	color: #991b1b;
}

.ko-clinched-callout {
	background: rgba(22, 163, 74, 0.1);
	border: 1px solid rgba(22, 163, 74, 0.35);
	color: #166534;
}

.ko-combo-table-wrap {
	overflow-x: auto;
}

.ko-combo-table {
	width: 100%;
	border-collapse: collapse;
	font-size: 12.5px;

	th,
	td {
		padding: 8px 10px;
		text-align: left;
		border-bottom: 1px solid var(--pl-line-soft);
	}

	th {
		font-size: 11px;
		text-transform: uppercase;
		color: var(--pl-muted);
		font-weight: 700;
	}

	tr.is-out {
		opacity: 0.62;
	}
}

.ko-combo-pill {
	display: inline-block;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	white-space: nowrap;

	&.is-guaranteed {
		background: rgba(22, 163, 74, 0.16);
		color: #15803d;
	}

	&.is-outright_or_net,
	&.is-net_tiebreak {
		background: rgba(245, 184, 46, 0.22);
		color: #9a6709;
	}

	&.is-eliminated {
		background: rgba(148, 163, 184, 0.2);
		color: var(--pl-muted);
	}
}

.ko-bottom-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 12px;
}

.ko-fixture-list,
.ko-player-stats-list {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.ko-fixture-item,
.ko-player-stat-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 6px 10px;
	border-radius: 8px;
	background: var(--pl-sunken);
	border: 1px solid var(--pl-line-soft);
	font-size: 12px;
}

.ko-fixture-order {
	font-size: 11px;
	color: var(--pl-muted);
	margin-right: 6px;
}

.ko-fixture-prob {
	font-weight: 700;
	font-size: 11.5px;
	color: var(--pl-ink-2);
}

.ko-muted-note {
	margin: 0 0 8px;
	font-size: 12px;
	color: var(--pl-muted);
}

.ko-fallback-badge {
	padding: 8px 10px;
	border-radius: 8px;
	background: var(--pl-sunken);
	border: 1px dashed var(--pl-line);
	font-size: 12px;
	color: var(--pl-ink-2);
}

@media (min-width: 1200px) {
	.teams-grid {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
}

@media (max-width: 767.98px) {
	.teams-grid,
	.ko-bottom-grid,
	.ko-hero {
		grid-template-columns: 1fr;
	}

	.ko-info-label {
		display: none;
	}
}

@media (max-width: 399.98px) {
	.player-list {
		grid-template-columns: 1fr;
	}
}
</style>
