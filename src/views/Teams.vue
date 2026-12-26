<template>
	<div id="teams-wrapper" class="page-container">
		<div class="teams-shell d-flex flex-column">
			<header class="page-heading">
				<div>
					<span class="page-eyebrow">Squads</span>
					<h1 class="page-title">Teams</h1>
					<p class="page-subtitle">Season-wise lineup, roster overview, and knockout qualification predictor</p>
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
				<!-- Case 1: League is open, waiting until every team has played >= 1 match -->
				<div
					v-if="!loading && showWaitingUnlockStrip"
					class="ko-unlock-strip"
				>
					<div class="ko-unlock-copy">
						<span class="ko-unlock-dot" aria-hidden="true"></span>
						<span>
							Knockout predictor unlocks once every team plays at least <strong>1 match</strong>
						</span>
					</div>
					<div class="ko-unlock-progress">
						<span class="ko-unlock-count">
							<strong>{{ knockoutAnalysis.teamsPlayedCount }}</strong> / {{ knockoutAnalysis.totalTeamsCount }} teams ready
						</span>
						<div class="ko-unlock-bar" aria-hidden="true">
							<div
								class="ko-unlock-fill"
								:style="{ width: `${unlockProgressPercent}%` }"
							></div>
						</div>
					</div>
				</div>

				<!-- Case 2: Every team has played >= 1 match — compact Knockout Race Strip -->
				<div
					v-else-if="!loading && showKnockoutPredictor"
					class="ko-race-wrap"
				>
					<div class="ko-race-strip">
						<div class="ko-race-left">
							<span class="ko-live-dot" aria-hidden="true"></span>
							<span class="ko-race-title">Knockout Race</span>
							<span class="ko-race-sep" aria-hidden="true">·</span>
							<span class="ko-race-meta">Top {{ knockoutAnalysis.format.spots }} qualify</span>
							<span class="ko-race-sep" aria-hidden="true">·</span>
							<span class="ko-race-meta">
								<strong>{{ knockoutAnalysis.playedLeagueMatches }}</strong>/{{ knockoutAnalysis.totalLeagueMatches }} played
							</span>
						</div>
						<div class="ko-race-right">
							<span class="ko-race-signals">Form · H2H · {{ seasonsAnalyzedLabel }}</span>
							<button
								type="button"
								class="ko-format-toggle"
								:aria-expanded="showFormatDetails"
								@click="showFormatDetails = !showFormatDetails"
							>
								<span>Format</span>
								<el-icon class="ko-format-chevron" :class="{ 'is-open': showFormatDetails }">
									<ArrowDown />
								</el-icon>
							</button>
						</div>
					</div>

					<div v-if="showFormatDetails && knockoutAnalysis.format.steps.length" class="ko-format-drawer">
						<div
							v-for="(step, idx) in knockoutAnalysis.format.steps"
							:key="step.stage"
							class="ko-format-chip"
						>
							<span class="ko-format-idx">{{ idx + 1 }}</span>
							<span class="ko-format-stage">{{ step.stage }}</span>
							<span class="ko-format-matchup">{{ step.matchup }}</span>
						</div>
					</div>
				</div>

				<!-- Teams Grid -->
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

						<!-- Clean clickable Knockout Odds Footer (only once predictionsReady) -->
						<button
							v-if="canShowTeamKnockoutInfo(team.id)"
							type="button"
							class="ko-card-footer"
							:class="teamToneClass(team.id)"
							:aria-label="`Open knockout race predictor for ${team.name}`"
							@click="openKnockoutModal(team.id)"
						>
							<div class="ko-footer-top">
								<div class="ko-footer-left">
									<span class="ko-footer-rank">#{{ teamKnockoutSummary(team.id).rank }}</span>
									<span class="ko-footer-dot" aria-hidden="true"></span>
									<span class="ko-footer-status">{{ shortStatusLabel(teamKnockoutSummary(team.id)) }}</span>
								</div>
								<div class="ko-footer-right">
									<span class="ko-footer-pct">{{ teamKnockoutSummary(team.id).probability }}%</span>
									<el-icon class="ko-footer-arrow"><ArrowRight /></el-icon>
								</div>
							</div>
							<div class="ko-footer-track" aria-hidden="true">
								<div
									class="ko-footer-fill"
									:style="{ width: `${Math.max(4, teamKnockoutSummary(team.id).probability)}%` }"
								></div>
							</div>
						</button>
					</div>
				</div>
				<div v-else-if="!loading" class="empty-state">No teams are assigned to this season yet.</div>
			</div>
		</div>

		<!-- Redesigned Clean Tabbed Predictor Modal -->
		<el-dialog
			v-model="knockoutDialogVisible"
			width="min(680px, 95vw)"
			align-center
			class="ko-dialog"
			:show-close="true"
		>
			<template #header>
				<div v-if="activeTeamAnalysis" class="ko-dlg-head">
					<EntityImage
						:src="activeTeamObj?.logo_url || ''"
						:name="activeTeamAnalysis.teamName"
						kind="team"
						class="ko-dlg-logo"
					/>
					<div class="ko-dlg-title-block">
						<div class="ko-dlg-title-row">
							<h2 class="ko-dlg-title">{{ activeTeamAnalysis.teamName }}</h2>
							<span class="ko-status-pill" :class="analysisToneClass(activeTeamAnalysis)">
								{{ statusBadgeLabel(activeTeamAnalysis) }}
							</span>
						</div>
						<div class="ko-dlg-sub">
							<span>#{{ activeTeamAnalysis.rank }} of {{ knockoutAnalysis.format.teamCount }}</span>
							<span>·</span>
							<span>{{ activeTeamAnalysis.current.wins }}W–{{ activeTeamAnalysis.current.draws }}D–{{ activeTeamAnalysis.current.losses }}L</span>
							<span>·</span>
							<strong>{{ activeTeamAnalysis.current.points }} pts</strong>
							<span>·</span>
							<span
								:class="{
									'is-pos': activeTeamAnalysis.current.netPoints > 0,
									'is-neg': activeTeamAnalysis.current.netPoints < 0,
								}"
							>
								{{ activeTeamAnalysis.current.netPointsFormatted }} NET
							</span>
						</div>
					</div>
					<div class="ko-dlg-odds" :class="analysisToneClass(activeTeamAnalysis)">
						<div class="ko-dlg-odds-num">{{ activeTeamAnalysis.probability }}<span>%</span></div>
						<div class="ko-dlg-odds-cap">Top {{ activeTeamAnalysis.spots }} Odds</div>
						<div v-if="activeTeamAnalysis.topSeedProbability > 0" class="ko-dlg-seed">
							#1 Seed · {{ activeTeamAnalysis.topSeedProbability }}%
						</div>
					</div>
				</div>
			</template>

			<div v-if="activeTeamAnalysis" class="ko-modal-body">
				<p class="ko-takeaway">{{ activeTeamAnalysis.headline }}</p>

				<!-- Clean Segmented Tabs -->
				<div class="ko-tabs" role="tablist" aria-label="Knockout predictor sections">
					<button
						type="button"
						role="tab"
						class="ko-tab"
						:class="{ 'is-active': activeModalTab === 'overview' }"
						:aria-selected="activeModalTab === 'overview'"
						@click="activeModalTab = 'overview'"
					>
						Overview
					</button>
					<button
						type="button"
						role="tab"
						class="ko-tab"
						:class="{ 'is-active': activeModalTab === 'scenarios' }"
						:aria-selected="activeModalTab === 'scenarios'"
						@click="activeModalTab = 'scenarios'"
					>
						Scenarios
						<span class="ko-tab-count">{{ activeTeamAnalysis.combinations.length }}</span>
					</button>
					<button
						type="button"
						role="tab"
						class="ko-tab"
						:class="{ 'is-active': activeModalTab === 'factors' }"
						:aria-selected="activeModalTab === 'factors'"
						@click="activeModalTab = 'factors'"
					>
						Factors
					</button>
				</div>

				<!-- TAB 1: OVERVIEW -->
				<div v-if="activeModalTab === 'overview'" class="ko-tab-panel">
					<div class="ko-kpi-grid">
						<div class="ko-kpi-card">
							<span class="ko-kpi-label">Direct Path</span>
							<strong class="ko-kpi-value">{{ directPathLabel(activeTeamAnalysis) }}</strong>
							<span class="ko-kpi-sub">{{ directPathSub(activeTeamAnalysis) }}</span>
						</div>

						<div class="ko-kpi-card">
							<span class="ko-kpi-label">Min. Contention</span>
							<strong class="ko-kpi-value">{{ minimumPathLabel(activeTeamAnalysis) }}</strong>
							<span class="ko-kpi-sub">{{ minimumPathSub(activeTeamAnalysis) }}</span>
						</div>

						<div class="ko-kpi-card">
							<span class="ko-kpi-label">Recent Form</span>
							<div v-if="activeTeamAnalysis.recentForm.length" class="ko-form-pills">
								<span
									v-for="(res, idx) in activeTeamAnalysis.recentForm"
									:key="idx"
									class="ko-form-pill"
									:class="`is-${res.toLowerCase()}`"
								>
									{{ res }}
								</span>
							</div>
							<strong v-else class="ko-kpi-value">—</strong>
							<span class="ko-kpi-sub">
								{{ activeTeamAnalysis.remainingCount }} {{ activeTeamAnalysis.remainingCount === 1 ? "match" : "matches" }} left
							</span>
						</div>
					</div>

					<div class="ko-block">
						<div class="ko-block-head">
							<h3>Remaining League Fixtures</h3>
							<span v-if="activeTeamAnalysis.h2hSummary.hasHistory" class="ko-block-meta">
								Past H2H: {{ activeTeamAnalysis.h2hSummary.wins }}W–{{ activeTeamAnalysis.h2hSummary.losses }}L<template v-if="activeTeamAnalysis.h2hSummary.draws">–{{ activeTeamAnalysis.h2hSummary.draws }}D</template>
							</span>
						</div>

						<div v-if="activeTeamAnalysis.remainingFixtures.length" class="ko-fixtures">
							<div
								v-for="fix in activeTeamAnalysis.remainingFixtures"
								:key="fix.matchId"
								class="ko-fixture-row"
							>
								<div class="ko-fix-team">
									<span class="ko-fix-tag">
										{{ fix.synthetic ? "TBD" : `M${fix.order}` }}
									</span>
									<EntityImage
										:src="getTeamById(fix.opponentId)?.logo_url || ''"
										:name="fix.opponentName"
										kind="team"
										class="ko-fix-logo"
									/>
									<span class="ko-fix-name">{{ fix.opponentName }}</span>
								</div>

								<div class="ko-fix-signals">
									<span
										class="ko-h2h-chip"
										:class="{ 'is-empty': !fix.h2h }"
									>
										{{ fix.h2h ? fix.h2h.label : "1st meeting" }}
									</span>
									<div class="ko-win-meter" :title="`Estimated win chance: ${fix.winPercent}%`">
										<div class="ko-win-track">
											<div
												class="ko-win-fill"
												:style="{ width: `${fix.winPercent}%` }"
											></div>
										</div>
										<span class="ko-win-pct">{{ fix.winPercent }}%</span>
									</div>
								</div>
							</div>
						</div>
						<p v-else class="ko-empty-note">
							All league matches for {{ activeTeamAnalysis.teamName }} have been completed.
						</p>
					</div>
				</div>

				<!-- TAB 2: SCENARIOS -->
				<div v-else-if="activeModalTab === 'scenarios'" class="ko-tab-panel">
					<div v-if="activeTeamAnalysis.isEliminated" class="ko-callout is-danger" role="alert">
						<strong>Out of Reach:</strong> {{ activeTeamAnalysis.teamName }} cannot finish in the Top {{ activeTeamAnalysis.spots }} under any remaining match combination.
					</div>
					<div v-else-if="activeTeamAnalysis.isClinched && activeTeamAnalysis.remainingCount === 0" class="ko-callout is-success">
						<strong>Berth Clinched:</strong> {{ activeTeamAnalysis.teamName }} has finished league play and is locked into the Top {{ activeTeamAnalysis.spots }}.
					</div>

					<div v-if="activeTeamAnalysis.combinations.length > 0" class="ko-block">
						<div class="ko-block-head">
							<h3>Qualification Paths</h3>
							<div v-if="hasBothQualifyingAndOut" class="ko-filter-pills">
								<button
									type="button"
									class="ko-filter-pill"
									:class="{ 'is-active': !showAllScenarios }"
									@click="showAllScenarios = false"
								>
									Qualifying ({{ activeTeamAnalysis.qualifyingCombinations.length }})
								</button>
								<button
									type="button"
									class="ko-filter-pill"
									:class="{ 'is-active': showAllScenarios }"
									@click="showAllScenarios = true"
								>
									All ({{ activeTeamAnalysis.combinations.length }})
								</button>
							</div>
						</div>

						<div class="ko-table-wrap">
							<table class="ko-table">
								<thead>
									<tr>
										<th>Record</th>
										<th>Final Pts</th>
										<th>Status</th>
										<th>What's Needed</th>
									</tr>
								</thead>
								<tbody>
									<tr
										v-for="combo in displayedCombinations"
										:key="combo.recordLabel"
										:class="{ 'is-out': !combo.qualifies }"
									>
										<td class="ko-td-record"><strong>{{ combo.recordLabel }}</strong></td>
										<td class="ko-td-pts">
											<strong>{{ combo.finalPoints }}</strong>
											<small v-if="combo.addedPoints > 0"> (+{{ combo.addedPoints }})</small>
										</td>
										<td>
											<span class="ko-outcome-pill" :class="`is-${combo.status}`">
												{{ comboStatusLabel(combo.status) }}
											</span>
										</td>
										<td class="ko-td-req">{{ combo.netRequirementText }}</td>
									</tr>
								</tbody>
							</table>
						</div>
					</div>
					<p v-else class="ko-empty-note">No remaining league combinations to calculate.</p>
				</div>

				<!-- TAB 3: FACTORS -->
				<div v-else class="ko-tab-panel">
					<div class="ko-factors-grid">
						<div
							v-for="factor in activeTeamAnalysis.factors"
							:key="factor.key"
							class="ko-factor-card"
							:class="{ 'is-inactive': !factor.active }"
						>
							<div class="ko-factor-head">
								<span class="ko-factor-dot" :class="{ 'is-active': factor.active }" aria-hidden="true"></span>
								<strong>{{ factor.label }}</strong>
							</div>
							<div class="ko-factor-summary">{{ factor.summary }}</div>
							<div class="ko-factor-detail">{{ factor.detail }}</div>
						</div>
					</div>

					<div class="ko-block">
						<div class="ko-block-head">
							<h3>Player Performance by Season</h3>
							<span class="ko-block-meta">
								{{ activeTeamAnalysis.playerStatsSeasonsCount || 1 }}
								{{ (activeTeamAnalysis.playerStatsSeasonsCount || 1) === 1 ? "season" : "seasons" }} analyzed
							</span>
						</div>

						<div v-if="activeTeamAnalysis.teamPlayerStats?.players?.length" class="ko-player-cards">
							<div
								v-for="pl in activeTeamAnalysis.teamPlayerStats.players"
								:key="pl.playerId"
								class="ko-player-card"
							>
								<div class="ko-player-top">
									<div class="ko-player-id">
										<EntityImage
											:src="getPlayerAvatar(activeTeamAnalysis.teamId, pl.playerId)"
											:name="pl.name"
											kind="player"
											class="ko-player-avatar"
										/>
										<div>
											<div class="ko-player-name">{{ pl.name }}</div>
											<div class="ko-player-totals">
												{{ pl.matchesPlayed }}m · {{ pl.coinsPocketed }} coins · {{ pl.fines }} fines
											</div>
										</div>
									</div>
									<div
										class="ko-player-impact"
										:class="{
											'is-pos': pl.impactPerMatch > 0,
											'is-neg': pl.impactPerMatch < 0,
										}"
									>
										{{ pl.impactPerMatch >= 0 ? `+${pl.impactPerMatch.toFixed(1)}` : pl.impactPerMatch.toFixed(1) }}/m
									</div>
								</div>

								<div v-if="pl.seasons?.length" class="ko-season-chips">
									<span
										v-for="s in pl.seasons"
										:key="`${pl.playerId}-${s.seasonId}`"
										class="ko-season-chip"
									>
										<strong>{{ s.seasonName }}</strong>
										<span>{{ s.matchesPlayed }}m</span>
										<span>{{ s.coinsPocketed }}c</span>
										<span
											:class="{
												'is-pos': s.impactPerMatch > 0,
												'is-neg': s.impactPerMatch < 0,
											}"
										>
											{{ s.impactPerMatch >= 0 ? `+${s.impactPerMatch.toFixed(1)}` : s.impactPerMatch.toFixed(1) }}/m
										</span>
									</span>
								</div>
							</div>
						</div>
						<p v-else class="ko-empty-note">
							No player scorecards recorded yet — predictions rely on standings, head-to-head history, and remaining schedule.
						</p>
					</div>

					<div v-if="knockoutAnalysis.format.steps.length" class="ko-format-inline">
						<span class="ko-format-inline-label">Knockout Format</span>
						<div class="ko-format-inline-steps">
							<span
								v-for="(step, idx) in knockoutAnalysis.format.steps"
								:key="step.stage"
								class="ko-format-inline-step"
							>
								{{ idx + 1 }}. <strong>{{ step.stage }}</strong> ({{ step.matchup }})
							</span>
						</div>
					</div>
				</div>
			</div>
		</el-dialog>
	</div>
</template>

<script setup>
import { ArrowDown, ArrowRight } from "@element-plus/icons-vue";
import { playerName } from "@/utils/media";
import EntityImage from "@/components/EntityImage.vue";
import { ref, computed, onMounted, watch } from "vue";
import { useSeasonStore } from "@/store/seasonStore";
import { useTeamStore } from "@/store/teamStore";
import { useRosterStore } from "@/store/rosterStore";
import { useStatsStore } from "@/store/statsStore";
import { seasonService } from "@/services/seasonService";
import { isSeasonFinished } from "@/utils/season";
import { buildSeasonKnockoutAnalysis } from "@/utils/knockoutPath";
import { resolveSeasonTeams } from "@/utils/seasonTeams";
import { settlePageLoader } from "@/utils/common";
import { areas } from "@/utils/realtimeRules";
import { useLive } from "@/utils/useLive";

const seasonStore = useSeasonStore();
const teamStore = useTeamStore();
const rosterStore = useRosterStore();
const statsStore = useStatsStore();

const selectedSeason = ref(null);
const seasons = ref([]);
const loading = ref(false);
const seasonTeams = ref([]);
const seasonRosters = ref([]);
const seasonStandings = ref([]);
const seasonMatches = ref([]);
const seasonPlayerStats = ref([]);
const seasonHistoryStats = ref([]);
const seasonTableStatus = ref(null);
const knockoutContextLoaded = ref(false);
const championSeasonsByTeamId = ref(new Map());

const knockoutDialogVisible = ref(false);
const selectedKnockoutTeamId = ref(null);
const activeModalTab = ref("overview");
const showAllScenarios = ref(false);
const showFormatDetails = ref(false);

let rosterRequest = 0;
let liveRefreshInFlight = false;
let lastPlayerStatsSignature = "";
let cachedChampionKey = "";
let cachedChampionMap = null;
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
		map.set(Number(teamHistory.team_id), teamHistory.players || []);
	}
	return map;
});

const teams = computed(() => resolveSeasonTeams(seasonTeams.value, teamStore.teams));

const teamByIdMap = computed(() => {
	const map = new Map();
	for (const t of teams.value || []) {
		map.set(Number(t.id), t);
	}
	return map;
});

const getTeamById = (teamId) => teamByIdMap.value.get(Number(teamId)) || null;

const selectedSeasonObj = computed(
	() => (seasons.value || []).find((s) => s.id === selectedSeason.value) || null,
);

const knockoutAnalysis = computed(() =>
	buildSeasonKnockoutAnalysis({
		teams: teams.value,
		standings: seasonStandings.value,
		matches: seasonMatches.value,
		playerStats: seasonPlayerStats.value,
		seasonHistoryStats: seasonHistoryStats.value,
		rosterByTeam: rosterByTeamId.value,
		currentSeasonId: selectedSeason.value,
		seasonStatus: isSeasonFinished(selectedSeasonObj.value) ? 3 : seasonTableStatus.value,
		skipWhenNotReady: true,
	}),
);

const showKnockoutPredictor = computed(() =>
	Boolean(selectedSeason.value && knockoutContextLoaded.value && knockoutAnalysis.value.predictionsReady),
);

const showWaitingUnlockStrip = computed(() =>
	Boolean(
		selectedSeason.value &&
			knockoutContextLoaded.value &&
			knockoutAnalysis.value.leagueOpen &&
			knockoutAnalysis.value.format.spots > 0 &&
			!knockoutAnalysis.value.predictionsReady,
	),
);

const unlockProgressPercent = computed(() => {
	const total = knockoutAnalysis.value.totalTeamsCount || 0;
	if (!total) return 0;
	return Math.round((knockoutAnalysis.value.teamsPlayedCount / total) * 100);
});

const seasonsAnalyzedLabel = computed(() => {
	const count = seasonHistoryStats.value.filter((s) => s.players?.length > 0).length;
	if (count > 1) return `${count} Seasons`;
	return "Players";
});

const canShowTeamKnockoutInfo = (teamId) => {
	if (!showKnockoutPredictor.value) return false;
	return knockoutAnalysis.value.byTeam.has(Number(teamId));
};

const teamKnockoutSummary = (teamId) => knockoutAnalysis.value.byTeam.get(Number(teamId)) || null;

const analysisToneClass = (info) => {
	if (!info) return "";
	if (info.isClinched) return "is-clinched";
	if (info.isEliminated) return "is-eliminated";
	if (info.inQualifyingSpotNow) return "is-qualifying";
	return "is-chasing";
};

const teamToneClass = (teamId) => analysisToneClass(teamKnockoutSummary(teamId));

const activeTeamAnalysis = computed(() =>
	selectedKnockoutTeamId.value != null
		? knockoutAnalysis.value.byTeam.get(Number(selectedKnockoutTeamId.value)) || null
		: null,
);

const activeTeamObj = computed(() =>
	selectedKnockoutTeamId.value != null ? getTeamById(selectedKnockoutTeamId.value) : null,
);

const hasBothQualifyingAndOut = computed(() => {
	const analysis = activeTeamAnalysis.value;
	if (!analysis) return false;
	const q = analysis.qualifyingCombinations.length;
	return q > 0 && q < analysis.combinations.length;
});

const displayedCombinations = computed(() => {
	const analysis = activeTeamAnalysis.value;
	if (!analysis) return [];
	if (!showAllScenarios.value && analysis.qualifyingCombinations.length > 0) {
		return analysis.qualifyingCombinations;
	}
	return analysis.combinations;
});

const openKnockoutModal = (teamId) => {
	selectedKnockoutTeamId.value = Number(teamId);
	activeModalTab.value = "overview";
	showAllScenarios.value = false;
	knockoutDialogVisible.value = true;
};

const shortStatusLabel = (analysis) => {
	if (!analysis) return "";
	if (analysis.isClinched) return "Clinched";
	if (analysis.isEliminated) return "Eliminated";
	if (analysis.inQualifyingSpotNow) return `Top ${analysis.spots}`;
	return "Chasing";
};

const statusBadgeLabel = (analysis) => {
	if (!analysis) return "";
	if (analysis.isClinched) return "Clinched";
	if (analysis.isEliminated) return "Eliminated";
	if (analysis.inQualifyingSpotNow) return "In Qualifying Spot";
	return "In Contention";
};

const comboStatusLabel = (status) => {
	if (status === "guaranteed") return "Direct";
	if (status === "outright_or_net") return "Pts / NET";
	if (status === "net_tiebreak") return "Via NET";
	return "Out";
};

const directPathLabel = (analysis) => {
	if (!analysis) return "—";
	if (analysis.isClinched) return "Clinched";
	if (analysis.isEliminated) return "Out of Reach";
	if (analysis.remainingCount === 0) return "Awaiting";
	if (analysis.directPath?.guaranteed) return analysis.directPath.recordLabel;
	if (analysis.directPath) return analysis.directPath.recordLabel;
	return "—";
};

const directPathSub = (analysis) => {
	if (!analysis) return "";
	if (analysis.isClinched) return `Locked in Top ${analysis.spots}`;
	if (analysis.isEliminated) return "No qualifying path left";
	if (analysis.remainingCount === 0) return `${analysis.current.points} pts finished`;
	if (analysis.directPath?.guaranteed) return `${analysis.directPath.finalPoints} pts · Guaranteed`;
	if (analysis.directPath) return `${analysis.directPath.finalPoints} pts · Needs NET / help`;
	return "";
};

const minimumPathLabel = (analysis) => {
	if (!analysis) return "—";
	if (analysis.isClinched) return "Secured";
	if (analysis.isEliminated) return "None";
	if (analysis.remainingCount === 0) return `${analysis.current.points} pts`;
	if (analysis.minimumPath) return analysis.minimumPath.recordLabel;
	return "—";
};

const minimumPathSub = (analysis) => {
	if (!analysis) return "";
	if (analysis.isClinched) return "No more wins needed";
	if (analysis.isEliminated) return `Cut is ${analysis.current.cutPoints} pts`;
	if (analysis.remainingCount === 0) return `${analysis.current.netPointsFormatted} NET`;
	if (!analysis.minimumPath) return "";
	if (analysis.minimumPath.guaranteed) return `${analysis.minimumPath.finalPoints} pts · Outright`;
	return `${analysis.minimumPath.finalPoints} pts · On NET`;
};

const getTeamPlayers = (teamId) => rosterByTeamId.value.get(Number(teamId)) || [];

const getPlayerAvatar = (teamId, playerId) => {
	const roster = getTeamPlayers(Number(teamId));
	const match = roster.find((p) => Number(p?.player_id ?? p?.id) === Number(playerId));
	return match?.avatar_url || "";
};

const teamSlots = (teamId) => {
	const slots = [...getTeamPlayers(teamId)];
	while (slots.length < 2) slots.push(null);
	return slots;
};

const getChampionSeasons = (teamId) => championSeasonsByTeamId.value.get(teamId) || [];

const orderedHistorySeasons = (currentSeasonId) => {
	const allSeasons = [...(seasonStore.seasons || [])];
	const current = allSeasons.find((s) => Number(s.id) === Number(currentSeasonId));
	const currentTime = current?.start_date ? new Date(current.start_date).getTime() : null;

	const eligible = allSeasons.filter((s) => {
		if (Number(s.id) === Number(currentSeasonId)) return true;
		if (currentTime != null && s?.start_date) {
			return new Date(s.start_date).getTime() <= currentTime;
		}
		return Number(s.id) <= Number(currentSeasonId);
	});

	eligible.sort((a, b) => {
		if (Number(a.id) === Number(currentSeasonId)) return -1;
		if (Number(b.id) === Number(currentSeasonId)) return 1;
		const timeA = a?.start_date ? new Date(a.start_date).getTime() : 0;
		const timeB = b?.start_date ? new Date(b.start_date).getTime() : 0;
		if (timeB !== timeA) return timeB - timeA;
		return Number(b.id) - Number(a.id);
	});

	return eligible;
};

const fetchKnockoutContext = async (seasonId, requestId, quiet) => {
	const seasonObj = (seasons.value || []).find((s) => Number(s.id) === Number(seasonId)) || null;
	if (isSeasonFinished(seasonObj)) {
		if (requestId === rosterRequest) {
			seasonStandings.value = [];
			seasonMatches.value = [];
			seasonPlayerStats.value = [];
			seasonHistoryStats.value = [];
			seasonTableStatus.value = 3;
			knockoutContextLoaded.value = true;
		}
		return;
	}

	try {
		const tableRes = await seasonService.getLeagueTable(seasonId);
		if (requestId !== rosterRequest) return;

		const tableData = tableRes?.data || {};
		const standings = tableData.standings || [];
		const status = tableData.season_status ?? null;
		seasonStandings.value = standings;
		seasonTableStatus.value = status;

		const teamIds = new Set(
			(seasonTeams.value || [])
				.map((t) => Number(t?.team_id ?? t?.id))
				.filter((id) => Number.isFinite(id) && id > 0),
		);
		standings.forEach((row) => {
			const id = Number(row?.team_id);
			if (Number.isFinite(id) && id > 0) teamIds.add(id);
		});

		const playedByTeam = new Map(
			standings.map((row) => [Number(row?.team_id), Number(row?.matches_played ?? 0)]),
		);
		const totalTeams = teamIds.size;
		const teamsWithMatch = [...teamIds].filter((id) => (playedByTeam.get(id) || 0) >= 1).length;
		const allPlayedAtLeastOne = totalTeams >= 2 && teamsWithMatch === totalTeams;
		const leagueStillOpen = Number(status) !== 3;

		// Skip heavy schedule & multi-season player stats calls until every team has played >= 1 match.
		if (!leagueStillOpen || !allPlayedAtLeastOne) {
			seasonMatches.value = [];
			seasonPlayerStats.value = [];
			seasonHistoryStats.value = [];
			knockoutContextLoaded.value = true;
			return;
		}

		const playedSum = standings.reduce((acc, row) => acc + Number(row?.matches_played ?? 0), 0);
		const playerStatsSignature = `${seasonId}:${playedSum}`;
		const shouldRefreshCurrentStats =
			!statsStore.playerStats.has(seasonId) || lastPlayerStatsSignature !== playerStatsSignature;

		const historySeasons = orderedHistorySeasons(seasonId);
		const [scheduleRes, ...historyStatsRes] = await Promise.allSettled([
			seasonService.getSchedule(seasonId),
			...historySeasons.map((s) =>
				statsStore.fetchSeasonPlayerStats(
					s.id,
					Number(s.id) === Number(seasonId) && shouldRefreshCurrentStats,
				),
			),
		]);
		if (requestId !== rosterRequest) return;

		if (scheduleRes.status === "fulfilled") {
			seasonMatches.value = scheduleRes.value?.data?.matches || [];
		} else if (!quiet) {
			seasonMatches.value = [];
		}

		const history = [];
		let currentPlayers = [];
		for (let i = 0; i < historySeasons.length; i++) {
			const seasonMeta = historySeasons[i];
			const res = historyStatsRes[i];
			if (res?.status === "fulfilled") {
				const players = res.value?.players || [];
				history.push({
					seasonId: seasonMeta.id,
					seasonName: seasonMeta.name,
					players,
				});
				if (Number(seasonMeta.id) === Number(seasonId)) {
					currentPlayers = players;
				}
			}
		}
		lastPlayerStatsSignature = playerStatsSignature;
		seasonHistoryStats.value = history;
		seasonPlayerStats.value = currentPlayers;
		knockoutContextLoaded.value = true;
	} catch (error) {
		console.error("Failed to fetch knockout context", error);
		if (!quiet && requestId === rosterRequest) {
			seasonStandings.value = [];
			seasonMatches.value = [];
			seasonPlayerStats.value = [];
			seasonHistoryStats.value = [];
			knockoutContextLoaded.value = true;
		}
	}
};

const fetchRosterForSeason = async (options) => {
	const quiet = Boolean(options && options.quiet);
	if (!selectedSeason.value) {
		seasonTeams.value = [];
		seasonRosters.value = [];
		seasonStandings.value = [];
		seasonMatches.value = [];
		seasonPlayerStats.value = [];
		seasonHistoryStats.value = [];
		knockoutContextLoaded.value = false;
		return;
	}

	const requestId = ++rosterRequest;
	if (!quiet) {
		loading.value = true;
		showFormatDetails.value = false;
		knockoutContextLoaded.value = false;
	}
	const seasonId = selectedSeason.value;

	try {
		seasonStore.setSeason(seasonId);
		// Phase 1: Only the 2 fast endpoints needed to render team cards & rosters immediately.
		const [teamsRes, rosterRes] = await Promise.allSettled([
			seasonService.getTeams(seasonId),
			rosterStore.fetchTeamDetails(seasonId),
		]);
		if (requestId !== rosterRequest) return;

		if (teamsRes.status === "fulfilled") {
			seasonTeams.value = teamsRes.value?.data || [];
		} else if (!quiet) {
			seasonTeams.value = [];
		}

		if (rosterRes.status === "fulfilled") {
			seasonRosters.value = rosterStore.teams.get(seasonId) || [];
		} else if (!quiet) {
			seasonRosters.value = [];
		}
	} catch (error) {
		console.error("Failed to fetch team rosters", error);
		if (!quiet && requestId === rosterRequest) {
			seasonTeams.value = [];
			seasonRosters.value = [];
		}
	} finally {
		if (!quiet && requestId === rosterRequest) loading.value = false;
	}

	if (requestId !== rosterRequest) return;
	// Phase 2: Load knockout context in the background so initial render & page loader never stall.
	const contextTask = fetchKnockoutContext(seasonId, requestId, quiet);
	if (quiet) await contextTask;
};

const fetchChampionCounts = async () => {
	const completedSeasons = (seasonStore.seasons || []).filter(isSeasonFinished);
	if (completedSeasons.length === 0) {
		championSeasonsByTeamId.value = new Map();
		return;
	}

	const cacheKey = completedSeasons.map((s) => s.id).sort((a, b) => a - b).join(",");
	if (cachedChampionMap && cachedChampionKey === cacheKey) {
		championSeasonsByTeamId.value = cachedChampionMap;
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

	cachedChampionKey = cacheKey;
	cachedChampionMap = championSeasons;
	championSeasonsByTeamId.value = championSeasons;
};

useLive(
	async () => {
		if (liveRefreshInFlight || loading.value) return;
		liveRefreshInFlight = true;
		try {
			await fetchRosterForSeason({ quiet: true });
		} finally {
			liveRefreshInFlight = false;
		}
	},
	{
		areas: areas.teams,
	},
);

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
		// Load trophies in background (cached once per session) without blocking initial teams render.
		fetchChampionCounts();
		await fetchRosterForSeason();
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
	padding: clamp(12px, 2vw, 18px);
	border-radius: var(--cpl-radius-lg);
	background: var(--pl-body-bg);
	box-shadow: var(--pl-body-shadow);
}

/* Waiting-to-unlock progress strip (before every team plays >= 1 match) */
.ko-unlock-strip {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px 16px;
	margin-bottom: 14px;
	padding: 9px 14px;
	border-radius: 11px;
	border: 1px dashed var(--pl-line);
	background: var(--pl-sunken);
	font-size: 12.5px;
	color: var(--pl-muted);

	strong {
		color: var(--pl-ink);
		font-weight: 600;
	}
}

.ko-unlock-copy {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.ko-unlock-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	background: var(--cpl-gold-500);
	opacity: 0.85;
	flex-shrink: 0;
}

.ko-unlock-progress {
	display: inline-flex;
	align-items: center;
	gap: 10px;
}

.ko-unlock-count {
	font-size: 12px;
	white-space: nowrap;
}

.ko-unlock-bar {
	width: 76px;
	height: 5px;
	border-radius: 999px;
	background: var(--pl-line);
	overflow: hidden;
}

.ko-unlock-fill {
	height: 100%;
	border-radius: 999px;
	background: var(--cpl-gold-500);
	transition: width 0.3s ease;
}

/* Compact Live Knockout Race Strip */
.ko-race-wrap {
	margin-bottom: 14px;
}

.ko-race-strip {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px 14px;
	padding: 9px 14px;
	border-radius: 11px;
	border: 1px solid var(--pl-line);
	background: var(--pl-sunken);
}

.ko-race-left {
	display: inline-flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
	font-size: 12.5px;
	color: var(--pl-ink-2);
}

.ko-live-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	background: #16a34a;
	box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.18);
	flex-shrink: 0;
}

.ko-race-title {
	font-weight: 700;
	color: var(--pl-ink);
}

.ko-race-sep {
	color: var(--pl-muted);
	opacity: 0.6;
}

.ko-race-meta {
	color: var(--pl-muted);

	strong {
		color: var(--pl-ink);
		font-weight: 600;
	}
}

.ko-race-right {
	display: inline-flex;
	align-items: center;
	gap: 10px;
}

.ko-race-signals {
	font-size: 11.5px;
	color: var(--pl-muted);
}

.ko-format-toggle {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 3px 9px;
	border-radius: 999px;
	border: 1px solid var(--pl-line);
	background: var(--pl-card);
	color: var(--pl-ink-2);
	font-size: 11.5px;
	font-weight: 600;
	cursor: pointer;
	transition: border-color 0.15s ease, color 0.15s ease;

	&:hover {
		border-color: var(--cpl-gold-500);
		color: var(--pl-ink);
	}
}

.ko-format-chevron {
	font-size: 12px;
	transition: transform 0.2s ease;

	&.is-open {
		transform: rotate(180deg);
	}
}

.ko-format-drawer {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin-top: 8px;
	padding: 10px 12px;
	border-radius: 10px;
	border: 1px solid var(--pl-line-soft);
	background: var(--pl-card);
}

.ko-format-chip {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 4px 10px;
	border-radius: 999px;
	background: var(--pl-sunken);
	border: 1px solid var(--pl-line-soft);
	font-size: 12px;
}

.ko-format-idx {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 17px;
	height: 17px;
	border-radius: 50%;
	font-size: 10.5px;
	font-weight: 700;
	background: rgba(245, 184, 46, 0.22);
	color: var(--pl-ink);
}

.ko-format-stage {
	font-weight: 700;
	color: var(--pl-ink);
}

.ko-format-matchup {
	color: var(--pl-muted);
}

/* Teams Grid & Clean Cards */
.teams-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 14px;
}

.team-card {
	display: flex;
	flex-direction: column;
	border: 1px solid var(--pl-line);
	border-radius: 13px;
	padding: 14px;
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
	grid-template-columns: auto 1fr;
	align-items: center;
	gap: 11px;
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
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.team-name-row {
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
}

.champion-badges {
	display: inline-flex;
	align-items: center;
	gap: 2px;
	flex-shrink: 0;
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

.team-divider {
	margin: 11px 0;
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
	min-width: 0;
}

.player-avatar {
	width: 28px;
	height: 28px;
	border-radius: 50%;
	object-fit: cover;
	flex-shrink: 0;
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

/* Sleek Knockout Odds Card Footer */
.ko-card-footer {
	margin-top: 12px;
	padding: 9px 11px 10px;
	border-radius: 10px;
	border: 1px solid var(--pl-line-soft);
	background: var(--pl-sunken);
	width: 100%;
	text-align: left;
	cursor: pointer;
	transition: border-color 0.16s ease, background 0.16s ease;

	&:hover {
		border-color: var(--cpl-gold-500);

		.ko-footer-arrow {
			transform: translateX(2px);
			color: var(--pl-ink);
		}
	}

	&.is-clinched {
		--ko-accent: #16a34a;
	}

	&.is-qualifying {
		--ko-accent: #0ea5e9;
	}

	&.is-chasing {
		--ko-accent: #d97706;
	}

	&.is-eliminated {
		--ko-accent: #dc2626;
		opacity: 0.85;
	}
}

.ko-footer-top {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	margin-bottom: 6px;
}

.ko-footer-left {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
}

.ko-footer-rank {
	font-size: 11.5px;
	font-weight: 700;
	color: var(--pl-ink);
}

.ko-footer-dot {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: var(--ko-accent, var(--cpl-gold-500));
	flex-shrink: 0;
}

.ko-footer-status {
	font-size: 11.5px;
	font-weight: 600;
	color: var(--pl-muted);
}

.ko-footer-right {
	display: inline-flex;
	align-items: center;
	gap: 4px;
}

.ko-footer-pct {
	font-size: 13px;
	font-weight: 800;
	color: var(--pl-ink);
	font-variant-numeric: tabular-nums;
}

.ko-footer-arrow {
	font-size: 12px;
	color: var(--pl-muted);
	transition: transform 0.16s ease, color 0.16s ease;
}

.ko-footer-track {
	width: 100%;
	height: 4px;
	border-radius: 999px;
	background: var(--pl-line);
	overflow: hidden;
}

.ko-footer-fill {
	height: 100%;
	border-radius: 999px;
	background: var(--ko-accent, var(--cpl-gold-500));
	transition: width 0.35s ease;
}

.empty-state {
	color: var(--pl-muted);
	font-size: 13px;
	text-align: center;
	padding: 12px 0;
}

/* Redesigned Tabbed Predictor Modal */
.ko-dlg-head {
	display: grid;
	grid-template-columns: auto 1fr auto;
	align-items: center;
	gap: 12px;
	padding-right: 20px;
}

.ko-dlg-logo {
	width: 44px;
	height: 44px;
	border-radius: 50%;
	object-fit: cover;
	border: 2px solid var(--pl-sunken);
}

.ko-dlg-title-block {
	min-width: 0;
}

.ko-dlg-title-row {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	margin-bottom: 3px;
}

.ko-dlg-title {
	margin: 0;
	font-size: 17px;
	font-weight: 700;
	color: var(--pl-ink);
	line-height: 1.2;
}

.ko-status-pill {
	display: inline-flex;
	align-items: center;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 10.5px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.04em;

	&.is-clinched {
		background: var(--cpl-success-soft);
		color: var(--cpl-success-text);
	}

	&.is-qualifying {
		background: var(--cpl-info-soft);
		color: var(--cpl-info-text);
	}

	&.is-chasing {
		background: var(--cpl-warn-soft);
		color: var(--cpl-warn-text);
	}

	&.is-eliminated {
		background: var(--cpl-danger-soft);
		color: var(--cpl-danger-text);
	}
}

.ko-dlg-sub {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 5px;
	font-size: 12px;
	color: var(--pl-muted);

	strong {
		color: var(--pl-ink);
	}
}

.ko-dlg-odds {
	text-align: right;
	padding-left: 12px;
	border-left: 1px solid var(--pl-line-soft);
	min-width: 88px;
}

.ko-dlg-odds-num {
	font-size: 26px;
	font-weight: 800;
	line-height: 1;
	color: var(--pl-ink);
	font-variant-numeric: tabular-nums;

	span {
		font-size: 14px;
		font-weight: 700;
	}
}

.ko-dlg-odds-cap {
	font-size: 10.5px;
	font-weight: 600;
	color: var(--pl-muted);
	margin-top: 3px;
}

.ko-dlg-seed {
	font-size: 10.5px;
	font-weight: 600;
	color: var(--cpl-gold-text);
	margin-top: 2px;
}

.ko-modal-body {
	display: flex;
	flex-direction: column;
	gap: 14px;
}

.ko-takeaway {
	margin: 0;
	padding: 10px 12px;
	border-radius: 10px;
	background: var(--pl-sunken);
	border: 1px solid var(--pl-line-soft);
	font-size: 13px;
	line-height: 1.45;
	color: var(--pl-ink-2);
}

/* Segmented Tabs */
.ko-tabs {
	display: inline-grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 4px;
	padding: 4px;
	border-radius: 11px;
	background: var(--pl-sunken);
	border: 1px solid var(--pl-line-soft);
}

.ko-tab {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
	padding: 7px 10px;
	border: none;
	border-radius: 8px;
	background: transparent;
	color: var(--pl-muted);
	font-size: 12.5px;
	font-weight: 600;
	cursor: pointer;
	transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;

	&:hover {
		color: var(--pl-ink);
	}

	&.is-active {
		background: var(--pl-card);
		color: var(--pl-ink);
		box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
	}
}

.ko-tab-count {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 18px;
	height: 18px;
	padding: 0 5px;
	border-radius: 999px;
	font-size: 10.5px;
	font-weight: 700;
	background: var(--pl-sunken);
	color: var(--pl-muted);
}

.ko-tab-panel {
	display: flex;
	flex-direction: column;
	gap: 14px;
}

/* Overview KPI Row */
.ko-kpi-grid {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 10px;
}

.ko-kpi-card {
	display: flex;
	flex-direction: column;
	gap: 3px;
	padding: 11px 12px;
	border-radius: 11px;
	border: 1px solid var(--pl-line);
	background: var(--pl-card);
}

.ko-kpi-label {
	font-size: 10.5px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	color: var(--pl-muted);
}

.ko-kpi-value {
	font-size: 15px;
	font-weight: 700;
	color: var(--pl-ink);
}

.ko-kpi-sub {
	font-size: 11.5px;
	color: var(--pl-muted);
}

.ko-form-pills {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	margin: 1px 0;
}

.ko-form-pill {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	border-radius: 6px;
	font-size: 11px;
	font-weight: 800;

	&.is-w {
		background: var(--cpl-success-soft);
		color: var(--cpl-success-text);
	}

	&.is-d {
		background: var(--cpl-warn-soft);
		color: var(--cpl-warn-text);
	}

	&.is-l {
		background: var(--cpl-danger-soft);
		color: var(--cpl-danger-text);
	}
}

/* Blocks inside Tabs */
.ko-block {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.ko-block-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px;

	h3 {
		margin: 0;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--pl-ink);
	}
}

.ko-block-meta {
	font-size: 11.5px;
	font-weight: 600;
	color: var(--pl-muted);
}

/* Fixtures List */
.ko-fixtures {
	display: flex;
	flex-direction: column;
	gap: 7px;
}

.ko-fixture-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10px;
	padding: 9px 11px;
	border-radius: 10px;
	border: 1px solid var(--pl-line-soft);
	background: var(--pl-sunken);
}

.ko-fix-team {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
}

.ko-fix-tag {
	font-size: 10.5px;
	font-weight: 700;
	color: var(--pl-muted);
	padding: 2px 6px;
	border-radius: 6px;
	background: var(--pl-card);
	border: 1px solid var(--pl-line-soft);
}

.ko-fix-logo {
	width: 24px;
	height: 24px;
	border-radius: 50%;
	object-fit: cover;
	flex-shrink: 0;
}

.ko-fix-name {
	font-size: 13px;
	font-weight: 600;
	color: var(--pl-ink);
}

.ko-fix-signals {
	display: inline-flex;
	align-items: center;
	gap: 10px;
}

.ko-h2h-chip {
	font-size: 11px;
	font-weight: 600;
	padding: 2px 8px;
	border-radius: 999px;
	background: var(--cpl-info-soft);
	color: var(--cpl-info-text);
	white-space: nowrap;

	&.is-empty {
		background: transparent;
		border: 1px dashed var(--pl-line);
		color: var(--pl-muted);
		font-weight: 500;
	}
}

.ko-win-meter {
	display: inline-flex;
	align-items: center;
	gap: 7px;
}

.ko-win-track {
	width: 58px;
	height: 5px;
	border-radius: 999px;
	background: var(--pl-line);
	overflow: hidden;
}

.ko-win-fill {
	height: 100%;
	border-radius: 999px;
	background: var(--cpl-gold-500);
}

.ko-win-pct {
	font-size: 12.5px;
	font-weight: 700;
	color: var(--pl-ink);
	min-width: 34px;
	text-align: right;
	font-variant-numeric: tabular-nums;
}

/* Scenarios Tab */
.ko-callout {
	padding: 10px 12px;
	border-radius: 10px;
	font-size: 12.5px;

	&.is-danger {
		background: var(--cpl-danger-soft);
		border: 1px solid var(--cpl-danger-line);
		color: var(--cpl-danger-text);
	}

	&.is-success {
		background: var(--cpl-success-soft);
		border: 1px solid var(--cpl-success-line);
		color: var(--cpl-success-text);
	}
}

.ko-filter-pills {
	display: inline-flex;
	gap: 4px;
	padding: 2px;
	border-radius: 8px;
	background: var(--pl-sunken);
	border: 1px solid var(--pl-line-soft);
}

.ko-filter-pill {
	border: none;
	border-radius: 6px;
	padding: 4px 9px;
	background: transparent;
	color: var(--pl-muted);
	font-size: 11.5px;
	font-weight: 600;
	cursor: pointer;

	&.is-active {
		background: var(--pl-card);
		color: var(--pl-ink);
		box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
	}
}

.ko-table-wrap {
	overflow-x: auto;
	border: 1px solid var(--pl-line);
	border-radius: 10px;
}

.ko-table {
	width: 100%;
	border-collapse: collapse;
	font-size: 12.5px;

	th,
	td {
		padding: 9px 11px;
		text-align: left;
		border-bottom: 1px solid var(--pl-line-soft);
	}

	tbody tr:last-child td {
		border-bottom: none;
	}

	th {
		font-size: 10.5px;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--pl-muted);
		font-weight: 700;
		background: var(--pl-sunken);
	}

	tr.is-out {
		opacity: 0.58;
	}
}

.ko-td-record,
.ko-td-pts {
	white-space: nowrap;

	small {
		color: var(--pl-muted);
	}
}

.ko-td-req {
	color: var(--pl-ink-2);
}

.ko-outcome-pill {
	display: inline-block;
	padding: 2px 8px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	white-space: nowrap;

	&.is-guaranteed {
		background: var(--cpl-success-soft);
		color: var(--cpl-success-text);
	}

	&.is-outright_or_net,
	&.is-net_tiebreak {
		background: var(--cpl-warn-soft);
		color: var(--cpl-warn-text);
	}

	&.is-eliminated {
		background: var(--pl-sunken);
		color: var(--pl-muted);
	}
}

/* Factors Tab */
.ko-factors-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 10px;
}

.ko-factor-card {
	padding: 11px 12px;
	border-radius: 11px;
	border: 1px solid var(--pl-line);
	background: var(--pl-card);

	&.is-inactive {
		background: var(--pl-sunken);
		opacity: 0.85;
	}
}

.ko-factor-head {
	display: flex;
	align-items: center;
	gap: 7px;
	font-size: 12.5px;
	color: var(--pl-ink);
	margin-bottom: 4px;
}

.ko-factor-dot {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	background: var(--pl-line);
	flex-shrink: 0;

	&.is-active {
		background: #16a34a;
	}
}

.ko-factor-summary {
	font-size: 12.5px;
	font-weight: 600;
	color: var(--pl-ink-2);
	margin-bottom: 3px;
}

.ko-factor-detail {
	font-size: 11.5px;
	line-height: 1.35;
	color: var(--pl-muted);
}

.ko-player-cards {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.ko-player-card {
	padding: 10px 12px;
	border-radius: 10px;
	border: 1px solid var(--pl-line-soft);
	background: var(--pl-sunken);
}

.ko-player-top {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10px;
}

.ko-player-id {
	display: flex;
	align-items: center;
	gap: 9px;
	min-width: 0;
}

.ko-player-avatar {
	width: 30px;
	height: 30px;
	border-radius: 50%;
	object-fit: cover;
	flex-shrink: 0;
}

.ko-player-name {
	font-size: 13px;
	font-weight: 600;
	color: var(--pl-ink);
}

.ko-player-totals {
	font-size: 11.5px;
	color: var(--pl-muted);
}

.ko-player-impact {
	font-size: 13px;
	font-weight: 800;
	font-variant-numeric: tabular-nums;
	color: var(--pl-ink);
}

.ko-season-chips {
	display: flex;
	flex-wrap: wrap;
	gap: 6px;
	margin-top: 8px;
	padding-top: 8px;
	border-top: 1px dashed var(--pl-line);
}

.ko-season-chip {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 3px 8px;
	border-radius: 7px;
	background: var(--pl-card);
	border: 1px solid var(--pl-line-soft);
	font-size: 11px;
	color: var(--pl-muted);

	strong {
		color: var(--pl-ink);
		font-weight: 600;
	}
}

.ko-format-inline {
	display: flex;
	flex-direction: column;
	gap: 6px;
	padding: 10px 12px;
	border-radius: 10px;
	background: var(--pl-sunken);
	border: 1px solid var(--pl-line-soft);
}

.ko-format-inline-label {
	font-size: 10.5px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	color: var(--pl-muted);
}

.ko-format-inline-steps {
	display: flex;
	flex-wrap: wrap;
	gap: 6px 12px;
	font-size: 12px;
	color: var(--pl-ink-2);

	strong {
		color: var(--pl-ink);
	}
}

.ko-empty-note {
	margin: 0;
	font-size: 12.5px;
	color: var(--pl-muted);
}

.is-pos {
	color: var(--cpl-success-text);
}

.is-neg {
	color: var(--cpl-danger-text);
}

@media (min-width: 1200px) {
	.teams-grid {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
}

@media (max-width: 767.98px) {
	.teams-grid,
	.ko-kpi-grid,
	.ko-factors-grid {
		grid-template-columns: 1fr;
	}

	.ko-dlg-head {
		grid-template-columns: auto 1fr;
		padding-right: 16px;
	}

	.ko-dlg-odds {
		grid-column: 1 / -1;
		text-align: left;
		padding-left: 0;
		padding-top: 8px;
		border-left: none;
		border-top: 1px solid var(--pl-line-soft);
		display: flex;
		align-items: baseline;
		gap: 8px;
	}

	.ko-race-signals {
		display: none;
	}
}

@media (max-width: 399.98px) {
	.player-list {
		grid-template-columns: 1fr;
	}
}
</style>
