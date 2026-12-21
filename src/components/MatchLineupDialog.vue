<template>
	<el-dialog
		v-model="open"
		title="Confirm who is playing"
		width="min(560px, 94vw)"
		align-center
		:close-on-click-modal="false"
		:close-on-press-escape="false"
		:show-close="false"
	>
		<p class="lineup-note">
			A team has more than two players this season. Pick the two who play this match for each such team; the rest stay on the bench for this match.
		</p>
		<div v-for="choice in draft" :key="choice.team_id" class="lineup-team">
			<h3>{{ choice.team_name || `Team ${choice.team_id}` }}</h3>
			<template v-if="choice.needsSelection">
				<el-checkbox-group v-model="choice.selected">
					<el-checkbox
						v-for="player in choice.players"
						:key="player.player_id"
						:value="player.player_id"
						:disabled="choice.selected.length >= PLAYERS_PER_MATCH && !choice.selected.includes(player.player_id)"
						class="lineup-player"
					>
						<span class="lineup-player-label">
							<EntityImage :src="player.avatar_url || ''" :name="playerName(player)" kind="player" class="lineup-avatar" />
							<span>{{ playerName(player) }}</span>
						</span>
					</el-checkbox>
				</el-checkbox-group>
				<p class="lineup-count" :class="{ 'is-ready': choice.selected.length === PLAYERS_PER_MATCH }">
					{{ choice.selected.length }} of {{ PLAYERS_PER_MATCH }} picked
				</p>
			</template>
			<p v-else class="lineup-count is-ready">
				Playing: {{ choice.players.map((player) => playerName(player)).join(", ") }}
			</p>
		</div>
		<template #footer>
			<el-button @click="cancel">Cancel</el-button>
			<el-button type="primary" :disabled="!lineupReady(draft)" :loading="saving" @click="confirm">
				Confirm players
			</el-button>
		</template>
	</el-dialog>
</template>

<script setup>
import { ref, watch } from "vue";
import EntityImage from "@/components/EntityImage.vue";
import { playerName } from "@/utils/media";
import { lineupReady, PLAYERS_PER_MATCH } from "@/utils/matchLineup";

const props = defineProps({
	modelValue: { type: Boolean, default: false },
	choices: { type: Array, default: () => [] },
	saving: { type: Boolean, default: false },
});
const emit = defineEmits(["update:modelValue", "confirm", "cancel"]);

const open = ref(false);
const draft = ref([]);

watch(
	() => props.modelValue,
	(value) => {
		open.value = value;
		if (value) {
			draft.value = props.choices.map((choice) => ({ ...choice, selected: [...(choice.selected || [])] }));
		}
	},
	{ immediate: true },
);

watch(open, (value) => {
	if (value !== props.modelValue) emit("update:modelValue", value);
});

const cancel = () => {
	open.value = false;
	emit("cancel");
};

const confirm = () => {
	if (!lineupReady(draft.value)) return;
	emit("confirm", draft.value.map((choice) => ({ ...choice, selected: [...choice.selected] })));
};
</script>

<style scoped>
.lineup-note {
	margin: 0 0 8px;
}

.lineup-team {
	margin-top: 16px;
}

.lineup-team h3 {
	margin: 0 0 8px;
	font-size: 15px;
}

.lineup-player {
	display: flex;
	width: 100%;
	height: auto;
	margin: 0 0 6px;
}

.lineup-player-label {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.lineup-avatar {
	width: 28px;
	height: 28px;
	border-radius: 50%;
}

.lineup-count {
	margin: 4px 0 0;
	font-size: 13px;
	color: var(--cpl-ink-600);
}

.lineup-count.is-ready {
	color: var(--el-color-success);
}
</style>
