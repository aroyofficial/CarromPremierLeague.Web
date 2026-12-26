<template>
	<div id="fixtures-wrapper" class="d-flex flex-column mt-5">
		<div id="fixtures-filter" class="d-flex justify-content-center gap-3">
			<el-select
				v-model="fixtureFilter.season"
				placeholder="Select Season"
				style="width: 180px"
				size="large"
				:popper-options="dropdownPopperOptions"
				@change="fetchMatches()"
			>
				<el-option
					v-for="item in seasons"
					:key="item.id"
					:label="item.name"
					:value="item.id"
				/>
			</el-select>
			<el-select
				class="teams-dropdown"
				v-model="fixtureFilter.team"
				placeholder="Select Team"
				style="width: 220px"
				size="large"
				:popper-options="dropdownPopperOptions"
				clearable
			>
				<el-option
					v-for="item in teams"
					:key="item.id"
					:label="item.name"
					:value="item.id"
					class="mb-1"
				>
					<div class="d-flex gap-2 align-items-center">
						<EntityImage v-if="item.id !== -1" class="team-logo" :src="item.logo_url || ''" :name="item.name" kind="team" />
						<div>{{ item.name }}</div>
					</div>
				</el-option>
			</el-select>
			<el-select
				v-model="fixtureFilter.category"
				placeholder="Select Category"
				style="width: 180px"
				size="large"
				:popper-options="dropdownPopperOptions"
				clearable
			>
				<el-option
					v-for="item in matchCategories"
					:key="item.id"
					:label="item.name"
					:value="item.id"
				/>
			</el-select>
			<el-select
				v-model="fixtureFilter.status"
				placeholder="Select Status"
				style="width: 160px"
				size="large"
				:popper-options="dropdownPopperOptions"
				clearable
			>
				<el-option
					v-for="item in matchStatuses"
					:key="item.id"
					:label="item.name"
					:value="item.id"
				/>
			</el-select>
			<el-button
				type="primary"
				size="large"
				@click="showScheduleMatchDialog = true"
				class="d-none"
			>
				Create<el-icon class="el-icon--right"><Plus /></el-icon>
			</el-button>
		</div>
		<div
			id="fixtures-paginated-table"
			:class="{
				'd-flex justify-content-center align-items-center': noMatchesFound,
			}"
		>
			<div v-if="noMatchesFound">{{ matches.length ? "No matches match this filter." : "No match scheduled for the season." }}</div>
			<MatchCard
				v-for="item in applyFilters(matches)"
				:key="item.id"
				:match="item"
				class="mb-3"
			/>
		</div>
		<el-dialog
			v-model="showScheduleMatchDialog"
			title="Schedule New Match"
			style="width: max-content; max-width: 94vw"
			align-center
			@close="resetScheduleMatchDialog()"
			:close-on-click-modal="false"
			:close-on-press-escape="false"
			:show-close="false"
		>
			<div class="dialog-body">
				<div class="d-flex gap-3 align-items-center my-3">
					<div class="d-flex justify-content-start">
						<el-select
							class="teams-dropdown"
							v-model="matchObject.team1"
							placeholder="Select Team 1"
							style="width: 220px"
							size="large"
							:popper-options="dropdownPopperOptions"
							clearable
						>
							<el-option
								v-for="item in teams"
								:key="item.id"
								:label="item.name"
								:value="item.id"
								:disabled="item.id === matchObject.team2"
								class="mb-1"
							>
								<div class="d-flex gap-2 align-items-center">
									<EntityImage
										v-if="item.id !== -1"
										class="team-logo"
										:src="item.logo_url || ''"
										:name="item.name"
										kind="team"
										/>
									<div>{{ item.name }}</div>
								</div>
							</el-option>
						</el-select>
					</div>
					<div class="px-3"><span>v/s</span></div>
					<div class="d-flex justify-content-end">
						<el-select
							class="teams-dropdown"
							v-model="matchObject.team2"
							placeholder="Select Team 2"
							style="width: 220px"
							size="large"
							:popper-options="dropdownPopperOptions"
							clearable
						>
							<el-option
								v-for="item in teams"
								:key="item.id"
								:label="item.name"
								:value="item.id"
								:disabled="item.id === matchObject.team1"
								class="mb-1"
							>
								<div class="d-flex gap-2 align-items-center">
									<EntityImage
										v-if="item.id !== -1"
										class="team-logo"
										:src="item.logo_url || ''"
										:name="item.name"
										kind="team"
										/>
									<div>{{ item.name }}</div>
								</div>
							</el-option>
						</el-select>
					</div>
				</div>
				<div class="d-flex align-items-center gap-3 mb-3">
					<div class="d-flex justify-content-start w-100">
						<el-select
							v-model="matchObject.season_id"
							placeholder="Select Season"
							size="large"
							:popper-options="dropdownPopperOptions"
							clearable
						>
							<el-option
								v-for="item in seasons.filter(isSeasonOpen)"
								:key="item.id"
								:label="item.name"
								:value="item.id"
							/>
						</el-select>
					</div>
					<div class="d-flex justify-content-end w-100">
						<el-select
							v-model="matchObject.category"
							placeholder="Select Category"
							size="large"
							:popper-options="dropdownPopperOptions"
							clearable
						>
							<el-option
								v-for="item in matchCategories"
								:key="item.id"
								:label="item.name"
								:value="item.id"
							/>
						</el-select>
					</div>
				</div>
				<div class="d-flex align-items-center gap-3 mb-3">
					<div class="d-flex justify-content-start">
						<el-date-picker
							v-model="matchObject.scheduled_date"
							type="date"
							placeholder="Select Date"
							size="large"
							:disabled-date="disabledDate"
						/>
					</div>
					<div class="d-flex justify-content-start">
						<AppTooltip
							class="box-item"
							effect="dark"
							:content="tooltipText"
							placement="right"
						>
							<el-input
								id="match-order"
								v-model="matchObject.order"
								disabled
								size="large"
								style="width: 60px"
							/>
						</AppTooltip>
					</div>
				</div>
			</div>
			<template #footer>
				<div class="dialog-footer">
					<el-button @click="resetScheduleMatchDialog()">Cancel</el-button>
					<el-button type="primary" @click="scheduleMatch()">
						Schedule
					</el-button>
				</div>
			</template>
		</el-dialog>
	</div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { notify } from "@/utils/notify";
import { correctedQuery, matchingId } from "@/utils/queryState";
import { useSeasonStore } from "@/store/seasonStore";
import { useTeamStore } from "@/store/teamStore";
import { useMatchStore } from "@/store/matchStore";
import { useRosterStore } from "@/store/rosterStore";
import { seasonService } from "@/services/seasonService";
import { resolveSeasonTeams } from "@/utils/seasonTeams";
import { Plus } from "@element-plus/icons-vue";
import { MatchCategory, MatchOutcome, MatchStatus } from "../utils/constants";
import { isSeasonOpen } from "@/utils/season";
import dayjs from "@/plugins/dayjs";
import MatchCard from "../components/MatchCard.vue";
import AppTooltip from "@/components/AppTooltip.vue";
import EntityImage from "@/components/EntityImage.vue";
import { startLoader, pauseLoader } from "../utils/common";
import { areas } from "@/utils/realtimeRules";
import { useLive } from "@/utils/useLive";

const seasonStore = useSeasonStore();
const route = useRoute();
const router = useRouter();
const teamStore = useTeamStore();
const matchStore = useMatchStore();
const rosterStore = useRosterStore();
const seasons = ref([]);
const seasonTeams = ref([]);
const teams = computed(() => resolveSeasonTeams(seasonTeams.value, teamStore.teams));
const showScheduleMatchDialog = ref(false);
const matchCategories = Object.values(MatchCategory);
const matchStatuses = Object.values(MatchStatus);
const tooltipText = ref("Order of the match in the season schedule");
const matches = ref([]);
const teamDetails = ref([]);
const noMatchesFound = ref(false);
const fixtureFilter = ref({
	season: null,
	team: null,
	category: null,
	status: null,
});
const dropdownPopperOptions = ref({
	placement: "bottom-start",
	modifiers: [
		{
			name: "flip",
			enabled: false,
		},
	],
});
const matchObject = ref({
	team1: null,
	team2: null,
	scheduled_date: null,
	duration: null,
	extra: null,
	golden_strike: null,
	category: null,
	status: MatchStatus.find((status) => status.name === "Scheduled").id,
	order: null,
	season_id: null,
	net_points: null,
	outcome: MatchOutcome.NotDecided,
});

const resetScheduleMatchDialog = () => {
	matchObject.value = {
		team1: null,
		team2: null,
		scheduled_date: null,
		duration: null,
		extra: null,
		golden_strike: null,
		category: null,
		status: MatchStatus.find((status) => status.name === "Scheduled").id,
		order: matchStore.nextMatchOrder,
		season_id: null,
		net_points: null,
		outcome: MatchOutcome.NotDecided,
	};
	showScheduleMatchDialog.value = false;
};

watch(
	() => matchStore.matches,
	(next) => {
		if (!fixtureFilter.value.season) return;
		if (
			next.length === 0 ||
			next.every((match) => match.season_id === fixtureFilter.value.season)
		) {
			matches.value = next;
		}
	},
);

const fetchMatches = async (options) => {
	const quiet = Boolean(options && options.quiet);
	const season = fixtureFilter.value.season;
	if (!season) {
		seasonTeams.value = [];
		return;
	}
	if (!quiet) startLoader();
	try {
		const [, teamsRes] = await Promise.all([
			matchStore.fetchMatches(season),
			seasonService.getTeams(season),
			quiet || !rosterStore.teams.has(season)
				? rosterStore.fetchTeamDetails(season)
				: Promise.resolve(),
		]);
		if (season !== fixtureFilter.value.season) return;
		seasonTeams.value = teamsRes?.data || [];
		teamDetails.value = rosterStore.teams.get(season);
		matches.value = matchStore.matches;
	} catch (error) {
		if (!quiet) throw error;
		console.error("Failed to refresh fixtures", error);
	} finally {
		if (!quiet) pauseLoader();
	}
};

useLive(() => fetchMatches({ quiet: true }), { areas: areas.fixtures });

watch(
	() => seasonStore.visibleSeasons,
	(next) => {
		seasons.value = next;
	},
);
watch(teams, (next) => {
	if (fixtureFilter.value.team && !next.some((team) => team.id === fixtureFilter.value.team)) {
		fixtureFilter.value.team = null;
	}
});

const disabledDate = (time) => {
	const oneDay = 24 * 60 * 60 * 1000;
	return time.getTime() <= Date.now() - oneDay;
};

const applyFilters = (matches) => {
	let filteredMatches = matches;
	if (fixtureFilter.value.team) {
		filteredMatches = filteredMatches.filter(
			(m) =>
				m.team1 === fixtureFilter.value.team ||
				m.team2 === fixtureFilter.value.team,
		);
	}
	if (fixtureFilter.value.category) {
		filteredMatches = filteredMatches.filter(
			(m) => m.category === fixtureFilter.value.category,
		);
	}
	if (fixtureFilter.value.status) {
		filteredMatches = filteredMatches.filter(
			(m) => m.status === fixtureFilter.value.status,
		);
	}
	noMatchesFound.value = filteredMatches.length === 0;
	return filteredMatches;
};

const validateMatchObject = () => {
	const isFinal =
		MatchCategory.find((mc) => mc.name === "Final").id ==
		matchObject.value.category;
	let isValidTeam1 = teams.value.find(
		(team) => team.id === matchObject.value.team1,
	);
	let isValidTeam2 = teams.value.find(
		(team) => team.id === matchObject.value.team2,
	);
	let isValidOpponent = matchObject.value.team1 !== matchObject.value.team2;
	if (!isFinal && (!isValidTeam1 || !isValidTeam2)) {
		notify.warning("Please select an opponent team");
		return false;
	}
	if (
		!(isFinal && !matchObject.value.team && !matchObject.value.team2) &&
		!isValidOpponent
	) {
		notify.warning("Please select a different opponent team");
		return false;
	}
	let isValidSeason = seasons.value.find(
		(season) => season.id === matchObject.value.season_id && isSeasonOpen(season),
	);
	if (!isValidSeason) {
		notify.warning("Please select a scheduled season");
		return false;
	}
	let isValidCategory = matchCategories.find(
		(category) => category.id === matchObject.value.category,
	);
	if (!isValidCategory) {
		notify.warning("Please select a category");
		return false;
	}
	if (matchObject.value.scheduled_date !== null) {
		let scheduledDate = new Date(matchObject.value.scheduled_date);
		let isSameOrAfter = dayjs(scheduledDate).isSameOrAfter(dayjs(), "day");
		let notFittingInSeasonSchedule = matches.value.some(
			(m) =>
				!dayjs(scheduledDate).isSameOrAfter(dayjs(m.scheduled_date), "day"),
		);
		if (!isSameOrAfter || notFittingInSeasonSchedule) {
			notify.warning("Please select a valid date to schedule the match");
			return false;
		}
	} else {
		notify.warning("Please select a date to schedule the match");
		return false;
	}
	return true;
};

const scheduleMatch = async () => {
	if (validateMatchObject()) {
		startLoader();
		const iso = dayjs(matchObject.value.scheduled_date).format(
			"YYYY-MM-DDTHH:mm:ss",
		);
		const dateOnly = iso.split("T")[0];
		matchObject.value.scheduled_date = dateOnly;
		await matchStore.scheduleMatch(matchObject.value);
		matches.value = matchStore.matches;
		resetScheduleMatchDialog();
		pauseLoader();
	}
};

onMounted(async () => {
	seasons.value = seasonStore.visibleSeasons;
	const known = seasons.value.map((season) => season.id);
	const requestedSeason = seasonStore.seasons.length ? matchingId(route.query.season, known) : null;
	fixtureFilter.value.season = seasonStore.seasons.length
		? (requestedSeason ?? seasonStore.selectedSeason)
		: seasonStore.selectedSeason;
	if (
		seasonStore.seasons.length &&
		route.query.season != null &&
		String(route.query.season) !== String(fixtureFilter.value.season ?? "")
	) {
		const next = correctedQuery(route.query, { season: fixtureFilter.value.season ?? null });
		if (next) router.replace({ query: next });
	}
	matchObject.value.order = matchStore.nextMatchOrder;
	matches.value = matchStore.matches;
	if (fixtureFilter.value.season) await fetchMatches();
});
</script>

<style scoped lang="scss">
::v-deep(.el-select__wrapper.is-focused) {
	box-shadow: 0 0 0 1px var(--el-border-color) inset;
}

::v-deep(#match-order.el-input__inner) {
	text-align: center !important;
}

#fixtures-filter {
	padding: 0px 15%;
	margin-bottom: 20px;
	flex-wrap: wrap;
}

#fixtures-paginated-table {
	padding: 0px 15%;
	min-height: calc(100vh - 216px);
}

@media (max-width: 991.98px) {
	#fixtures-filter,
	#fixtures-paginated-table {
		padding-right: 5%;
		padding-left: 5%;
	}

	#fixtures-filter {
		display: grid !important;
		grid-template-columns: repeat(2, minmax(0, 1fr));

		> * {
			width: 100% !important;
		}
	}
}

@media (max-width: 575.98px) {
	#fixtures-wrapper {
		margin-top: 1.5rem !important;
	}

	#fixtures-filter {
		display: grid !important;
		grid-template-columns: 1fr;
		padding-right: 16px;
		padding-left: 16px;
		gap: 10px !important;

		> * {
			width: 100% !important;
		}
	}

	#fixtures-paginated-table {
		padding-right: 16px;
		padding-left: 16px;
	}
}
</style>
