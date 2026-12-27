<template>
	<div :id="`match-${match.id}`">
		<div
			v-if="!headless"
			class="row align-items-center border p-4 match-card"
			:class="{
				'golden-glow':
					match.category === MatchCategory.find((mc) => mc.name === 'Final').id,
			}"
			role="button"
			:tabindex="match.team1 && match.team2 ? 0 : -1"
			:aria-label="match.team1 && match.team2 ? `View ${getCategoryLabel()} match information for ${getTeam(match.team1)?.name || 'Team 1'} versus ${getTeam(match.team2)?.name || 'Team 2'}` : 'Match teams are to be decided'"
			@click="match.team1 && match.team2 && openMatchManagementDialog()"
			@keydown.enter="match.team1 && match.team2 && openMatchManagementDialog()"
			@keydown.space.prevent="match.team1 && match.team2 && openMatchManagementDialog()"
		>
			<div class="col-1">
				<EntityImage :src="getTeamLogo(match.team1)" :name="teamLabel(match.team1)" kind="team" class="fixtures-team-logo" />
			</div>
			<div class="col-3-5 fixture-team-name ps-4">
				{{ match.team1 ? getTeam(match.team1).name : "TBD" }}
			</div>
			<div
				class="col-3 d-flex justify-content-center align-items-center flex-column"
			>
				<div class="versus-text">{{ getCategoryLabel() }} · Match {{ match.order }}</div>
				<div class="match-calendar-slot mt-1" @click.stop @keydown.stop>
					<AddToCalendarMenu :match-id="match.id" />
				</div>
				<div
					class="toss-text"
					v-if="match.toss_outcome !== TossOutcome.NotDecided"
				>
					{{
						getTeam(
							match.toss_outcome === TossOutcome.Team1Won
								? match.team1
								: match.team2,
						).name
					}}
					won the toss
				</div>
				<div class="match-status-text text-center">
					{{ getStatusText() }}
				</div>
			</div>
			<div class="col-3-5 d-flex justify-content-end fixture-team-name pe-4">
				{{ match.team2 ? getTeam(match.team2).name : "TBD" }}
			</div>
			<div class="col-1 d-flex justify-content-end">
				<EntityImage :src="getTeamLogo(match.team2)" :name="teamLabel(match.team2)" kind="team" class="fixtures-team-logo" />
			</div>
		</div>
		<el-dialog
			title="Match Info"
			v-model="showMatchManagementDialog"
			:close-on-click-modal="false"
			:close-on-press-escape="false"
			:show-close="false"
			:fullscreen="showMatchManager"
			width="min(720px, 94vw)"
			align-center
		>
			<div v-if="showMatchManager" class="match-manager">
				<div id="match-live-info" class="row d-flex p-4">
					<div
						class="team-match-info col d-flex flex-column justify-content-center align-items-center"
					>
						<div>
							<EntityImage :src="getTeamLogo(match.team1)" :name="teamLabel(match.team1)" kind="team" class="match-team-logo" />
						</div>
						<div class="team-scorecard mt-3 p-3 border rounded">
							<p v-if="!scorecard.team1.players.length" class="score-empty">No players are rostered for this team.</p>
							<article
								v-for="player in scorecard.team1.players"
								:key="player.id || player.first_name"
								class="score-player"
							>
								<div class="score-player-name">
									<EntityImage :src="player.avatar_url || ''" :name="playerName(player)" kind="player" class="player-avatar border" />
									<strong>{{ player.first_name }} {{ player.last_name }}</strong>
								</div>
								<div class="score-metric">
									<span>Own coins pocketed</span>
									<el-input-number v-model="player.coins" size="small" :min="playerBounds(player).ownMin" :max="playerBounds(player).ownMax" :readonly="!live" />
									<small class="score-limit">{{ limitText(playerBounds(player).ownMin, playerBounds(player).ownMax) }}</small>
								</div>
								<div class="score-metric">
									<span>Opponent coins pocketed</span>
									<el-input-number v-model="player.opponent" size="small" :min="playerBounds(player).opponentMin" :max="playerBounds(player).opponentMax" :readonly="!live" />
									<small class="score-limit">{{ opponentLimitText(player) }}</small>
								</div>
								<div class="score-metric">
									<span>Single fines (1 coin)</span>
									<el-input-number v-model="player.single" size="small" :min="playerBounds(player).singleMin" :max="playerBounds(player).singleMax" :readonly="!live" />
									<small v-if="playerBounds(player).singleMin" class="score-limit">At least {{ playerBounds(player).singleMin }}</small>
								</div>
								<div class="score-metric">
									<span>Double fines (2 coins)</span>
									<el-input-number v-model="player.double" size="small" :min="playerBounds(player).doubleMin" :max="playerBounds(player).doubleMax" :readonly="!live" />
									<small v-if="playerBounds(player).doubleMin" class="score-limit">At least {{ playerBounds(player).doubleMin }}</small>
								</div>
								<div class="score-metric">
									<span>Strikers pocketed</span>
									<el-input-number v-model="player.strikers" size="small" :min="0" :readonly="!live" />
								</div>
							</article>
						</div>
						<div v-if="canSurrender()" class="team-surrender-action">
							<el-button
								type="danger"
								plain
								:aria-label="`Surrender ${teamLabel(match.team1) || 'team 1'}`"
								@click="surrenderTeam(match.team1)"
							>
								Surrender
							</el-button>
						</div>
					</div>
					<div
						class="col d-flex flex-column gap-0 align-items-center justify-content-center"
					>
						<div class="mb-4 text-center">
							<div class="poppins-bold">{{ isGoldenStrikeCategory(match.category) ? "Golden Strike" : `Match ${match.order}` }}</div>
							<p v-if="leagueQueenNote" class="small mb-0 mt-2 px-3">{{ leagueQueenNote }}</p>
							<div v-if="showQueenScore" class="queen-score mt-3">
								<div class="small mb-2">Who has the Queen?</div>
								<el-radio-group v-model="queenTeamId" :disabled="!live" size="small">
									<el-radio-button :value="0">Neither</el-radio-button>
									<el-radio-button :value="match.team1">{{ teamLabel(match.team1) }}</el-radio-button>
									<el-radio-button :value="match.team2">{{ teamLabel(match.team2) }}</el-radio-button>
								</el-radio-group>
								<label v-if="queenNeedsCover" class="d-flex align-items-center justify-content-center gap-2 mt-2 mb-0 small">
									<el-switch v-model="queenCovered" :disabled="!live || !queenTeamId" />
									Covered
								</label>
							</div>
						</div>
						<template v-if="!isGoldenStrikeCategory(match.category)">
							<div id="stopwatch-head-btn" class="d-flex">
								<div
									v-for="i in [1, 2, 3, 4, 5]"
									:key="i"
									class="stopwatch-head-btn-knurling"
								></div>
							</div>
							<div id="stopwatch-head-pin"></div>
							<div
								id="stopwatch"
								class="d-flex align-items-center justify-content-center"
							>
								<div class="countdown-frozen">{{ forwardClock }}</div>
							</div>
						</template>
						<div v-if="timeUpDecision" class="level-decision mt-4" role="alert">
							<template v-if="timeUpDecision === 'extra_time' || timeUpDecision === 'extra_time_declined'">
								<strong>
									{{ timeUpDecision === "extra_time" ? "Regulation time is over and the scores are level" : "Recorded as a tie unless you play on" }}
								</strong>
								<span>Play {{ settingsStore.extra_minutes }} minutes of extra time, or finish the match as a tie.</span>
								<div class="level-decision-actions">
									<el-button type="warning" @click="handleRegulationDecision(true)">Go to extra time</el-button>
									<el-button v-if="timeUpDecision === 'extra_time'" @click="handleRegulationDecision(false)">Record a tie</el-button>
								</div>
							</template>
							<template v-else-if="timeUpDecision === 'golden_strike' || timeUpDecision === 'golden_strike_declined'">
								<strong>
									{{ timeUpDecision === "golden_strike" ? "Extra time is over and the scores are still level" : "Recorded as a tie unless you play on" }}
								</strong>
								<span>Decide it on a Golden Strike inside this match, or finish the match as a tie.</span>
								<div class="level-decision-actions">
									<el-button type="warning" @click="handleExtraDecision(true)">Go to Golden Strike</el-button>
									<el-button v-if="timeUpDecision === 'golden_strike'" @click="handleExtraDecision(false)">Record a tie</el-button>
								</div>
							</template>
							<template v-else>
								<strong>Golden Strike</strong>
								<span>Pick the winner of the Golden Strike, then finish the match.</span>
								<div class="level-decision-actions">
									<el-button type="warning" @click="openGoldenStrikeDialog()">Choose the winner</el-button>
								</div>
							</template>
						</div>
						<div class="mt-5 live-badge" :class="{ disabled: !live }">
							<span class="live-icon"></span>
							{{ live ? "Live" : "Starting" }}
						</div>
						<div class="mt-2">
							{{ getTossText() }}
						</div>
					</div>
					<div
						class="team-match-info col d-flex flex-column justify-content-center align-items-center"
					>
						<div>
							<EntityImage :src="getTeamLogo(match.team2)" :name="teamLabel(match.team2)" kind="team" class="match-team-logo" />
						</div>
						<div class="team-scorecard mt-3 p-3 border rounded">
							<p v-if="!scorecard.team2.players.length" class="score-empty">No players are rostered for this team.</p>
							<article
								v-for="player in scorecard.team2.players"
								:key="player.id || player.first_name"
								class="score-player"
							>
								<div class="score-player-name">
									<EntityImage :src="player.avatar_url || ''" :name="playerName(player)" kind="player" class="player-avatar border" />
									<strong>{{ player.first_name }} {{ player.last_name }}</strong>
								</div>
								<div class="score-metric">
									<span>Own coins pocketed</span>
									<el-input-number v-model="player.coins" size="small" :min="playerBounds(player).ownMin" :max="playerBounds(player).ownMax" :readonly="!live" />
									<small class="score-limit">{{ limitText(playerBounds(player).ownMin, playerBounds(player).ownMax) }}</small>
								</div>
								<div class="score-metric">
									<span>Opponent coins pocketed</span>
									<el-input-number v-model="player.opponent" size="small" :min="playerBounds(player).opponentMin" :max="playerBounds(player).opponentMax" :readonly="!live" />
									<small class="score-limit">{{ opponentLimitText(player) }}</small>
								</div>
								<div class="score-metric">
									<span>Single fines (1 coin)</span>
									<el-input-number v-model="player.single" size="small" :min="playerBounds(player).singleMin" :max="playerBounds(player).singleMax" :readonly="!live" />
									<small v-if="playerBounds(player).singleMin" class="score-limit">At least {{ playerBounds(player).singleMin }}</small>
								</div>
								<div class="score-metric">
									<span>Double fines (2 coins)</span>
									<el-input-number v-model="player.double" size="small" :min="playerBounds(player).doubleMin" :max="playerBounds(player).doubleMax" :readonly="!live" />
									<small v-if="playerBounds(player).doubleMin" class="score-limit">At least {{ playerBounds(player).doubleMin }}</small>
								</div>
								<div class="score-metric">
									<span>Strikers pocketed</span>
									<el-input-number v-model="player.strikers" size="small" :min="0" :readonly="!live" />
								</div>
							</article>
						</div>
						<div v-if="canSurrender()" class="team-surrender-action">
							<el-button
								type="danger"
								plain
								:aria-label="`Surrender ${teamLabel(match.team2) || 'team 2'}`"
								@click="surrenderTeam(match.team2)"
							>
								Surrender
							</el-button>
						</div>
					</div>
				</div>
			</div>
			<div
				v-else
				class="dialog-body match-info my-4"
				:class="{
					'golden-glow':
						match.category ===
						MatchCategory.find((mc) => mc.name === 'Final').id,
				}"
			>
				<div class="row d-flex match-info-grid">
					<div class="col-4 d-flex align-items-center flex-column info-team">
						<div class="mb-2">
							<EntityImage :src="getTeamLogo(match.team1)" :name="teamLabel(match.team1)" kind="team" class="team-logo" />
						</div>
						<div
							class="team-members d-flex flex-column gap-2 border p-3 rounded"
						>
							<div
								class="d-flex align-items-center"
								v-for="item in getTeamMembers(match.team1)"
								:key="item.player_id"
							>
								<div>
									<EntityImage :src="item.avatar_url || ''" :name="playerName(item)" kind="player" class="player-avatar border" />
								</div>
								<div>{{ item.first_name }} {{ item.last_name }}</div>
							</div>
						</div>
						<div v-if="canSurrender()" class="team-surrender-action">
							<el-button
								type="danger"
								plain
								:aria-label="`Surrender ${teamLabel(match.team1) || 'team 1'}`"
								@click="surrenderTeam(match.team1)"
							>
								Surrender
							</el-button>
						</div>
					</div>
					<div
						class="col-4 d-flex flex-column justify-content-center align-items-center text-center info-center"
					>
						<div>Head To Head Wins</div>
						<div class="mb-2">
							<b>{{ stats?.team1_wins || 0 }} - {{ stats?.team2_wins || 0 }}</b>
						</div>
						<div>Net Points Difference</div>
						<div class="mb-2">
							<b>{{ stats?.team1_net_points || 0 }} - {{ stats?.team2_net_points || 0 }}</b>
						</div>
						<div>Match {{ match.order }}</div>
						<div class="text-center mb-2">{{ getStatusText() }}</div>
						<div
							class="text-center"
							v-if="match.toss_outcome !== TossOutcome.NotDecided"
						>
							{{
								getTeam(
									match.toss_outcome === TossOutcome.Team1Won
										? match.team1
										: match.team2,
								).name
							}}
							won the toss
						</div>
					</div>
					<div class="col-4 d-flex align-items-center flex-column info-team">
						<div class="mb-2">
							<EntityImage :src="getTeamLogo(match.team2)" :name="teamLabel(match.team2)" kind="team" class="team-logo" />
						</div>
						<div
							class="team-members d-flex flex-column gap-2 border p-3 rounded"
						>
							<div
								class="d-flex align-items-center"
								v-for="item in getTeamMembers(match.team2)"
								:key="item.player_id"
							>
								<div>
									<EntityImage :src="item.avatar_url || ''" :name="playerName(item)" kind="player" class="player-avatar border" />
								</div>
								<div>{{ item.first_name }} {{ item.last_name }}</div>
							</div>
						</div>
						<div v-if="canSurrender()" class="team-surrender-action">
							<el-button
								type="danger"
								plain
								:aria-label="`Surrender ${teamLabel(match.team2) || 'team 2'}`"
								@click="surrenderTeam(match.team2)"
							>
								Surrender
							</el-button>
						</div>
					</div>
				</div>
			</div>
			<template #footer>
				<div
					v-if="showMatchManager"
					class="dialog-footer"
					:class="{ 'match-started': showMatchManager }"
				>
					<el-button v-if="!lock" @click="back()" size="large" type="primary"
						>Back</el-button
					>
					<el-button
						v-if="!lock && showResetTossBtn()"
						type="warning"
						plain
						size="large"
						@click="resetToss()"
						>Reset toss</el-button
					>
					<el-button
						v-if="!lock"
						@click="startMatch()"
						size="large"
						type="success"
						:disabled="!showResetTossBtn()"
						title="The toss has to be saved before the match can start"
						>Proceed</el-button
					>
					<template v-else>
						<el-button
							v-if="!editingResult"
							type="danger"
							plain
							size="large"
							@click="requestReset()"
							>Reset match</el-button
						>
						<el-button
							type="primary"
							size="large"
							@click="requestFinish()"
							:disabled="!canFinishMatch"
							>{{ editingResult ? "Save scores" : "Finish" }}</el-button
						>
					</template>
				</div>
				<div v-else class="dialog-footer">
					<span v-if="!authStore.isAuthenticated" class="match-access-note">
						Sign in as an admin to start and record this match.
					</span>
					<span v-else-if="!canRunMatch" class="match-access-note">
						Your account cannot run matches. Ask for the 'Edit and run matches' and 'Save scorecards' permissions.
					</span>
					<span v-else-if="showStartBtn() && blockMatchManagement()" class="match-access-note">
						This match can be started only on {{ scheduledDayText() }}.
					</span>
					<el-button @click="hideMatchManagementDialog()">Cancel</el-button>
					<el-button
						v-if="showResetTossBtn()"
						type="warning"
						plain
						@click="resetToss()"
					>
						Reset toss
					</el-button>
					<el-button
						v-if="showResetBtn()"
						type="danger"
						plain
						@click="requestReset()"
					>
						Reset match
					</el-button>
					<el-button
						v-if="showResumeBtn()"
						type="warning"
						@click="resumeLiveMatch"
					>
						Resume live match
					</el-button>
					<el-button
						v-if="showEditBtn()"
						type="primary"
						@click="editScores()"
					>
						Edit scores
					</el-button>
					<el-button
						v-if="showStartBtn()"
						type="primary"
						:disabled="blockMatchManagement()"
						@click="scaleDialog()"
					>
						Start
						<el-icon>
							<ArrowRight />
						</el-icon>
					</el-button>
				</div>
			</template>
		</el-dialog>
		<el-dialog
			v-model="showRegulationDecisionDialog"
			:close-on-click-modal="false"
			:close-on-press-escape="false"
			:show-close="false"
			align-center
			width="min(460px, 92vw)"
		>
			<template #header>
				<div class="ms-2">Regulation time is over</div>
			</template>
			<div class="ms-2">
				The scores are level. Go to {{ settingsStore.extra_minutes }} minutes of extra time? If you choose no, the match is recorded as a tie with no winner.
			</div>
			<template #footer>
				<el-button @click="handleRegulationDecision(false)">No, record a tie</el-button>
				<el-button type="warning" @click="handleRegulationDecision(true)">Go to extra time</el-button>
			</template>
		</el-dialog>
		<el-dialog
			v-model="showExtraDecisionDialog"
			:close-on-click-modal="false"
			:close-on-press-escape="false"
			:show-close="false"
			align-center
			width="min(460px, 92vw)"
		>
			<template #header>
				<div class="ms-2">Extra time is over</div>
			</template>
			<div class="ms-2">
				The scores are still level. Go to a Golden Strike? If you choose no, the match is recorded as a tie with no winner.
			</div>
			<template #footer>
				<el-button @click="handleExtraDecision(false)">No, record a tie</el-button>
				<el-button type="warning" @click="handleExtraDecision(true)">Go to Golden Strike</el-button>
			</template>
		</el-dialog>
		<el-dialog
			v-model="showRegulationCompleteDialog"
			:close-on-click-modal="false"
			:close-on-press-escape="false"
			:show-close="false"
			align-center
			width="min(460px, 92vw)"
		>
			<template #header>
				<div class="ms-2">{{ extraTimeStarted ? "Extra time is over" : "Regulation time is over" }}</div>
			</template>
			<div class="ms-2">
				Update the player scores, then finish the match. The winner is calculated from the scorecard.
			</div>
			<template #footer>
				<el-button type="primary" @click="acknowledgeRegulation()">Update scores</el-button>
			</template>
		</el-dialog>
		<el-dialog
			v-model="showFinishConfirm"
			:close-on-click-modal="false"
			:close-on-press-escape="false"
			align-center
			width="min(480px, 92vw)"
		>
			<template #header>
				<div class="ms-2">{{ editingResult ? "Recalculate this result?" : "Finish this match?" }}</div>
			</template>
			<div class="ms-2">{{ finishSummary }}</div>
			<template #footer>
				<el-button @click="showFinishConfirm = false">Back</el-button>
				<el-button type="primary" @click="confirmFinish()">Confirm</el-button>
			</template>
		</el-dialog>
		<MatchLineupDialog
			v-model="lineupDialogOpen"
			:choices="lineupChoicesState"
			:saving="lineupSaving"
			@confirm="onLineupConfirm"
			@cancel="onLineupCancel"
		/>
		<el-dialog
			v-model="showTossDialog"
			:close-on-click-modal="false"
			:close-on-press-escape="false"
			:show-close="false"
			align-center
			width="min(520px, 94vw)"
		>
			<template #header>
				<div class="ms-2">Toss</div>
			</template>
			<div class="toss-ceremony">
				<div class="toss-name" :class="{ 'is-winner': tossLanded && matchObject.toss_outcome === TossOutcome.Team1Won }">{{ tossTeamName(match.team1) }}</div>
				<div class="toss-stage">
					<div class="toss-shadow" :style="{ transform: `scale(${1 - coinLift / 80})` }"></div>
					<div
						class="toss-coin"
						:style="{ transform: `translateY(${-coinLift}px) rotateY(${coinAngle}deg)` }"
					>
						<div class="toss-face toss-face-a">{{ tossTeamName(match.team1) }}</div>
						<div class="toss-face toss-face-b">{{ tossTeamName(match.team2) }}</div>
					</div>
				</div>
				<div class="toss-name" :class="{ 'is-winner': tossLanded && matchObject.toss_outcome === TossOutcome.Team2Won }">{{ tossTeamName(match.team2) }}</div>
				<p class="toss-result">
					{{ tossSpinning ? "The coin is in the air." : tossLanded ? `${tossWinnerName()} won the toss.` : "Toss the coin. It decides the winner." }}
				</p>
			</div>
			<template #footer>
				<div class="toss-dialog-footer">
					<el-button type="primary" :disabled="tossSpinning || savingToss" @click="closeTossDialog()">Back</el-button>
					<el-button v-if="!tossLanded" type="success" :disabled="tossSpinning" @click="startToss()">
						{{ tossSpinning ? "Tossing" : "Toss" }}
					</el-button>
					<el-button v-else type="success" :loading="savingToss" class="me-2" @click="confirmToss()">
						Continue
					</el-button>
				</div>
			</template>
		</el-dialog>
		<el-dialog
			v-model="showGoldenStrikeDialog"
			:close-on-click-modal="false"
			:close-on-press-escape="false"
			:show-close="false"
			align-center
			width="min(420px, 92vw)"
		>
			<template #header>
				<div class="ms-2">Who won the Golden Strike?</div>
			</template>
			<div>
				<el-radio-group v-model="winnerTeamId">
					<div class="radio-column ms-2">
						<el-radio :value="match.team1">{{
							getTeam(match.team1).name
						}}</el-radio>
						<el-radio :value="match.team2">{{
							getTeam(match.team2).name
						}}</el-radio>
					</div>
				</el-radio-group>
			</div>
			<template #footer>
				<el-button
					type="success"
					@click="confirmGoldenStrikeWinner()"
					:disabled="winnerTeamId == null"
					class="me-2"
				>
					Proceed
				</el-button>
			</template>
		</el-dialog>
	</div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, onUpdated, ref, watch } from "vue";
import { useSeasonStore } from "@/store/seasonStore";
import { useTeamStore } from "@/store/teamStore";
import { useMatchStore } from "@/store/matchStore";
import { useStatsStore } from "../store/statsStore";
import { useRosterStore } from "../store/rosterStore";
import { useAuthStore } from "@/store/authStore";
import {
	MatchStatus,
	MatchOutcome,
	MatchCategory,
	TossOutcome,
	BackgroundMusic,
	Permission,
} from "../utils/constants";
import dayjs from "@/plugins/dayjs";
import { ArrowRight } from "@element-plus/icons-vue";
import {
	startLoader,
	pauseLoader,
	playBgm,
	pauseBgm,
	takeFullScreen,
	exitFullScreen,
} from "../utils/common";
import { ElMessageBox } from "element-plus";
import { notify } from "@/utils/notify";
import { resultLine } from "@/utils/widgetScore";
import { authService } from "@/services/authService";
import { matchService } from "@/services/matchService";
import { computeRestoredClock } from "@/utils/regulationTime";
import { startBlockedUntilScheduledDay } from "@/utils/scheduledStart";
import { useSettingsStore } from "@/store/settingsStore";
import { applyQueenCoin, countedQueenTeam, leagueQueenSentence, queenCoverRequired, queenInLeague } from "@/utils/queenRules";
import { playerName } from "@/utils/media";
import EntityImage from "@/components/EntityImage.vue";
import MatchLineupDialog from "@/components/MatchLineupDialog.vue";
import { lineupChoices, lineupPayload, needsLineupConfirmation, playingPlayers } from "@/utils/matchLineup";
import AddToCalendarMenu from "@/components/AddToCalendarMenu.vue";
import { COINS_PER_COLOR, bothTeamsReachedNine, coinBounds, colourOverflow, eitherTeamReachedNine, fineCoins as fineCoinCount, teamScore } from "@/utils/coinLimits";
import { matchQueue } from "@/utils/requestQueue";
import { tossFrameState, tossPlan } from "@/utils/tossSpin";

const props = defineProps({
	match: Object,
	// The admin Matches page shows only the dialogs; its table row stands in for the card.
	headless: { type: Boolean, default: false },
});
const emit = defineEmits(["closed"]);

const seasonStore = useSeasonStore();
const teamStore = useTeamStore();
const matchStore = useMatchStore();
const statsStore = useStatsStore();
const rosterStore = useRosterStore();
const authStore = useAuthStore();
const canRunMatch = computed(() => authStore.canAll([Permission.MATCHES_UPDATE, Permission.MATCHES_SCORECARD]));
const showMatchManagementDialog = ref(false);
const stats = ref({});
const teamDetails = ref([]);
const showMatchManager = ref(false);
const matchObject = ref({
	toss_outcome: null,
});
const lock = ref(false);
const matchStarted = ref(false);
const regulationTimer = ref(0);
const regulationTimeExhausted = ref(false);
const extraTimeExhausted = ref(false);
const live = ref(false);
const showTossDialog = ref(false);
const tossSpinning = ref(false);
const tossLanded = ref(false);
const savingToss = ref(false);
const coinAngle = ref(0);
const coinLift = ref(0);
let tossFrame = 0;
const showRegulationDecisionDialog = ref(false);
const showRegulationCompleteDialog = ref(false);
const showExtraDecisionDialog = ref(false);
const showFinishConfirm = ref(false);
const editingResult = ref(false);
const showGoldenStrikeDialog = ref(false);
const enableFinishBtn = ref(false);
const goldenStrikeTaken = ref(false);
// The scorer's answers when a knockout match is level. "No" records the match as a tie.
const extraTimeDeclined = ref(false);
const goldenStrikeDeclined = ref(false);
const askedFromFinish = ref(false);
const winnerTeamId = ref(null);
const timerFrozenAtZero = ref(false);
const extraTimeStarted = ref(false);
const timerPaused = ref(false);
const pausedTimerSeconds = ref(0);
const showSaveBtn = ref(false);
const startMatchTimeoutId = ref(null);
const hornStopTimeoutId = ref(null);
const settingsStore = useSettingsStore();
const regulationSeconds = () => settingsStore.regulation_minutes * 60;
const extraSeconds = () => settingsStore.extra_minutes * 60;

onMounted(() => {
	syncTeamDetails();
	if (!settingsStore.loaded) settingsStore.fetchSettings().catch(() => undefined);
	// A match alert opens /schedule#match-<id>; cards render after the schedule loads, so each card checks for itself.
	if (typeof window !== "undefined" && window.location.hash === `#match-${props.match.id}`) {
		nextTick(() => document.getElementById(`match-${props.match.id}`)?.scrollIntoView({ block: "center" }));
	}
});
const clockNow = ref(Date.now());
let clockTick = null;

const stopClockTick = () => {
	if (clockTick) clearInterval(clockTick);
	clockTick = null;
};

const blankMetricPlayer = (member, previous) => ({
	id: member?.player_id ?? previous?.id ?? null,
	first_name: member?.first_name || previous?.first_name || "Player",
	last_name: member?.last_name || previous?.last_name || "",
	avatar_url: member ? member.avatar_url || "" : previous?.avatar_url || "",
	coins: previous?.coins || 0,
	opponent: previous?.opponent || 0,
	single: previous?.single || 0,
	double: previous?.double || 0,
	strikers: previous?.strikers || 0,
	shots: previous?.shots || 0,
});

const createInitialScorecard = () => ({
	team1: { netCoins: 0, players: [] },
	team2: { netCoins: 0, players: [] },
});

const scorecard = ref(createInitialScorecard());

const savedLineup = ref(null);
const lineupDialogOpen = ref(false);
const lineupChoicesState = ref([]);
const lineupSaving = ref(false);
let lineupResolver = null;

const fetchLineup = async () => {
	if (!props.match?.id) return null;
	try {
		const response = await matchService.getLineup(props.match.id);
		savedLineup.value = response.data || null;
	} catch (error) {
		// A match played before lineups existed simply has none.
		savedLineup.value = null;
	}
	return savedLineup.value;
};

const lineupTeams = () =>
	[props.match.team1, props.match.team2]
		.filter(Boolean)
		.map((teamId) => {
			const details = teamDetails.value?.find((td) => td.team_id === teamId);
			return {
				team_id: teamId,
				team_name: teamLabel(teamId),
				players: details?.players || [],
			};
		});

// Before a match starts, a team carrying more than two players must confirm
// which two play. Resolves true when the start may continue.
const ensureLineupConfirmed = async () => {
	// A Golden Strike match is decided by picking a winner, with no scorecard
	// players, so there is no playing two to confirm.
	if (isGoldenStrikeCategory(props.match.category)) return true;
	syncTeamDetails();
	if (teamDetails.value.length < 2 && props.match?.season_id) {
		try {
			await rosterStore.fetchTeamDetails(props.match.season_id);
			syncTeamDetails();
		} catch {
			// Fall back to whatever team details are already loaded.
		}
	}
	await fetchLineup();
	const choices = lineupChoices(lineupTeams(), savedLineup.value);
	if (!needsLineupConfirmation(choices)) return true;
	lineupChoicesState.value = choices;
	lineupDialogOpen.value = true;
	return new Promise((resolve) => {
		lineupResolver = resolve;
	});
};

const settleLineupDialog = (proceed) => {
	const resolve = lineupResolver;
	lineupResolver = null;
	resolve?.(proceed);
};

const onLineupConfirm = async (choices) => {
	lineupSaving.value = true;
	try {
		const response = await matchService.saveLineup(props.match.id, lineupPayload(choices));
		savedLineup.value = response.data || null;
		lineupDialogOpen.value = false;
		settleLineupDialog(true);
	} catch (error) {
		console.error("Failed to confirm the playing players", error);
		notify.error(apiMessage(error, "The playing players could not be confirmed."));
	} finally {
		lineupSaving.value = false;
	}
};

const onLineupCancel = () => {
	lineupDialogOpen.value = false;
	settleLineupDialog(false);
};

const LIVE_SESSION_KEEPALIVE_MS = 2 * 60 * 1000;
let sessionKeepAlive = null;
const stopSessionKeepAlive = () => {
	if (sessionKeepAlive) {
		clearInterval(sessionKeepAlive);
		sessionKeepAlive = null;
	}
};

watch(showMatchManager, (open) => {
	document.querySelector("span.el-dialog__title")?.classList.toggle("ms-4");
	stopClockTick();
	if (!open) return;
	clockNow.value = Date.now();
	clockTick = setInterval(() => {
		clockNow.value = Date.now();
	}, 250);
});

// Keep the 5-minute idle session alive while a scorer actively has a live match open,
// even during long quiet stretches with no score changes.
watch(
	() => Boolean(showMatchManager.value && live.value && matchStarted.value && !editingResult.value && authStore.token),
	(active) => {
		stopSessionKeepAlive();
		if (!active) return;
		sessionKeepAlive = setInterval(() => {
			authService.me().catch(() => undefined);
		}, LIVE_SESSION_KEEPALIVE_MS);
	},
	{ immediate: true },
);

const clearMatchTimeouts = () => {
	if (startMatchTimeoutId.value) {
		clearTimeout(startMatchTimeoutId.value);
		startMatchTimeoutId.value = null;
	}
	if (hornStopTimeoutId.value) {
		clearTimeout(hornStopTimeoutId.value);
		hornStopTimeoutId.value = null;
	}
};

const resetMatchModalState = () => {
	clearMatchTimeouts();
	if (lineupDialogOpen.value) settleLineupDialog(false);
	lineupDialogOpen.value = false;
	savedLineup.value = null;
	showMatchManager.value = false;
	showTossDialog.value = false;
	showRegulationDecisionDialog.value = false;
	showRegulationCompleteDialog.value = false;
	showExtraDecisionDialog.value = false;
	showFinishConfirm.value = false;
	editingResult.value = false;
	showGoldenStrikeDialog.value = false;
	matchObject.value = {
		toss_outcome: null,
	};
	lock.value = false;
	matchStarted.value = false;
	regulationTimer.value = 0;
	timerFrozenAtZero.value = false;
	timerPaused.value = false;
	pausedTimerSeconds.value = 0;
	showSaveBtn.value = false;
	regulationTimeExhausted.value = false;
	extraTimeExhausted.value = false;
	extraTimeStarted.value = false;
	live.value = false;
	enableFinishBtn.value = false;
	goldenStrikeTaken.value = false;
	extraTimeDeclined.value = false;
	goldenStrikeDeclined.value = false;
	askedFromFinish.value = false;
	winnerTeamId.value = null;
	scorecard.value = createInitialScorecard();
	exitFullScreen();
};

watch(showMatchManagementDialog, async (open) => {
	if (open) {
		return;
	}
	resetMatchModalState();
	await Promise.all([
		pauseBgm(BackgroundMusic.Match, 300),
		pauseBgm(BackgroundMusic.Horn, 300),
	]);
	emit("closed");
});

const categoryId = (name) => MatchCategory.find((category) => category.name === name)?.id;

const isLeagueCategory = (category) => category === categoryId("League");

const isKnockoutCategory = (category) =>
	[
		categoryId("Eliminator"),
		categoryId("Qualifier 1"),
		categoryId("Qualifier 2"),
		categoryId("Final"),
	].includes(category);

const isGoldenStrikeCategory = (category) => category === categoryId("Golden Strike");

const leagueQueenNote = computed(() =>
	isLeagueCategory(props.match.category) && queenInLeague(settingsStore) ? leagueQueenSentence(settingsStore) : "",
);

const queenTeamId = ref(0);
const queenCovered = ref(false);
const showQueenScore = computed(() => isLeagueCategory(props.match.category) && queenInLeague(settingsStore));
const queenNeedsCover = computed(() => queenCoverRequired(settingsStore));
const queenStorageKey = (matchId) => `cpl_match_queen_${matchId}`;

const readStoredQueen = (matchId) => {
	if (!matchId) return { teamId: 0, covered: false };
	try {
		const parsed = JSON.parse(sessionStorage.getItem(queenStorageKey(matchId)) || "null");
		const teamId = Number(parsed?.teamId);
		const known = teamId === props.match.team1 || teamId === props.match.team2;
		return { teamId: known ? teamId : 0, covered: Boolean(parsed?.covered) && known };
	} catch {
		return { teamId: 0, covered: false };
	}
};

const writeStoredQueen = () => {
	if (!props.match?.id || !showQueenScore.value) return;
	try {
		sessionStorage.setItem(
			queenStorageKey(props.match.id),
			JSON.stringify({ teamId: queenTeamId.value || 0, covered: Boolean(queenCovered.value) }),
		);
	} catch {
		// Private browsing can refuse sessionStorage. The choice still applies until the page reloads.
	}
};

watch(
	() => [props.match?.id, props.match?.team1, props.match?.team2, showQueenScore.value],
	() => {
		const stored = readStoredQueen(props.match?.id);
		queenTeamId.value = stored.teamId;
		queenCovered.value = stored.covered;
	},
	{ immediate: true },
);

watch([queenTeamId, queenCovered], () => {
	if (!queenTeamId.value && queenCovered.value) {
		queenCovered.value = false;
		return;
	}
	writeStoredQueen();
});

const getCategoryLabel = () =>
	MatchCategory.find((category) => category.id === props.match.category)?.name || "Match";

const getTeam = (teamId) => {
	return teamStore.teams.find((team) => team.id === teamId);
};

const getTeamLogo = (teamId) => (teamId ? getTeam(teamId)?.logo_url || "" : "");

const teamLabel = (teamId) => (teamId ? getTeam(teamId)?.name || "" : "TBD");

const blockMatchManagement = () =>
	startBlockedUntilScheduledDay({
		enabled: settingsStore.start_on_scheduled_day,
		scheduledDate: props.match.scheduled_date,
		today: dayjs.tz().format("YYYY-MM-DD"),
	});

const scheduledDayText = () => {
	const scheduled = String(props.match.scheduled_date || "").slice(0, 10);
	return scheduled ? dayjs.tz(scheduled, "Asia/Kolkata").format("D MMM YYYY") : "its scheduled date";
};

const toLimitRow = (player, teamId) => ({
	id: player.id,
	teamId,
	own: player.coins,
	opponent: player.opponent,
	single: player.single,
	double: player.double,
});

const limitRows = () => [
	...scorecard.value.team1.players.map((player) => toLimitRow(player, props.match.team1)),
	...scorecard.value.team2.players.map((player) => toLimitRow(player, props.match.team2)),
];

const playerTeamId = (player) =>
	scorecard.value.team1.players.includes(player) ? props.match.team1 : props.match.team2;

const playerBounds = (player) =>
	coinBounds(limitRows(), toLimitRow(player, playerTeamId(player)), {
		knockout: isKnockoutCategory(props.match.category),
	});

const limitText = (min, max) => (min > 0 ? `${min} to ${max}` : `Up to ${max}`);

const opponentLimitText = (player) => `Up to ${playerBounds(player).opponentCap}`;

const fineCoins = (player) => fineCoinCount(player.single, player.double);

const getInvalidCoinCount = () => {
	const rows = limitRows();
	for (const teamId of [props.match.team1, props.match.team2]) {
		const overflow = colourOverflow(rows, teamId);
		if (overflow) {
			return { teamName: getTeam(teamId)?.name || "A team", coins: COINS_PER_COLOR + overflow };
		}
	}
	return null;
};

const colourNetPoints = () => {
	const rows = limitRows();
	return {
		team1NetPoints: teamScore(rows, props.match.team1),
		team2NetPoints: teamScore(rows, props.match.team2),
	};
};

const activeQueenTeam = () =>
	countedQueenTeam(settingsStore, props.match.category, queenTeamId.value, queenCovered.value);

const getTeamNetPoints = () => {
	const colours = colourNetPoints();
	const scored = applyQueenCoin(
		colours.team1NetPoints,
		colours.team2NetPoints,
		props.match.team1,
		props.match.team2,
		activeQueenTeam(),
	);
	return {
		team1NetPoints: scored.team1,
		team2NetPoints: scored.team2,
	};
};

// The clock still enables Finish when time expires. Reaching 9 coins enables it during the match.
const canFinishMatch = computed(() => {
	if (enableFinishBtn.value) return true;
	if (!lock.value) return false;
	return eitherTeamReachedNine(limitRows(), [props.match.team1, props.match.team2]);
});

const getInvalidTeamNetPoints = () => {
	const { team1NetPoints, team2NetPoints } = colourNetPoints();
	if (team1NetPoints > COINS_PER_COLOR) {
		return {
			teamName: getTeam(props.match.team1)?.name || "Team 1",
			netPoints: team1NetPoints,
		};
	}
	if (team2NetPoints > COINS_PER_COLOR) {
		return {
			teamName: getTeam(props.match.team2)?.name || "Team 2",
			netPoints: team2NetPoints,
		};
	}
	return null;
};

// Both colours cannot be cleared together in a knockout match: the first one to clear ends it.
const getBothColoursCleared = () =>
	isKnockoutCategory(props.match.category) &&
	bothTeamsReachedNine(limitRows(), [props.match.team1, props.match.team2]);

const BOTH_NINE_MESSAGE =
	"Both teams cannot be on 9 at the same time in a knockout match. The first colour to clear ends the match.";

const isScoreLevel = () => {
	const { team1NetPoints, team2NetPoints } = getTeamNetPoints();
	return team1NetPoints === team2NetPoints;
};

const getInvalidGoldenStrikeState = () => {
	const { team1NetPoints, team2NetPoints } = getTeamNetPoints();
	const isTie = team1NetPoints === team2NetPoints;

	if (isGoldenStrikeCategory(props.match.category)) {
		return null;
	}

	if (goldenStrikeTaken.value && !isTie) {
		return "For Golden Strike, both teams must have equal net points.";
	}

	return null;
};

const getFinishedMatchMetadata = () => {
	const { team1NetPoints, team2NetPoints } = getTeamNetPoints();
	const isTie = team1NetPoints === team2NetPoints;

	if (isGoldenStrikeCategory(props.match.category)) {
		if (winnerTeamId.value == null) {
			return null;
		}
		return {
			winnerTeamId: winnerTeamId.value,
			outcome:
				winnerTeamId.value === props.match.team1
					? MatchOutcome.Team1Won
					: MatchOutcome.Team2Won,
			netPoints: 0,
			goldenStrike: true,
		};
	}

	// A knockout match that is still level after extra time can go to a Golden Strike, which gives it a winner.
	if (isTie && goldenStrikeTaken.value && winnerTeamId.value != null) {
		return {
			winnerTeamId: winnerTeamId.value,
			outcome:
				winnerTeamId.value === props.match.team1
					? MatchOutcome.Team1Won
					: MatchOutcome.Team2Won,
			netPoints: 0,
			goldenStrike: true,
		};
	}

	if (!isTie) {
		const resolvedWinnerTeamId =
			team1NetPoints > team2NetPoints ? props.match.team1 : props.match.team2;
		return {
			winnerTeamId: resolvedWinnerTeamId,
			outcome:
				resolvedWinnerTeamId === props.match.team1
					? MatchOutcome.Team1Won
					: MatchOutcome.Team2Won,
			netPoints: Math.abs(team1NetPoints - team2NetPoints),
			goldenStrike: false,
		};
	}

	return {
		winnerTeamId: null,
		outcome: MatchOutcome.NotDecided,
		netPoints: 0,
		goldenStrike: false,
		draw: true,
	};
};

const finishSummary = computed(() => {
	const result = getFinishedMatchMetadata();
	if (!result) return "Choose the Golden Strike winner before finishing.";
	if (result.goldenStrike) {
		return `${getTeam(result.winnerTeamId)?.name || "The selected team"} won on the Golden Strike. Saving will record that winner.`;
	}
	if (result.draw) {
		if (showQueenScore.value && queenTeamId.value && !activeQueenTeam()) {
			return "The coins are level. The Queen is not covered, so it does not count, and this match will be recorded as a tie.";
		}
		return isKnockoutCategory(props.match.category)
			? "The scorecard is level, so this match will be recorded as a tie with no winner. The bracket will not move on from it."
			: "The scorecard is level, so this match will be recorded as a tie.";
	}
	const queen = activeQueenTeam() ? " The Queen is included in that margin." : "";
	return `${getTeam(result.winnerTeamId)?.name || "The leading team"} won by ${result.netPoints}.${queen} Saving calculates and records this winner.`;
});

const getMatchStatsPayload = () => {
	const allPlayers = [
		...scorecard.value.team1.players,
		...scorecard.value.team2.players,
	];

	return allPlayers
		.filter((player) => player.id != null)
		.map((player) => ({
			player_id: player.id,
			coins_pocketed: player.coins || 0,
			opponent_coins_pocketed: player.opponent || 0,
			single_fines: player.single || 0,
			double_fines: player.double || 0,
			strikers_pocketed: player.strikers || 0,
			coins_fined: fineCoins(player),
			shots_taken: player.shots || 0,
		}));
};

const syncMatchCardFromApi = (updatedMatch) => {
	if (!updatedMatch) {
		return;
	}

	props.match.status = updatedMatch.status;
	props.match.outcome = updatedMatch.outcome;
	props.match.net_points = updatedMatch.net_points;
	props.match.golden_strike = updatedMatch.golden_strike;
	props.match.toss_outcome = updatedMatch.toss_outcome;
	props.match.duration = updatedMatch.duration;
	props.match.extra = updatedMatch.extra;
	props.match.started_at = updatedMatch.started_at;
	props.match.extra_started_at = updatedMatch.extra_started_at;
	props.match.ready_at = updatedMatch.ready_at;
	props.match.completed_at = updatedMatch.completed_at;
	if ("surrendered_by" in updatedMatch) props.match.surrendered_by = updatedMatch.surrendered_by;
};

const apiMessage = (error, fallback) => error?.message || error?.detail || fallback;

// Every write for this match goes through one queue, so the server sees changes in the order they were made.
const persistMatch = (payload, what) =>
	matchQueue(props.match.id).enqueue(async () => {
		try {
			const updatedMatch = await matchStore.updateMatch(props.match.id, payload);
			syncMatchCardFromApi(updatedMatch);
			return updatedMatch;
		} catch (error) {
			notify.error(apiMessage(error, `The ${what} could not be saved.`));
			throw error;
		}
	});

const persistStats = () =>
	matchQueue(props.match.id).enqueue(async () => {
		const payload = getMatchStatsPayload();
		if (!payload.length) return null;
		try {
			return await matchStore.updateMatchStats(props.match.id, payload);
		} catch (error) {
			notify.error(apiMessage(error, "The scorecard could not be saved."));
			throw error;
		}
	}, "stats");

const scorecardLoading = ref(false);

watch(
	() => JSON.stringify(getMatchStatsPayload()),
	(next, previous) => {
		if (next === previous || !live.value || !matchStarted.value || editingResult.value || scorecardLoading.value) return;
		persistStats().catch(() => undefined);
	},
);

const playHorn = async () => {
	await playBgm(BackgroundMusic.Horn);
	if (hornStopTimeoutId.value) {
		clearTimeout(hornStopTimeoutId.value);
	}
	hornStopTimeoutId.value = setTimeout(async () => {
		hornStopTimeoutId.value = null;
		await pauseBgm(BackgroundMusic.Horn);
	}, 4000);
};

const playHornSafely = async () => {
	try {
		await playHorn();
	} catch (error) {
		console.warn("The horn could not play", error);
	}
};

const formatDurationFromSeconds = (seconds) => {
	const safeSeconds = Math.max(0, Number(seconds || 0));
	const minutes = Math.floor(safeSeconds / 60)
		.toString()
		.padStart(2, "0");
	const secs = Math.floor(safeSeconds % 60)
		.toString()
		.padStart(2, "0");
	return `${minutes}:${secs}`;
};

const getRemainingSeconds = (targetTime) => {
	if (!targetTime) {
		return 0;
	}
	const diffMs = targetTime - clockNow.value;
	return Math.max(0, Math.ceil(diffMs / 1000));
};

const activePeriodSeconds = () =>
	extraTimeStarted.value ? extraSeconds() : regulationSeconds();

const forwardClock = computed(() => {
	if (isGoldenStrikeCategory(props.match.category)) return "";
	if (editingResult.value) {
		const extraPlayed = Number(props.match.extra || 0);
		if (extraPlayed > 0) return `${formatDurationFromSeconds(extraPlayed)} extra`;
		return formatDurationFromSeconds(props.match.duration ?? regulationSeconds());
	}
	if (timerFrozenAtZero.value) return formatDurationFromSeconds(activePeriodSeconds());
	const remaining = timerPaused.value
		? Math.max(0, Number(pausedTimerSeconds.value || 0))
		: getRemainingSeconds(regulationTimer.value);
	return formatDurationFromSeconds(Math.max(0, activePeriodSeconds() - remaining));
});

const getElapsedMatchTime = () => {
	if (!regulationTimeExhausted.value && !extraTimeStarted.value) {
		const remainingRegulationSeconds = timerFrozenAtZero.value
			? 0
			: timerPaused.value
				? pausedTimerSeconds.value
				: getRemainingSeconds(regulationTimer.value);
		return {
			duration: Math.max(
				0,
				Math.min(
					regulationSeconds(),
					regulationSeconds() - remainingRegulationSeconds,
				),
			),
			extra: null,
		};
	}

	const duration = regulationSeconds();
	if (!extraTimeStarted.value) {
		return {
			duration,
			extra: null,
		};
	}

	if (extraTimeExhausted.value) {
		return {
			duration,
			extra: extraSeconds(),
		};
	}

	const remainingExtraSeconds = timerFrozenAtZero.value
		? 0
		: timerPaused.value
			? pausedTimerSeconds.value
			: getRemainingSeconds(regulationTimer.value);
	return {
		duration,
		extra: Math.max(
			0,
			Math.min(extraSeconds(), extraSeconds() - remainingExtraSeconds),
		),
	};
};

const startExtraTime = async () => {
	showRegulationDecisionDialog.value = false;
	try {
		// The server judges this too: extra time starts only while the scorecard is level.
		const updatedMatch = await persistMatch({ extra: 0 }, "extra time start");
		extraTimeStarted.value = true;
		extraTimeDeclined.value = false;
		enableFinishBtn.value = false;
		timerFrozenAtZero.value = false;
		timerPaused.value = false;
		pausedTimerSeconds.value = 0;
		showSaveBtn.value = false;
		goldenStrikeTaken.value = false;
		regulationTimer.value = updatedMatch?.extra_started_at
			? dayjs(updatedMatch.extra_started_at).valueOf() + extraSeconds() * 1000
			: dayjs().add(extraSeconds(), "second").valueOf();
	} catch (error) {
		console.error("Failed to start extra time", error);
		showRegulationDecisionDialog.value = true;
	}
};

const acknowledgeRegulation = () => {
	showRegulationCompleteDialog.value = false;
	enableFinishBtn.value = true;
};

// Finish was pressed on a level knockout scorecard that has not been decided yet, so the question comes first.
const continueFinishAfterDecision = () => {
	if (!askedFromFinish.value) return;
	askedFromFinish.value = false;
	requestFinish();
};

const handleRegulationDecision = async (goToExtraTime) => {
	showRegulationDecisionDialog.value = false;
	if (goToExtraTime) {
		askedFromFinish.value = false;
		await startExtraTime();
		return;
	}
	extraTimeDeclined.value = true;
	enableFinishBtn.value = true;
	continueFinishAfterDecision();
};

const handleExtraDecision = async (goToGoldenStrike) => {
	showExtraDecisionDialog.value = false;
	if (goToGoldenStrike) {
		askedFromFinish.value = false;
		try {
			// Saved now so the live widget shows the Golden Strike; the server checks extra time was played and the scorecard is level.
			await persistMatch({ golden_strike: true }, "Golden Strike choice");
		} catch (error) {
			console.error("Failed to start the Golden Strike", error);
			showExtraDecisionDialog.value = true;
			return;
		}
		openGoldenStrikeDialog();
		return;
	}
	goldenStrikeTaken.value = false;
	goldenStrikeDeclined.value = true;
	winnerTeamId.value = null;
	enableFinishBtn.value = true;
	continueFinishAfterDecision();
};

// What the scorer can still decide on a knockout match once a period has run out. These controls stay on the card
// (the dialogs are only a prompt), so a dismissed dialog or a score fixed after time-up never leaves the scorer stuck.
const timeUpDecision = computed(() => {
	if (!live.value || editingResult.value || !isKnockoutCategory(props.match.category)) return null;
	if (goldenStrikeTaken.value) return "golden_strike_winner";
	if (!isScoreLevel()) return null;
	if (extraTimeStarted.value) {
		if (!extraTimeExhausted.value) return null;
		return goldenStrikeDeclined.value ? "golden_strike_declined" : "golden_strike";
	}
	if (!regulationTimeExhausted.value) return null;
	return extraTimeDeclined.value ? "extra_time_declined" : "extra_time";
});

// When time runs out, a level knockout match asks what happens next. Any other match only asks for the final scores.
const promptTimeUp = () => {
	if (editingResult.value) return;
	const knockout = isKnockoutCategory(props.match.category);
	if (knockout && props.match.golden_strike) {
		enableFinishBtn.value = true;
		openGoldenStrikeDialog();
		return;
	}
	if (extraTimeStarted.value) {
		if (!extraTimeExhausted.value) return;
		if (knockout && isScoreLevel() && !goldenStrikeDeclined.value) {
			showExtraDecisionDialog.value = true;
		} else {
			showRegulationCompleteDialog.value = true;
		}
		return;
	}
	if (!regulationTimeExhausted.value) return;
	if (knockout && isScoreLevel() && !extraTimeDeclined.value) {
		showRegulationDecisionDialog.value = true;
	} else {
		showRegulationCompleteDialog.value = true;
	}
};

// Finish on a level knockout scorecard asks the open question first. Returns true when it asked.
const askAboutLevelScore = () => {
	if (editingResult.value || !isKnockoutCategory(props.match.category) || !isScoreLevel()) return false;
	if (goldenStrikeTaken.value) return false;
	if (!extraTimeStarted.value && !extraTimeDeclined.value) {
		askedFromFinish.value = true;
		showRegulationDecisionDialog.value = true;
		return true;
	}
	if (extraTimeStarted.value && !goldenStrikeDeclined.value) {
		askedFromFinish.value = true;
		showExtraDecisionDialog.value = true;
		return true;
	}
	return false;
};

watch(clockNow, () => {
	if (!live.value || editingResult.value || timerFrozenAtZero.value || timerPaused.value) return;
	if (!regulationTimer.value || getRemainingSeconds(regulationTimer.value) > 0) return;
	onEndingCountdown();
});

const onEndingCountdown = async () => {
	if (!regulationTimeExhausted.value) {
		regulationTimeExhausted.value = true;
		timerFrozenAtZero.value = true;
		timerPaused.value = false;
		pausedTimerSeconds.value = 0;
		showSaveBtn.value = false;
		regulationTimer.value = dayjs().valueOf();
		enableFinishBtn.value = false;
		// The question comes first; a horn that cannot play (the browser blocks sound) must not hold it back.
		promptTimeUp();
		await playHornSafely();
		return;
	}

	extraTimeExhausted.value = true;
	timerFrozenAtZero.value = true;
	timerPaused.value = false;
	pausedTimerSeconds.value = 0;
	showSaveBtn.value = false;
	regulationTimer.value = dayjs().valueOf();
	enableFinishBtn.value = false;
	promptTimeUp();
	await playHornSafely();
};

const getTossText = () => {
	return matchObject.value.toss_outcome === TossOutcome.Team1Won
		? `${getTeam(props.match.team1).name} won the Toss`
		: `${getTeam(props.match.team2).name} won the Toss`;
};

const getStatusText = () => {
	const status = MatchStatus.find((status) => status.id === props.match.status);
	if (!status) {
		return "Status unavailable";
	}
	switch (status.id) {
		case 1:
			return `${dayjs(props.match.scheduled_date).format("ddd MMM DD YYYY")}`;
		case 2:
			return `Ongoing`;
		case 3: {
			const line = resultLine(resultMatch());
			return line || "Result pending";
		}
		default:
			return "Status unavailable";
	}
};

const tossDecided = (value) => value != null && value !== TossOutcome.NotDecided;

const tossTeamName = (teamId) => getTeam(teamId)?.name || "Team";

const tossWinnerName = () =>
	matchObject.value.toss_outcome === TossOutcome.Team1Won
		? tossTeamName(props.match.team1)
		: tossTeamName(props.match.team2);

const stopTossSpin = () => {
	cancelAnimationFrame(tossFrame);
	tossFrame = 0;
	tossSpinning.value = false;
};

const resetTossStage = () => {
	stopTossSpin();
	tossLanded.value = false;
	coinAngle.value = 0;
	coinLift.value = 0;
	matchObject.value.toss_outcome = null;
};

const startToss = () => {
	if (tossSpinning.value || tossLanded.value) return;
	const plan = tossPlan();
	tossSpinning.value = true;
	const started = performance.now();
	const frame = (now) => {
		const state = tossFrameState(plan, now - started);
		coinAngle.value = state.angle;
		coinLift.value = state.lift;
		if (!state.done) {
			tossFrame = requestAnimationFrame(frame);
			return;
		}
		tossSpinning.value = false;
		tossLanded.value = true;
		const nextToss = plan.winner === 1 ? TossOutcome.Team1Won : TossOutcome.Team2Won;
		matchObject.value.toss_outcome = nextToss;
		if (props.match.status === scheduledStatus()) {
			savingToss.value = true;
			persistMatch({ toss_outcome: nextToss }, "toss result")
				.catch(() => undefined)
				.finally(() => {
					savingToss.value = false;
				});
		}
	};
	tossFrame = requestAnimationFrame(frame);
};

watch(showTossDialog, (open) => {
	if (open) resetTossStage();
});

const scaleDialog = async () => {
	if (blockMatchManagement()) return;
	if (!(await ensureLineupConfirmed())) return;
	if (matchObject.value.toss_outcome == null && tossDecided(props.match.toss_outcome)) {
		matchObject.value.toss_outcome = props.match.toss_outcome;
	}
	if (!tossDecided(matchObject.value.toss_outcome)) {
		showTossDialog.value = true;
		return;
	}
	if (matchObject.value.toss_outcome !== props.match.toss_outcome) {
		await persistMatch({ toss_outcome: matchObject.value.toss_outcome }, "toss result");
	}
	showTossDialog.value = false;
	showMatchManager.value = true;
	takeFullScreen();
	setScorecardPlayerIds();
};

const confirmToss = async () => {
	if (!tossLanded.value || savingToss.value) return;
	savingToss.value = true;
	try {
		await scaleDialog();
	} finally {
		savingToss.value = false;
	}
};

const emptyHeadToHead = () => ({
	team1_wins: 0,
	team2_wins: 0,
	team1_net_points: 0,
	team2_net_points: 0,
});

const openMatchManagementDialog = async (options = {}) => {
	matchObject.value.toss_outcome = tossDecided(props.match.toss_outcome) ? props.match.toss_outcome : null;
	syncTeamDetails();
	startLoader();
	try {
		await Promise.all([
			statsStore.fetchHeadToHead(props.match.team1, props.match.team2),
			fetchLineup(),
			teamDetails.value.length < 2 && props.match?.season_id
				? rosterStore.fetchTeamDetails(props.match.season_id)
				: null,
		]);
		syncTeamDetails();
		const key =
			props.match.team1 < props.match.team2
				? `${props.match.team1}-${props.match.team2}`
				: `${props.match.team2}-${props.match.team1}`;
		stats.value = statsStore.stats.get(key) || emptyHeadToHead();
	} catch (error) {
		console.error("Failed to load head-to-head", error);
		stats.value = emptyHeadToHead();
	} finally {
		showMatchManagementDialog.value = true;
		pauseLoader();
	}
	await playBgm(BackgroundMusic.Match, 8000);
	if (options?.directStage) {
		if (showResumeBtn()) {
			await resumeLiveMatch();
		} else if (showStartBtn() && !blockMatchManagement()) {
			await scaleDialog();
		}
	}
};

const hideMatchManagementDialog = () => {
	showMatchManagementDialog.value = false;
};

const back = () => {
	showMatchManager.value = false;
	exitFullScreen();
};

const closeTossDialog = () => {
	stopTossSpin();
	showTossDialog.value = false;
	matchObject.value.toss_outcome = null;
	tossLanded.value = false;
};

const confirmGoldenStrikeWinner = async () => {
	if (winnerTeamId.value == null) {
		return;
	}
	showGoldenStrikeDialog.value = false;
	timerPaused.value = false;
	pausedTimerSeconds.value = 0;
	showSaveBtn.value = false;
	enableFinishBtn.value = true;
};

const openGoldenStrikeDialog = () => {
	goldenStrikeTaken.value = true;
	winnerTeamId.value = null;
	showGoldenStrikeDialog.value = true;
};

const statusId = (name) => MatchStatus.find((status) => status.name === name)?.id;
const scheduledStatus = () => statusId("Scheduled");

const startMatch = async () => {
	if (!showResetTossBtn() || blockMatchManagement()) return;
	pauseBgm();
	clearMatchTimeouts();
	lock.value = true;
	matchStarted.value = true;
	live.value = true;
	enableFinishBtn.value = false;
	goldenStrikeTaken.value = false;
	extraTimeDeclined.value = false;
	goldenStrikeDeclined.value = false;
	askedFromFinish.value = false;
	timerFrozenAtZero.value = false;
	timerPaused.value = false;
	pausedTimerSeconds.value = 0;
	showSaveBtn.value = false;
	extraTimeStarted.value = false;
	regulationTimeExhausted.value = false;
	extraTimeExhausted.value = false;
	const goldenStrike = isGoldenStrikeCategory(props.match.category);
	if (goldenStrike) {
		live.value = false;
		timerFrozenAtZero.value = true;
		enableFinishBtn.value = true;
		openGoldenStrikeDialog();
	} else {
		regulationTimer.value = dayjs().add(regulationSeconds(), "second").valueOf();
	}
	playHorn();
	try {
		const updatedMatch = await persistMatch(
			{
				status: statusId("In Progress"),
				toss_outcome: matchObject.value.toss_outcome ?? props.match.toss_outcome,
			},
			"match start",
		);
		if (!goldenStrike && updatedMatch?.started_at) {
			regulationTimer.value = dayjs(updatedMatch.started_at).valueOf() + regulationSeconds() * 1000;
		}
	} catch (error) {
		console.error("Failed to mark the match live", error);
		lock.value = false;
		matchStarted.value = false;
		live.value = false;
		showGoldenStrikeDialog.value = false;
		regulationTimer.value = 0;
	}
};

const showEditBtn = () =>
	canRunMatch.value &&
	props.match.status === MatchStatus.find((status) => status.name === "Played")?.id;

const showStartBtn = () => {
	let isScheduled =
		props.match.status ===
		MatchStatus.find((status) => status.name === "Scheduled").id;
	return isScheduled && canRunMatch.value;
};

const getTeamMembers = (teamId) => {
	const details = teamDetails.value?.find((td) => td.team_id === teamId);
	if (!details) return [];
	return playingPlayers(details, savedLineup.value);
};

const syncScorecardSide = (side, teamId) => {
	const previous = new Map(scorecard.value[side].players.filter((player) => player.id).map((player) => [player.id, player]));
	const members = getTeamMembers(teamId);
	if (!members.length) {
		if (scorecard.value[side].players.length) scorecard.value[side].players = [];
		return;
	}
	const nextIds = members.map((member) => member.player_id).join(",");
	const currentIds = scorecard.value[side].players.map((player) => player.id).join(",");
	if (members.length && nextIds === currentIds) {
		members.forEach((member) => {
			const player = previous.get(member.player_id);
			if (!player) return;
			player.first_name = member.first_name;
			player.last_name = member.last_name;
			player.avatar_url = member.avatar_url || "";
		});
		return;
	}
	scorecard.value[side].players = members.map((member) => blankMetricPlayer(member, previous.get(member.player_id)));
};

const setScorecardPlayerIds = () => {
	syncScorecardSide("team1", props.match.team1);
	syncScorecardSide("team2", props.match.team2);
};

const resumeMatch = () => {
	if (!timerPaused.value || timerFrozenAtZero.value) {
		return;
	}

	const remainingSeconds = Math.max(0, Number(pausedTimerSeconds.value || 0));
	if (remainingSeconds <= 0) {
		timerPaused.value = false;
		showSaveBtn.value = false;
		return;
	}

	regulationTimer.value = dayjs().add(remainingSeconds, "second").valueOf();
	timerPaused.value = false;
	pausedTimerSeconds.value = 0;
	showSaveBtn.value = false;
	enableFinishBtn.value = true;
};

const showResumeBtn = () =>
	canRunMatch.value &&
	props.match.status === MatchStatus.find((status) => status.name === "In Progress")?.id;

// The clock always comes from the start time stored on the server, so it keeps running while nobody has the page open.
const restoreClock = () => {
	const now = dayjs().valueOf();
	const startedAtMs = props.match.started_at ? dayjs(props.match.started_at).valueOf() : now;
	const extraStartedAtMs = props.match.extra_started_at ? dayjs(props.match.extra_started_at).valueOf() : null;
	const state = computeRestoredClock({
		startedAtMs,
		extraStartedAtMs,
		regulationSec: regulationSeconds(),
		extraSec: extraSeconds(),
		isGoldenStrike: isGoldenStrikeCategory(props.match.category),
		nowMs: now,
	});

	timerPaused.value = false;
	pausedTimerSeconds.value = 0;
	showSaveBtn.value = false;
	extraTimeDeclined.value = false;
	goldenStrikeDeclined.value = false;
	goldenStrikeTaken.value = Boolean(props.match.golden_strike);
	askedFromFinish.value = false;

	live.value = state.live;
	regulationTimer.value = state.targetMs;
	regulationTimeExhausted.value = state.regulationTimeExhausted;
	extraTimeStarted.value = state.extraTimeStarted;
	extraTimeExhausted.value = state.extraTimeExhausted;
	timerFrozenAtZero.value = state.timerFrozenAtZero;
	enableFinishBtn.value = state.enableFinishBtn;

	if (state.openGoldenStrike) {
		openGoldenStrikeDialog();
	}
};

const resumeLiveMatch = async () => {
	startLoader("Loading the live match...");
	// Hold scorecard auto-save until the server's saved stats are hydrated, so resuming
	// can never overwrite the preserved score with blank zeroed rows.
	scorecardLoading.value = true;
	try {
		const response = await matchService.getById(props.match.id);
		syncMatchCardFromApi(response.data);
		await Promise.all([
			fetchLineup(),
			teamDetails.value.length < 2 && props.match?.season_id
				? rosterStore.fetchTeamDetails(props.match.season_id)
				: null,
		]);
		syncTeamDetails();
		showMatchManager.value = true;
		lock.value = true;
		matchStarted.value = true;
		live.value = true;
		matchObject.value.toss_outcome = props.match.toss_outcome;
		restoreClock();
		takeFullScreen();
		await loadScorecard();
		// Whether the match is level is known only once the scorecard is loaded.
		promptTimeUp();
	} catch (error) {
		console.error("Failed to resume the live match", error);
		notify.error(apiMessage(error, "The live match could not be loaded."));
	} finally {
		scorecardLoading.value = false;
		pauseLoader();
	}
};

const loadScorecard = async () => {
	scorecardLoading.value = true;
	try {
		setScorecardPlayerIds();
		const response = await matchService.getStats(props.match.id);
		const saved = new Map((response.data || []).map((item) => [item.player_id, item]));
		[...scorecard.value.team1.players, ...scorecard.value.team2.players].forEach((player) => {
			const stat = saved.get(player.id) || {};
			player.coins = stat.coins_pocketed || 0;
			player.opponent = stat.opponent_coins_pocketed || 0;
			player.single = stat.single_fines || (!stat.double_fines ? stat.coins_fined || 0 : 0);
			player.double = stat.double_fines || 0;
			player.strikers = stat.strikers_pocketed || 0;
			player.shots = stat.shots_taken || 0;
		});
		await nextTick();
	} finally {
		scorecardLoading.value = false;
	}
};

const resultMatch = () => ({
	...props.match,
	team1: getTeam(props.match.team1) || { id: props.match.team1, name: teamLabel(props.match.team1) || "Team 1" },
	team2: getTeam(props.match.team2) || { id: props.match.team2, name: teamLabel(props.match.team2) || "Team 2" },
});

const canSurrender = () =>
	authStore.can(Permission.MATCHES_UPDATE) &&
	Boolean(props.match.team1) &&
	Boolean(props.match.team2) &&
	props.match.status !== statusId("Played");

const surrenderTeam = async (teamId) => {
	const otherId = teamId === props.match.team1 ? props.match.team2 : props.match.team1;
	const giverName = getTeam(teamId)?.name || teamLabel(teamId) || "This team";
	const otherName = getTeam(otherId)?.name || teamLabel(otherId) || "The other team";
	const isLeague = props.match.category === 1;
	const confirmText = isLeague
		? `${giverName} surrenders. The match will not be played and ${otherName} receives 2 points.`
		: `${giverName} surrenders. The match will not be played and ${otherName} wins the match.`;
	const successText = isLeague
		? `${giverName} surrendered. ${otherName} is awarded 2 points.`
		: `${giverName} surrendered. ${otherName} wins the match.`;
	try {
		await ElMessageBox.confirm(
			confirmText,
			"Record a surrender?",
			{ confirmButtonText: "Surrender", cancelButtonText: "Cancel", type: "warning" },
		);
	} catch {
		return;
	}
	startLoader("Recording the surrender...");
	try {
		const updated = await matchQueue(props.match.id).enqueue(() =>
			matchStore.surrenderMatch(props.match.id, teamId),
		);
		syncMatchCardFromApi(updated);
		await matchStore.fetchMatches(props.match.season_id);
		showMatchManagementDialog.value = false;
		notify.success(successText);
	} catch (error) {
		console.error("Failed to record the surrender", error);
		notify.error(apiMessage(error, "The surrender could not be saved."));
	} finally {
		pauseLoader();
	}
};

const showResetBtn = () => authStore.can(Permission.MATCHES_RESET) && props.match.status !== scheduledStatus();

const showResetTossBtn = () =>
	authStore.can(Permission.MATCHES_UPDATE) &&
	props.match.status === scheduledStatus() &&
	tossDecided(props.match.toss_outcome);

const resetToss = async () => {
	try {
		await ElMessageBox.confirm(
			"Clear the toss? The match stays scheduled, and the toss can be called again.",
			"Reset the toss?",
			{ confirmButtonText: "Reset toss", cancelButtonText: "Keep it", type: "warning" },
		);
	} catch {
		return;
	}
	const returnToToss = showMatchManager.value && !lock.value;
	try {
		await persistMatch({ toss_outcome: TossOutcome.NotDecided }, "toss reset");
		matchObject.value.toss_outcome = null;
		notify.success("The toss has been cleared.");
		if (returnToToss) {
			showMatchManager.value = false;
			exitFullScreen();
			showTossDialog.value = true;
		}
	} catch (error) {
		console.error("Failed to reset the toss", error);
	}
};

const requestReset = async () => {
	try {
		await ElMessageBox.confirm(
			"This clears the toss, the clock, the result and every player's scorecard, and puts the match back to Scheduled.",
			"Reset this match?",
			{ confirmButtonText: "Reset match", cancelButtonText: "Keep it", type: "warning" },
		);
	} catch {
		return;
	}
	startLoader("Resetting the match...");
	try {
		const resetMatch = await matchQueue(props.match.id).enqueue(() => matchStore.resetMatch(props.match.id));
		syncMatchCardFromApi(resetMatch);
		showMatchManagementDialog.value = false;
		await matchStore.fetchMatches(props.match.season_id);
		notify.success("The match is back to Scheduled.");
	} catch (error) {
		console.error("Failed to reset the match", error);
		notify.error(apiMessage(error, "The match could not be reset."));
	} finally {
		pauseLoader();
	}
};

const editScores = async () => {
	startLoader("Loading scorecard...");
	try {
		await fetchLineup();
		editingResult.value = true;
		showMatchManager.value = true;
		lock.value = true;
		live.value = true;
		timerFrozenAtZero.value = true;
		enableFinishBtn.value = true;
		await loadScorecard();
	} catch (error) {
		console.error("Failed to load the scorecard", error);
		notify.error("The scorecard could not be loaded.");
	} finally {
		pauseLoader();
	}
};

const requestFinish = () => {
	if (
		(isGoldenStrikeCategory(props.match.category) || goldenStrikeTaken.value) &&
		winnerTeamId.value == null
	) {
		openGoldenStrikeDialog();
		return;
	}
	const invalidCoinCount = getInvalidCoinCount();
	if (invalidCoinCount) {
		notify.warning(
			`${invalidCoinCount.teamName}'s colour has ${invalidCoinCount.coins} coins off the board after fines. Each colour has only 9 coins.`,
		);
		return;
	}
	const invalidTeamNetPoints = getInvalidTeamNetPoints();
	if (invalidTeamNetPoints) {
		notify.warning(
			`${invalidTeamNetPoints.teamName} cannot score more than 9 net coins. Current value: ${invalidTeamNetPoints.netPoints}.`,
		);
		return;
	}
	if (getBothColoursCleared()) {
		notify.warning(BOTH_NINE_MESSAGE);
		return;
	}
	const invalidGoldenStrikeState = getInvalidGoldenStrikeState();
	if (invalidGoldenStrikeState) {
		notify.warning(invalidGoldenStrikeState);
		return;
	}
	if (askAboutLevelScore()) return;
	if (!getFinishedMatchMetadata()) {
		openGoldenStrikeDialog();
		return;
	}
	showFinishConfirm.value = true;
};

const confirmFinish = async () => {
	showFinishConfirm.value = false;
	await finishMatch(true);
};

const finishMatch = async (forcefully = false) => {
	if (!forcefully) return;
	if (
		!forcefully &&
		(isGoldenStrikeCategory(props.match.category) || goldenStrikeTaken.value) &&
		winnerTeamId.value == null
	) {
		openGoldenStrikeDialog();
		return;
	}
	const invalidCoinCount = getInvalidCoinCount();
	if (invalidCoinCount) {
		notify.warning(
			`${invalidCoinCount.teamName}'s colour has ${invalidCoinCount.coins} coins off the board after fines. Each colour has only 9 coins.`,
		);
		return;
	}
	const invalidTeamNetPoints = getInvalidTeamNetPoints();
	if (invalidTeamNetPoints) {
		notify.warning(
			`${invalidTeamNetPoints.teamName} cannot score more than 9 net coins. Current value: ${invalidTeamNetPoints.netPoints}.`,
		);
		return;
	}
	if (getBothColoursCleared()) {
		notify.warning(BOTH_NINE_MESSAGE);
		return;
	}
	const invalidGoldenStrikeState = getInvalidGoldenStrikeState();
	if (invalidGoldenStrikeState) {
		notify.warning(invalidGoldenStrikeState);
		return;
	}

	const finishedMatchMetadata = getFinishedMatchMetadata();
	if (!finishedMatchMetadata) {
		if (isGoldenStrikeCategory(props.match.category)) {
			openGoldenStrikeDialog();
			return;
		}
		notify.warning(
			"The match is tied. Extra time has to be played before it can finish.",
		);
		return;
	}

	startLoader("Saving match result...");
	try {
		const playedStatus = MatchStatus.find(
			(status) => status.name === "Played",
		)?.id;
		const elapsedMatchTime = editingResult.value
			? {
				duration: isGoldenStrikeCategory(props.match.category)
					? 0
					: props.match.duration ?? regulationSeconds(),
				extra: props.match.extra,
			}
			: isGoldenStrikeCategory(props.match.category)
				? { duration: 0, extra: null }
				: getElapsedMatchTime();
		const tossOutcome =
			matchObject.value.toss_outcome ??
			props.match.toss_outcome ??
			TossOutcome.NotDecided;

		await matchQueue(props.match.id).enqueue(async () => {
			const matchStatsPayload = getMatchStatsPayload();
			if (matchStatsPayload.length > 0) {
				await matchStore.updateMatchStats(props.match.id, matchStatsPayload);
			}
			const updatedMatch = await matchStore.updateMatch(props.match.id, {
				status: playedStatus,
				outcome: finishedMatchMetadata.outcome,
				net_points: finishedMatchMetadata.netPoints,
				golden_strike: finishedMatchMetadata.goldenStrike,
				toss_outcome: tossOutcome,
				duration: elapsedMatchTime.duration,
				extra: elapsedMatchTime.extra,
			});
			syncMatchCardFromApi(updatedMatch);
		});

		winnerTeamId.value = finishedMatchMetadata.winnerTeamId;
		await matchStore.fetchMatches(props.match.season_id);
		showMatchManagementDialog.value = false;
	} catch (error) {
		console.error("Failed to persist finished match details", error);
		notify.error(error?.message || "Failed to save match details.");
	} finally {
		pauseLoader();
	}
};

onUnmounted(() => {
	stopClockTick();
	stopSessionKeepAlive();
	stopTossSpin();
});

function syncTeamDetails() {
	const next =
		rosterStore.teams
			.get(props.match.season_id)
			?.filter((team) => Number(team.team_id) === Number(props.match.team1) || Number(team.team_id) === Number(props.match.team2)) || [];
	const current = teamDetails.value || [];
	const same =
		next.length === current.length &&
		next.every(
			(team, index) =>
				team.team_id === current[index]?.team_id && team.players?.length === current[index]?.players?.length,
		);
	if (!same) teamDetails.value = next;
}

onUpdated(() => {
	syncTeamDetails();
});

watch(teamDetails, () => {
	if (showMatchManager.value) setScorecardPlayerIds();
});

defineExpose({ open: openMatchManagementDialog });
</script>

<style scoped lang="scss">
.match-card {
	border-radius: 10px;
	transition: all 0.3s ease;
	box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.match-card:hover {
	cursor: pointer;
	box-shadow: 0 12px 28px rgba(0, 0, 0, 0.15);
}

.match-card:focus-visible {
	outline: 3px solid var(--cpl-gold-500);
	outline-offset: 3px;
}

.fixtures-team-logo {
	width: 60px;
	height: 60px;
	max-width: none;
	flex-shrink: 0;
	object-fit: cover;
	border-radius: 50%;
}

@media (min-width: 768px) {
	.match-card {
		display: grid;
		grid-template-columns: 60px minmax(0, 1fr) minmax(140px, auto) minmax(0, 1fr) 60px;
		align-items: center;
		column-gap: 12px;
		margin: 0;

		> * {
			width: auto !important;
			max-width: none;
			padding-right: 0;
			padding-left: 0;
		}
	}

	.fixture-team-name {
		overflow-wrap: break-word;
	}

	.match-card > :nth-child(4) {
		text-align: right;
	}
}

.versus-text,
.toss-text,
.match-status-text {
	font-size: 12px;
}

.fixture-team-name {
	font-size: 15px;
}

.match-info .team-logo {
	width: 200px;
	height: 200px;
	border-radius: 50%;
}

.golden-glow {
	background: radial-gradient(
		circle at center,
		rgba(255, 223, 0, 0.6) 0%,
		rgba(255, 200, 0, 0.4) 30%,
		rgba(255, 165, 0, 0.2) 60%,
		transparent 100%
	);
}

.player-avatar {
	height: 30px;
	width: 30px;
	border-radius: 50%;
	margin-right: 10px;
}

.team-members {
	box-shadow: 0 0.5rem 1rem rgba(0, 0, 0, 0.1);
	transition: all 0.25s ease;
}

.team-members:hover {
	cursor: pointer;
	box-shadow: 0 0.5rem 1rem rgba(0, 0, 0, 0.2);
}

.team-surrender-action {
	display: flex;
	justify-content: center;
	margin: 16px 0;
}

#match-live-info {
	height: calc(100vh - 130px);
}

.dialog-footer.match-started {
	position: absolute;
	bottom: 1.5rem;
	right: 1.5rem;
}

#stopwatch-head-btn {
	height: 12px;
	width: 40px;
	background: var(--cpl-stopwatch);
	border-radius: 5px;
}

.stopwatch-head-btn-knurling {
	width: 7px;
	height: 12px;
	border-right: 1px solid var(--cpl-surface);
}

#stopwatch-head-pin {
	height: 16px;
	width: 20px;
	background: var(--cpl-stopwatch);
	border-top: 1px solid var(--cpl-surface);
}

#stopwatch {
	height: 250px;
	width: 250px;
	border-radius: 50%;
	border: 10px solid var(--cpl-stopwatch);
}

.countdown-frozen {
	font-weight: bold;
	font-size: 50px;
}

.el-statistic {
	display: flex;
	flex-direction: column;
	align-items: center;
}

::v-deep(.el-statistic__number) {
	font-weight: bold;
	font-size: 50px;
}

.match-team-logo {
	width: 180px;
	height: 180px;
	border-radius: 50%;
}

.team-scorecard {
	width: min(100%, 440px);
	max-height: calc(100vh - 340px);
	overflow: auto;
	border-radius: 12px;
	box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
	transition: all 0.3s ease;
}

.score-player + .score-player {
	margin-top: 12px;
	padding-top: 12px;
	border-top: 1px solid var(--cpl-line);
}

.score-player-name {
	display: flex;
	align-items: center;
	margin-bottom: 8px;
}

.score-metric {
	display: grid;
	grid-template-columns: minmax(0, 1fr) auto 78px;
	align-items: center;
	gap: 8px;
	margin-top: 6px;
	font-size: 13px;
}

.score-limit {
	color: var(--cpl-ink-600);
	font-size: 11px;
	white-space: nowrap;
}

.score-empty {
	margin: 0;
	color: var(--cpl-ink-600);
}

.team-scorecard:hover {
	cursor: pointer;
	box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12);
}

.level-decision {
	display: flex;
	flex-direction: column;
	gap: 8px;
	max-width: 280px;
	padding: 12px 14px;
	border: 1px solid var(--el-color-warning);
	border-radius: 10px;
	background: color-mix(in srgb, var(--el-color-warning) 12%, transparent);
	text-align: center;
	font-size: 0.85rem;
}

.level-decision-actions {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 8px;
}

.live-badge {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-weight: 600;
	color: #28a745;
}

.live-icon {
	width: 10px;
	height: 10px;
	background-color: #28a745;
	border-radius: 50%;
	position: relative;
	animation: rippleGlow 1.8s infinite;
}

.live-icon::after {
	content: "";
	position: absolute;
	width: 100%;
	height: 100%;
	border-radius: 50%;
	background-color: #28a745;
	z-index: -1;
}

.live-badge.disabled {
	color: #9e9e9e;
}

.live-badge.disabled .live-icon {
	background-color: #9e9e9e;
	animation: none;
	box-shadow: none;
}

@keyframes rippleGlow {
	0% {
		box-shadow: 0 0 0 0 rgba(40, 167, 69, 0.7);
	}
	70% {
		box-shadow: 0 0 0 10px rgba(40, 167, 69, 0);
	}
	100% {
		box-shadow: 0 0 0 0 rgba(40, 167, 69, 0);
	}
}

.radio-column {
	display: flex;
	flex-direction: column;
}

.match-access-note {
	margin-right: auto;
	color: var(--cpl-ink-600);
	font-size: 13px;
}

@media (max-width: 767.98px) {
	.match-card {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 1fr);
		grid-template-rows: auto auto;
		align-items: center;
		gap: 6px 8px;
		margin: 0;
		padding: 0.9rem 0.6rem !important;
	}

	.match-card > * {
		width: auto !important;
		max-width: none;
		padding: 0 !important;
		display: flex;
		justify-content: center !important;
		text-align: center;
	}

	.match-card > :nth-child(1) {
		grid-column: 1;
		grid-row: 1;
	}

	.match-card > :nth-child(2) {
		grid-column: 1;
		grid-row: 2;
		align-self: start;
	}

	.match-card > :nth-child(3) {
		grid-column: 2;
		grid-row: 1 / span 2;
	}

	.match-card > :nth-child(4) {
		grid-column: 3;
		grid-row: 2;
		align-self: start;
	}

	.match-card > :nth-child(5) {
		grid-column: 3;
		grid-row: 1;
	}

	.fixture-team-name {
		font-size: 13px;
		font-weight: 500;
		line-height: 1.25;
		overflow-wrap: anywhere;
	}

	.fixtures-team-logo {
		width: 42px;
		height: 42px;
	}

	.match-info .team-logo {
		width: 110px;
		height: 110px;
	}

	.match-info {
		margin: 0.5rem 0 !important;
	}

	.match-info-grid {
		display: grid !important;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14px 10px;
		margin: 0;

		> .col-4 {
			width: auto;
			padding: 0;
		}

		.info-center {
			grid-column: 1 / -1;
			grid-row: 1;
			padding: 10px;
			border-radius: 10px;
			background: var(--cpl-surface-sunken);
			font-size: 13px;
		}

		.info-team {
			grid-row: 2;
		}

		.team-logo {
			width: 84px;
			height: 84px;
		}

		.team-members {
			width: 100%;
			padding: 10px !important;
			font-size: 13px;
			line-height: 1.3;
		}

		.player-avatar {
			flex-shrink: 0;
			width: 26px;
			height: 26px;
			margin-right: 8px;
		}
	}

	.dialog-footer:not(.match-started) {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		align-items: center;
		gap: 8px;

		.el-button + .el-button {
			margin-left: 0;
		}
	}

	.match-access-note {
		flex: 1 1 100%;
		text-align: left;
	}

	#match-live-info {
		height: auto;
		gap: 1.25rem;
		padding: 1rem !important;
	}

	#match-live-info > .col {
		flex: 0 0 100%;
		width: 100%;
	}

	.match-team-logo {
		width: 96px;
		height: 96px;
	}

	.team-scorecard {
		width: min(100%, 440px);
		max-height: none;
		padding: 0.75rem !important;
	}

	.score-metric {
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-areas:
			"label input"
			"limit input";
		row-gap: 0;
		line-height: 1.3;

		> span {
			grid-area: label;
		}

		> .el-input-number {
			grid-area: input;
		}

		> .score-limit {
			grid-area: limit;
		}
	}

	#stopwatch {
		width: 180px;
		height: 180px;
		border-width: 8px;
	}

	.countdown-frozen {
		font-size: 38px;
	}

	.dialog-footer.match-started {
		position: static;
		display: flex;
		justify-content: center;
		gap: 8px;
		padding: 0.75rem;
	}
}

@media (max-width: 420px) {
	.fixtures-team-logo {
		width: 38px;
		height: 38px;
	}

	.fixture-team-name {
		font-size: 12px;
	}

	.versus-text,
	.toss-text,
	.match-status-text {
		font-size: 11px;
	}
}

.toss-ceremony {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 160px minmax(0, 1fr);
	align-items: center;
	gap: 12px;
	min-height: 190px;
	padding: 8px 12px 0;
}

.toss-name {
	font-weight: 700;
	text-align: center;
	overflow-wrap: anywhere;
}

.toss-name.is-winner {
	color: #9a6709;
}

.toss-stage {
	position: relative;
	height: 160px;
	display: grid;
	place-items: center;
	perspective: 800px;
}

.toss-shadow {
	position: absolute;
	bottom: 18px;
	width: 72px;
	height: 14px;
	border-radius: 50%;
	background: rgba(0, 0, 0, 0.28);
	filter: blur(2px);
}

.toss-coin {
	width: 120px;
	height: 120px;
	position: relative;
	transform-style: preserve-3d;
}

.toss-face {
	position: absolute;
	inset: 0;
	display: grid;
	place-items: center;
	padding: 12px;
	border-radius: 50%;
	border: 6px solid #e2a01a;
	backface-visibility: hidden;
	font-weight: 800;
	text-align: center;
	line-height: 1.15;
	overflow: hidden;
	box-shadow: inset 0 0 0 4px rgba(255, 255, 255, 0.35);
}

.toss-face-a {
	background: radial-gradient(circle at 35% 30%, #fff6d8, #f0c14b 55%, #c48412);
	color: #1b2740;
	transform: translateZ(2px);
}

.toss-face-b {
	background: radial-gradient(circle at 35% 30%, #4d628a, #1b2740 60%, #10182b);
	color: #fff6d8;
	transform: rotateY(180deg) translateZ(2px);
}

.toss-result {
	grid-column: 1 / -1;
	margin: 0;
	text-align: center;
	font-weight: 600;
}

.toss-dialog-footer {
	margin-top: 16px;
}
</style>
