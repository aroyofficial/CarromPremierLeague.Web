<template>
	<div class="admin-page">
		<div class="admin-page-head">
			<div>
				<h1>Matches</h1>
				<p>Schedule fixtures, record results and fill in player scorecards.</p>
			</div>
			<div class="admin-toolbar">
				<el-select v-model="seasonId" placeholder="Choose a season" style="width: 240px" @change="loadSeason">
					<el-option v-for="season in seasons" :key="season.id" :label="season.name" :value="season.id" />
				</el-select>
				<el-select v-model="statusFilter" placeholder="All statuses" clearable style="width: 160px">
					<el-option v-for="status in MatchStatus" :key="status.id" :label="status.name" :value="status.id" />
				</el-select>
				<el-button v-if="can(Permission.MATCHES_CREATE)" type="primary" :disabled="!seasonId" @click="openCreate">
					<el-icon class="me-1"><Plus /></el-icon>New match
				</el-button>
			</div>
		</div>

		<el-empty v-if="!loading && !seasonId" class="admin-page-rest" description="Choose a season to manage its matches" />

		<div v-else class="admin-card admin-table-card">
			<div ref="tableBox" class="admin-table-fill">
			<el-table class="matches-table" :height="tableHeight" :data="filteredMatches" v-loading="loading" empty-text="No matches in this season yet" stripe>
				<el-table-column prop="order" label="#" width="52" />
				<el-table-column label="Date" width="112">
					<template #default="{ row }">{{ row.scheduled_date }}</template>
				</el-table-column>
				<el-table-column label="Category" width="110">
					<template #default="{ row }">{{ categoryName(row.category) }}</template>
				</el-table-column>
				<el-table-column label="Format" width="280">
					<template #default="{ row }">
						<el-tag size="small" effect="plain">{{ matchFormat(row.category) }}</el-tag>
					</template>
				</el-table-column>
				<el-table-column label="Fixture" min-width="220">
					<template #default="{ row }">
						<span class="fixture-line">
							<span :class="{ 'fw-bold': row.outcome === MatchOutcome.Team1Won }">{{ teamName(row.team1) }}</span>
							<span class="text-muted mx-1">vs</span>
							<span :class="{ 'fw-bold': row.outcome === MatchOutcome.Team2Won }">{{ teamName(row.team2) }}</span>
						</span>
					</template>
				</el-table-column>
				<el-table-column label="Stage" width="124">
					<template #default="{ row }">
						<el-tag :type="stageMeta(row).tag" size="small">{{ stageMeta(row).label }}</el-tag>
					</template>
				</el-table-column>
				<el-table-column label="Result" min-width="240">
					<template #default="{ row }">{{ resultText(row) }}</template>
				</el-table-column>
				<el-table-column v-if="hasRowActions" label="" width="300" align="right">
					<template #default="{ row }">
						<div class="row-actions">
							<el-button
								v-if="canUndoReady(row)"
								size="small"
								plain
								:loading="readyBusyId === row.id"
								@click="setReadyState(row, false)"
							>
								Undo ready
							</el-button>
							<el-button
								v-if="primaryStageAction(row)"
								size="small"
								:type="primaryStageAction(row).type"
								:loading="readyBusyId === row.id"
								@click="runStageAction(row)"
							>
								{{ primaryStageAction(row).label }}
							</el-button>
							<el-button v-if="canEditRow(row)" size="small" plain @click="openEdit(row)">Edit</el-button>
							<el-dropdown
								v-if="rowCommands(row).length"
								trigger="click"
								@command="(command) => runRowCommand(command, row)"
							>
								<el-button size="small" :aria-label="`More actions for match ${row.order}`">
									<el-icon><MoreFilled /></el-icon>
								</el-button>
								<template #dropdown>
									<el-dropdown-menu>
										<el-dropdown-item v-if="rowCommands(row).includes('ready')" command="ready">Mark ready</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('clear-ready')" command="clear-ready">
											Clear ready
										</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('reopen')" command="reopen">
											Reopen result on stream
										</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('start')" command="start">Start / Toss</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('live')" command="live">Open live match</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('surrender-1')" command="surrender-1">
											Surrender {{ teamName(row.team1) }}
										</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('surrender-2')" command="surrender-2">
											Surrender {{ teamName(row.team2) }}
										</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('reset')" command="reset">Reset match</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('reset-toss')" command="reset-toss">
											Reset toss
										</el-dropdown-item>
										<el-dropdown-item v-if="rowCommands(row).includes('delete')" command="delete" divided>
											Delete match
										</el-dropdown-item>
									</el-dropdown-menu>
								</template>
							</el-dropdown>
						</div>
					</template>
				</el-table-column>
			</el-table>
			</div>
		</div>

		<el-dialog v-model="dialogOpen" :title="editingMatch ? `Edit match #${editingMatch.order}` : 'New match'" width="min(1080px, 96vw)" class="cpl-dialog-fixed">
			<el-alert
				v-if="!teamOptions.length"
				type="warning"
				:closable="false"
				show-icon
				title="This season has no teams yet. Add teams from the Seasons page first."
				class="mb-3"
			/>
			<el-form novalidate ref="formRef" :model="form" :rules="rules" label-position="top" class="admin-form-grid" @submit.prevent>
				<el-form-item label="Team 1" prop="team1">
					<el-select v-model="form.team1" clearable placeholder="Team 1" :disabled="playedLocked">
						<el-option v-for="team in teamOptions" :key="team.id" :label="team.name" :value="team.id" />
					</el-select>
				</el-form-item>
				<el-form-item label="Team 2" prop="team2">
					<el-select v-model="form.team2" clearable placeholder="Team 2" :disabled="playedLocked">
						<el-option v-for="team in teamOptions" :key="team.id" :label="team.name" :value="team.id" />
					</el-select>
				</el-form-item>
				<el-form-item label="Scheduled date" prop="scheduled_date">
					<el-date-picker v-model="form.scheduled_date" type="date" value-format="YYYY-MM-DD" :disabled="playedLocked" />
				</el-form-item>
				<el-form-item v-if="!editingMatch" label="Category" prop="category">
					<el-select v-model="form.category">
						<el-option v-for="category in MatchCategory" :key="category.id" :label="category.name" :value="category.id" />
					</el-select>
				</el-form-item>
				<el-form-item v-if="!editingMatch" label="Match order" prop="order">
					<el-input-number v-model="form.order" :min="1" />
				</el-form-item>
				<el-alert
					class="span-2"
					type="warning"
					:closable="false"
					show-icon
					:title="createRuleTitle"
				/>
			</el-form>
			<div v-if="editingMatch" class="span-2 scorecard-editor">
				<h2>Player metrics</h2>
				<div v-loading="editScoreLoading">
					<el-alert
						v-if="!editScoreRows.length && !editScoreLoading"
						type="info"
						:closable="false"
						show-icon
						title="No players are on these teams' rosters for this season."
					/>
					<el-table v-else :data="editScoreRows" size="small">
						<el-table-column label="Player" min-width="180">
							<template #default="{ row }">
								<div>{{ row.name }}</div>
								<small class="text-muted">{{ row.team_name }}</small>
							</template>
						</el-table-column>
						<el-table-column label="Own coins" width="140">
							<template #default="{ row }"><el-input-number v-model="row.coins_pocketed" :min="bounds(editScoreRows, row).ownMin" :max="bounds(editScoreRows, row).ownMax" size="small" /></template>
						</el-table-column>
						<el-table-column label="Opponent coins" width="150">
							<template #default="{ row }"><el-input-number v-model="row.opponent_coins_pocketed" :min="bounds(editScoreRows, row).opponentMin" :max="bounds(editScoreRows, row).opponentMax" size="small" /></template>
						</el-table-column>
						<el-table-column label="Single fines" width="140">
							<template #default="{ row }"><el-input-number v-model="row.single_fines" :min="bounds(editScoreRows, row).singleMin" :max="bounds(editScoreRows, row).singleMax" size="small" /></template>
						</el-table-column>
						<el-table-column label="Double fines" width="140">
							<template #default="{ row }"><el-input-number v-model="row.double_fines" :min="bounds(editScoreRows, row).doubleMin" :max="bounds(editScoreRows, row).doubleMax" size="small" /></template>
						</el-table-column>
						<el-table-column label="Strikers" width="130">
							<template #default="{ row }"><el-input-number v-model="row.strikers_pocketed" :min="0" :max="255" size="small" /></template>
						</el-table-column>
					</el-table>
				</div>
			</div>
			<el-alert
				v-if="form.status === 3"
				type="warning"
				:closable="false"
				show-icon
				title="Marking a match as Played locks it. Make sure the result is correct."
			/>
			<template #footer>
				<el-button @click="dialogOpen = false">Cancel</el-button>
				<el-button type="primary" :loading="saving" @click="save">Save</el-button>
			</template>
		</el-dialog>

		<MatchCard
			v-if="runningMatch"
			ref="runner"
			:key="runningMatch.id"
			:match="runningMatch"
			headless
			@closed="closeMatchRunner"
		/>
	</div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import { ElMessageBox } from "element-plus";
import { notify } from "@/utils/notify";
import { MoreFilled, Plus } from "@element-plus/icons-vue";
import MatchCard from "@/components/MatchCard.vue";
import { adminApi } from "@/services/adminService";
import { useRosterStore } from "@/store/rosterStore";
import { useTeamStore } from "@/store/teamStore";
import { confirmDelete, defaultSeasonId, runAction, unwrap } from "@/utils/adminHelpers";
import { MatchCategory, MatchOutcome, MatchStatus, TossOutcome } from "@/utils/constants";
import { pauseLoader, settlePageLoader, startLoader } from "@/utils/common";
import { bothTeamsReachedNine, coinBounds, colourOverflow, isKnockoutCategoryId } from "@/utils/coinLimits";
import { usePermissions } from "@/utils/permissions";
import { areas } from "@/utils/realtimeRules";
import { useFillHeight } from "@/utils/useFillHeight";
import { useAdminLive } from "@/utils/useLive";
import { awaitsCompletion, isConcluded, isReady, MATCH_STAGE_META, matchStage, resultLine } from "@/utils/widgetScore";
import { useSettingsStore } from "@/store/settingsStore";
import { knockoutFormatLabel, leagueFormatLabel, matchCreateRule } from "@/utils/queenRules";
import { resolveSeasonTeams } from "@/utils/seasonTeams";

const { Permission, can, canAny, canAll } = usePermissions();
const { box: tableBox, height: tableHeight } = useFillHeight();
const teamStore = useTeamStore();
const rosterStore = useRosterStore();
const settingsStore = useSettingsStore();

const playedStatusId = MatchStatus.find((status) => status.name === "Played")?.id;
const inProgressStatusId = MatchStatus.find((status) => status.name === "In Progress")?.id;
const readyBusyId = ref(null);

const canRunMatch = () => canAll([Permission.MATCHES_UPDATE, Permission.MATCHES_SCORECARD]);
const hasBothTeams = (row) => Boolean(row?.team1 && row?.team2);
const stageMeta = (row) => {
	// A finished match stays on the stream until an operator marks it complete.
	if (awaitsCompletion(row)) return { label: "On stream", tag: "warning" };
	return MATCH_STAGE_META[matchStage(row)] || MATCH_STAGE_META.scheduled;
};

const canUndoReady = (row) =>
	(matchStage(row) === "ready" || matchStage(row) === "toss_done") && isReady(row) && can(Permission.MATCHES_UPDATE);

const primaryStageAction = (row) => {
	const stage = matchStage(row);
	if (stage === "played" && awaitsCompletion(row) && can(Permission.MATCHES_UPDATE)) {
		return { kind: "conclude", label: "Mark complete", type: "success" };
	}
	if (stage === "scheduled" && hasBothTeams(row) && can(Permission.MATCHES_UPDATE)) {
		return { kind: "ready", label: "Mark ready", type: "primary" };
	}
	if (stage === "ready" && canRunMatch()) {
		return { kind: "toss", label: "Toss", type: "warning" };
	}
	if (stage === "toss_done" && canRunMatch()) {
		return { kind: "go_live", label: "Go live", type: "success" };
	}
	if (stage === "live" && canRunMatch()) {
		return { kind: "live", label: "Live score", type: "danger" };
	}
	return null;
};

const canEditRow = (row) =>
	row.status === playedStatusId ? can(Permission.MATCHES_SCORECARD) : can(Permission.MATCHES_UPDATE);

const rowCommands = (row) => {
	const commands = [];
	if (row.status === 1 && hasBothTeams(row) && !isReady(row) && !canResetToss(row) && can(Permission.MATCHES_UPDATE)) {
		commands.push("ready");
	}
	if (row.status === 1 && isReady(row) && can(Permission.MATCHES_UPDATE)) {
		commands.push("clear-ready");
	}
	if (isConcluded(row) && can(Permission.MATCHES_UPDATE)) commands.push("reopen");
	if (row.status === 1 && canRunMatch()) commands.push("start");
	if (row.status === inProgressStatusId && canRunMatch()) commands.push("live");
	if (canSurrenderRow(row)) commands.push("surrender-1", "surrender-2");
	if (row.status !== 1 && can(Permission.MATCHES_RESET)) commands.push("reset");
	if (canResetToss(row) && can(Permission.MATCHES_UPDATE)) commands.push("reset-toss");
	if (can(Permission.MATCHES_DELETE)) commands.push("delete");
	return commands;
};

const hasRowActions = computed(() =>
	canAny([
		Permission.MATCHES_UPDATE,
		Permission.MATCHES_SCORECARD,
		Permission.MATCHES_RESET,
		Permission.MATCHES_DELETE,
	]),
);

const seasons = ref([]);
const teams = ref([]);
const seasonId = ref(null);
const seasonTeams = ref([]);
const matches = ref([]);
const loading = ref(true);
const statusFilter = ref(null);

const teamById = computed(() => new Map(teams.value.map((team) => [team.id, team.name])));
const teamName = (id) => (id ? teamById.value.get(id) || `Team #${id}` : "TBD");
const categoryName = (id) => MatchCategory.find((item) => item.id === id)?.name || `#${id}`;
const statusName = (id) => MatchStatus.find((item) => item.id === id)?.name || `#${id}`;
const statusTag = (id) => ({ 1: "info", 2: "warning", 3: "success" })[id] || "info";
const matchFormat = (category) => {
	if (category === 1) return leagueFormatLabel(settingsStore);
	if (category === 7) return "Winner selection";
	return knockoutFormatLabel(settingsStore);
};
const teamOptions = computed(() => resolveSeasonTeams(seasonTeams.value, teams.value));

const filteredMatches = computed(() =>
	statusFilter.value ? matches.value.filter((match) => match.status === statusFilter.value) : matches.value,
);

const tossWinnerName = (match) => {
	if (match.toss_outcome === TossOutcome.Team1Won) return teamName(match.team1);
	if (match.toss_outcome === TossOutcome.Team2Won) return teamName(match.team2);
	return "";
};

const canResetToss = (match) => match.status === 1 && tossWinnerName(match) !== "";

const canSurrenderRow = (row) =>
	can(Permission.MATCHES_UPDATE) && hasBothTeams(row) && row.status !== playedStatusId;

const resultText = (match) => {
	const line = resultLine({
		...match,
		team1: { id: match.team1, name: teamName(match.team1) },
		team2: { id: match.team2, name: teamName(match.team2) },
	});
	if (line) return line;
	const tossWinner = tossWinnerName(match);
	if (match.status === 1 && tossWinner) return `${tossWinner} won the toss`;
	return match.status === 3 ? "No result" : "–";
};

const surrender = async (match, teamId) => {
	const otherId = teamId === match.team1 ? match.team2 : match.team1;
	const giver = teamName(teamId);
	const other = teamName(otherId);
	const isLeague = match.category === 1;
	const confirmText = isLeague
		? `${giver} surrenders. The match will not be played and ${other} receives 2 points.`
		: `${giver} surrenders. The match will not be played and ${other} wins the match.`;
	const successText = isLeague
		? `${giver} surrendered. ${other} is awarded 2 points.`
		: `${giver} surrendered. ${other} wins the match.`;
	const confirmed = await ElMessageBox.confirm(
		confirmText,
		"Record a surrender?",
		{ confirmButtonText: "Surrender", cancelButtonText: "Cancel", type: "warning" },
	)
		.then(() => true)
		.catch(() => false);
	if (!confirmed) return;
	const { ok } = await runAction(
		() => adminApi.matches.surrender(match.id, teamId),
		successText,
	);
	if (ok) await loadSeason();
};

const loadSeason = async () => {
	if (!seasonId.value) return;
	loading.value = true;
	const { ok, result } = await runAction(() =>
		Promise.all([adminApi.matches.list(seasonId.value), adminApi.seasons.teams(seasonId.value)]),
	);
	if (ok) {
		matches.value = unwrap(result[0]) || [];
		seasonTeams.value = unwrap(result[1]) || [];
	}
	loading.value = false;
};

const dialogOpen = ref(false);
const saving = ref(false);
const editingMatch = ref(null);
const formRef = ref(null);
const form = reactive({});
const createRuleTitle = computed(() => matchCreateRule(settingsStore, form.category));
const editScoreRows = ref([]);
const editScoreLoading = ref(false);
const seasonRoster = ref([]);
const playedLocked = computed(() => editingMatch.value?.status === 3);

const nextOrder = () => matches.value.reduce((max, match) => Math.max(max, match.order || 0), 0) + 1;

const rules = {
	scheduled_date: [{ required: true, message: "Pick a date", trigger: "change" }],
	category: [{ required: true, message: "Pick a category", trigger: "change" }],
	order: [{ required: true, message: "Order is required", trigger: "change" }],
	team1: [
		{
			validator: (_rule, value, callback) =>
				!value && !editingMatch.value && form.category !== 2
					? callback(new Error("Pick team 1 (only a Final can be scheduled without teams)"))
					: callback(),
			trigger: "change",
		},
	],
	team2: [
		{
			validator: (_rule, value, callback) => {
				if (value && form.team1 && value === form.team1) return callback(new Error("Pick two different teams"));
				if (!value && !editingMatch.value && form.category !== 2) {
					return callback(new Error("Pick team 2 (only a Final can be scheduled without teams)"));
				}
				return callback();
			},
			trigger: "change",
		},
	],
};

const openCreate = () => {
	editingMatch.value = null;
	editScoreRows.value = [];
	const season = seasons.value.find((item) => item.id === seasonId.value);
	Object.keys(form).forEach((key) => delete form[key]);
	Object.assign(form, {
		team1: null,
		team2: null,
		scheduled_date: season?.start_date || null,
		category: 1,
		order: nextOrder(),
		status: 1,
		outcome: MatchOutcome.NotDecided,
		net_points: null,
	});
	dialogOpen.value = true;
	formRef.value?.clearValidate();
};

const metricRows = (match, roster, existingStats) => {
	const existing = new Map((existingStats || []).map((stat) => [stat.player_id, stat]));
	return roster
		.filter((item) => [match.team1, match.team2].includes(item.team_id))
		.sort((left, right) => (left.team_id === right.team_id ? 0 : left.team_id === match.team1 ? -1 : 1))
		.map((item) => {
			const stat = existing.get(item.player_id) || {};
			return {
				player_id: item.player_id,
				team_id: item.team_id,
				name: `${item.first_name} ${item.last_name}`,
				team_name: item.team_name,
				coins_pocketed: stat.coins_pocketed ?? 0,
				opponent_coins_pocketed: stat.opponent_coins_pocketed ?? 0,
				single_fines: stat.single_fines || (!stat.double_fines ? stat.coins_fined || 0 : 0),
				double_fines: stat.double_fines ?? 0,
				strikers_pocketed: stat.strikers_pocketed ?? 0,
				shots_taken: stat.shots_taken ?? 0,
			};
		});
};

const statsPayload = (rows) =>
	rows.map((row) => ({
		player_id: row.player_id,
		coins_pocketed: row.coins_pocketed ?? 0,
		opponent_coins_pocketed: row.opponent_coins_pocketed ?? 0,
		single_fines: row.single_fines ?? 0,
		double_fines: row.double_fines ?? 0,
		strikers_pocketed: row.strikers_pocketed ?? 0,
		coins_fined: (row.single_fines || 0) + 2 * (row.double_fines || 0),
		shots_taken: row.shots_taken ?? 0,
	}));

const limitRow = (row) => ({
	id: row.player_id,
	teamId: row.team_id,
	own: row.coins_pocketed,
	opponent: row.opponent_coins_pocketed,
	single: row.single_fines,
	double: row.double_fines,
});

const editingKnockout = () => isKnockoutCategoryId(editingMatch.value?.category);

const bounds = (rows, row) => coinBounds(rows.map(limitRow), limitRow(row), { knockout: editingKnockout() });

const colorOverflow = (rows) => {
	const limits = rows.map(limitRow);
	const teams = [...new Set(rows.map((row) => row.team_id))];
	for (const teamId of teams) {
		if (colourOverflow(limits, teamId)) return teamName(teamId);
	}
	return "";
};

const bothColoursCleared = (rows) => {
	if (!editingKnockout()) return false;
	const teams = [...new Set(rows.filter((row) => row.team_id != null).map((row) => row.team_id))];
	return bothTeamsReachedNine(rows.map(limitRow), teams);
};

const loadMetricRows = async (match) => {
	const { ok, result } = await runAction(() =>
		Promise.all([
			adminApi.rosters.season(match.season_id),
			adminApi.matches.stats(match.id),
			adminApi.matches.lineup(match.id).catch(() => null),
		]),
	);
	if (!ok) return null;
	seasonRoster.value = unwrap(result[0])?.rosters || [];
	const lineup = unwrap(result[2]);
	if (lineup?.teams?.length) {
		const playing = new Set(lineup.teams.flatMap((team) => team.player_ids || []));
		if (playing.size) {
			seasonRoster.value = seasonRoster.value.filter((item) => playing.has(item.player_id));
		}
	}
	return metricRows(match, seasonRoster.value, unwrap(result[1]) || []);
};

const openEdit = async (match) => {
	editingMatch.value = match;
	editScoreRows.value = [];
	seasonRoster.value = [];
	Object.keys(form).forEach((key) => delete form[key]);
	Object.assign(form, {
		team1: match.team1,
		team2: match.team2,
		scheduled_date: match.scheduled_date,
		category: match.category,
	});
	dialogOpen.value = true;
	formRef.value?.clearValidate();
	editScoreLoading.value = true;
	const rows = await loadMetricRows(match);
	if (rows) editScoreRows.value = rows;
	editScoreLoading.value = false;
};

watch(
	() => [form.team1, form.team2],
	() => {
		if (!dialogOpen.value || !editingMatch.value || !seasonRoster.value.length) return;
		const previous = new Map(editScoreRows.value.map((row) => [row.player_id, row]));
		const match = { ...editingMatch.value, team1: form.team1, team2: form.team2 };
		editScoreRows.value = metricRows(match, seasonRoster.value, []).map((row) => previous.get(row.player_id) || row);
	},
);

const save = async () => {
	const valid = await formRef.value.validate().catch(() => false);
	if (!valid) return;
	const rows = editingMatch.value ? editScoreRows.value : [];
	const overflow = colorOverflow(rows);
	if (overflow) {
		notify.error(`${overflow}'s colour would have more than 9 coins off the board after fines.`);
		return;
	}
	if (bothColoursCleared(rows)) {
		notify.error("Both teams cannot be on 9 at the same time in a knockout match.");
		return;
	}
	saving.value = true;
	let ok = true;
	if (!playedLocked.value) {
		const payload = { ...form };
		({ ok } = await runAction(
			() =>
				editingMatch.value
					? adminApi.matches.update(editingMatch.value.id, payload)
					: adminApi.matches.create({ ...payload, season_id: seasonId.value }),
			editingMatch.value ? "Match updated" : "Match scheduled",
		));
	}
	if (ok && editingMatch.value && rows.length) {
		({ ok } = await runAction(
			() => adminApi.matches.saveStats(editingMatch.value.id, statsPayload(rows)),
			playedLocked.value ? "Scorecard saved" : undefined,
		));
	}
	saving.value = false;
	if (ok) {
		dialogOpen.value = false;
		await loadSeason();
	}
};

// Start and Open live match use the fixture card's own Match Info dialog, toss and match manager,
// so the toss, the scheduled-day rule and the clock behave the same as on the public fixtures.
const runningMatch = ref(null);
const runner = ref(null);

const openMatchRunner = async (match, { directStage = false } = {}) => {
	if (!match.team1 || !match.team2) {
		notify.error("Both teams must be assigned before starting a match.");
		return;
	}
	startLoader();
	try {
		await Promise.all([
			teamStore.teams.length ? null : teamStore.fetchTeams(),
			rosterStore.fetchTeamDetails(match.season_id),
		]);
	} catch (error) {
		console.error("Failed to load teams for the match", error);
	} finally {
		pauseLoader();
	}
	runningMatch.value = { ...match };
	await nextTick();
	await runner.value?.open({ directStage });
};

const setReadyState = async (match, ready) => {
	if (!hasBothTeams(match)) {
		notify.error("Both teams must be assigned before marking a match ready.");
		return;
	}
	readyBusyId.value = match.id;
	const { ok } = await runAction(
		() => adminApi.matches.update(match.id, { is_ready: ready }),
		ready ? `Match #${match.order} is now Ready on stream` : `Cleared Ready on match #${match.order}`,
	);
	readyBusyId.value = null;
	if (ok) await loadSeason();
};

const setConcludedState = async (match, concluded) => {
	readyBusyId.value = match.id;
	const { ok } = await runAction(
		() => adminApi.matches.update(match.id, { is_concluded: concluded }),
		concluded
			? `Match #${match.order} marked complete; the stream moves on from its result`
			: `Match #${match.order} result is back on the stream`,
	);
	readyBusyId.value = null;
	if (ok) await loadSeason();
};

const runStageAction = (match) => {
	const action = primaryStageAction(match);
	if (!action) return;
	if (action.kind === "ready") {
		setReadyState(match, true);
		return;
	}
	if (action.kind === "conclude") {
		setConcludedState(match, true);
		return;
	}
	openMatchRunner(match, { directStage: true });
};

const closeMatchRunner = async () => {
	runningMatch.value = null;
	await loadSeason();
};

const resetToss = async (match) => {
	const winner = tossWinnerName(match);
	const confirmed = await ElMessageBox.confirm(
		`Reset the toss for match #${match.order}? ${winner} won the toss, and the match has not started. The fixture stays Scheduled.`,
		"Reset toss",
		{ confirmButtonText: "Reset toss", cancelButtonText: "Cancel", type: "warning" },
	)
		.then(() => true)
		.catch(() => false);
	if (!confirmed) return;
	const { ok } = await runAction(
		() => adminApi.matches.update(match.id, { toss_outcome: TossOutcome.NotDecided }),
		"Toss reset",
	);
	if (ok) await loadSeason();
};

const reset = async (match) => {
	const confirmed = await ElMessageBox.confirm(
		`Reset match #${match.order} (${teamName(match.team1)} vs ${teamName(match.team2)})? This clears the toss, the clock, the result and every player's scorecard, and puts the match back to Scheduled.`,
		"Reset match",
		{ confirmButtonText: "Reset match", cancelButtonText: "Cancel", type: "warning", confirmButtonClass: "el-button--danger" },
	)
		.then(() => true)
		.catch(() => false);
	if (!confirmed) return;
	const { ok } = await runAction(() => adminApi.matches.reset(match.id), "Match reset to Scheduled");
	if (ok) await loadSeason();
};

const remove = async (match) => {
	if (!(await confirmDelete(`match #${match.order} (${teamName(match.team1)} vs ${teamName(match.team2)})`))) return;
	const { ok } = await runAction(() => adminApi.matches.remove(match.id), "Match deleted");
	if (ok) await loadSeason();
};

const runRowCommand = (command, match) => {
	if (command === "ready") setReadyState(match, true);
	else if (command === "clear-ready") setReadyState(match, false);
	else if (command === "reopen") setConcludedState(match, false);
	else if (command === "start") openMatchRunner(match);
	else if (command === "live") openMatchRunner(match, { directStage: true });
	else if (command === "surrender-1") surrender(match, match.team1);
	else if (command === "surrender-2") surrender(match, match.team2);
	else if (command === "reset") reset(match);
	else if (command === "reset-toss") resetToss(match);
	else if (command === "delete") remove(match);
};

useAdminLive(
	async () => {
		if (loading.value || saving.value) return;
		try {
			const [seasonList, teamList] = await Promise.all([adminApi.seasons.list(), adminApi.teams.list()]);
			seasons.value = unwrap(seasonList) || [];
			teams.value = unwrap(teamList) || [];
			const shown = seasonId.value;
			if (!shown) return;
			const [matchList, teamLinks] = await Promise.all([adminApi.matches.list(shown), adminApi.seasons.teams(shown)]);
			if (shown !== seasonId.value) return;
			matches.value = unwrap(matchList) || [];
			seasonTeams.value = unwrap(teamLinks) || [];
		} catch (error) {
			console.error("Failed to refresh matches", error);
		}
	},
	{ areas: areas.adminMatches },
);

onMounted(() =>
	settlePageLoader(async () => {
		const { ok, result } = await runAction(() => Promise.all([adminApi.seasons.list(), adminApi.teams.list()]));
		if (!ok) {
			loading.value = false;
			return;
		}
		seasons.value = unwrap(result[0]) || [];
		teams.value = unwrap(result[1]) || [];
		if (seasons.value.length) {
			seasonId.value = defaultSeasonId(seasons.value);
			await loadSeason();
			return;
		}
		loading.value = false;
	}),
);
</script>

<style scoped>
.scorecard-editor {
	margin-top: 8px;
}

.scorecard-editor h2 {
	margin: 0 0 12px;
	font-size: 16px;
}

.matches-table {
	width: 100%;
}

.fixture-line {
	line-height: 1.35;
}

.row-actions {
	display: inline-flex;
	align-items: center;
	gap: 6px;
}
</style>
