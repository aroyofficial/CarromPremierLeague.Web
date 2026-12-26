<template>
	<div class="page-container rules-page">
		<header class="page-heading">
			<div>
				<span class="page-eyebrow">Rulebook</span>
				<h1 class="page-title">Tournament Rules</h1>
				<p class="page-subtitle">Everything you need to know before the first strike.</p>
			</div>
		</header>

		<div class="rules-layout">
			<nav ref="indexRef" class="rules-index" aria-label="Rule sections">
				<a
					v-for="section in sections"
					:key="section.id"
					:href="`#${section.id}`"
					:class="{ 'is-active': activeId === section.id }"
					@click.prevent="scrollTo(section.id)"
				>
					<span aria-hidden="true">{{ section.icon }}</span>{{ section.title }}
				</a>
			</nav>

			<div ref="contentRef" class="rules-content">
				<section id="about" class="rule-card">
					<h2><span aria-hidden="true">🏆</span> About the Carrom Premier League</h2>
					<p>
						The Carrom Premier League (CPL) is a friendly carrom tournament. Teams play for the table,
						and the season is played in a sporting spirit.
					</p>
					<p>
						CPL is not just about pocketing coins - it is about composure under pressure, smart
						positioning, teamwork, and consistency across matches. Every team competes in a league
						format where performance across games determines their position on the table.
					</p>
					<p>
						Every match is played for {{ regulationMinutes }} minutes of regulation time, with a 15-second shot clock.
						{{ leagueQueenSentence }} A league match can finish tied. A knockout match
						(Final, Eliminator, Qualifier 1, or Qualifier 2) that is still tied after {{ extraMinutes }} extra minutes, or a tie for a knockout place, is
						decided by Golden Strike.
					</p>
					<p>
						The tournament is governed by a transparent points system and clear tie-breaker rules so the
						table stays fair through the season.
					</p>
				</section>

				<section id="format" class="rule-card">
					<h2><span aria-hidden="true">🎯</span> Match Format &amp; Gameplay</h2>
					<p>
						Each match is played to a fixed clock. {{ leagueBoardSentence }}
						One team plays each colour, so a team cannot be credited with more than 9 of its own coins.
					</p>
					<ul>
						<li>
							<b>Regulation Time:</b> The clock runs for {{ regulationMinutes }} minutes. Finish is available as soon as a
							team reaches 9 coins, and also when the clock expires.
						</li>
						<li>
							<b>Extra Time (Knockout Matches Only — Final, Eliminator, Qualifier 1 &amp; Qualifier 2):</b> {{ extraMinutes }} minutes extra are given if scores are level after regulation.
						</li>
						<li>
							<b>Queen:</b> {{ leagueQueenSentence }}
						</li>
						<li>
							<b>Winner:</b> {{ leagueWinnerSentence }}
						</li>
					</ul>

					<h3>Fines</h3>
					<ul>
						<li>A <b>single fine</b> costs 1 pocketed coin.</li>
						<li>A <b>double fine</b> costs 2 pocketed coins.</li>
						<li>
							If a team does not have enough pocketed coins to cover a single or double fine, that
							fine is <b>due</b>.
						</li>
					</ul>

					<h3>Discipline</h3>
					<ul>
						<li>A <b>toss</b> determines the first striker and side selection.</li>
						<li>
							A strict <b>15-second shot clock</b> is enforced per move. Exceeding the time limit
							results in loss of turn.
						</li>
						<li>
							Teams must report at their scheduled slot. Late arrivals may be moved to the end of the
							schedule.
						</li>
					</ul>
				</section>

				<section id="official" class="rule-card">
					<h2><span aria-hidden="true">🪑</span> Official play</h2>
					<p>
						How a player sits and strikes follows the Laws of Carrom adopted by the International Carrom
						Federation. Pocketing, fines, the queen, and the clock follow the CPL rules on this page.
					</p>

					<h3>Sitting</h3>
					<ul>
						<li>Partners sit opposite each other, one pair on each side of the board.</li>
						<li>
							A player may settle into a seat before the turn. During the turn the chair stays put. It
							is not lifted or shifted.
						</li>
						<li>
							<b>No part of the body goes onto the board.</b> During the board, nothing but the playing
							arm may touch the carrom board, its stand, or the table it rests on. Clothing, a ring,
							bangles, or a watch may be worn, and they must not touch the playing surface.
						</li>
						<li>
							Nothing but the hand may pass the imaginary arrow lines at the corners. The elbow of the
							playing arm stays off the playing surface and does not pass those lines. The hand itself
							may cross the arrow.
						</li>
						<li>
							A player does not lean on the chair, the stand, or the table, and does not rest a leg on
							the rim of the stand or the table. The hands may rest on the player's own body. The legs
							may rest on the rim of the seat.
						</li>
						<li>The seat may be raised only between boards, and not above 50 cm.</li>
					</ul>

					<h3>The stroke</h3>
					<ul>
						<li>The striker is struck with a finger. It is not pushed. Other fingers may support the stroke.</li>
						<li>Either hand may be used. The hand may touch the playing surface while the stroke is made.</li>
						<li>The striker is not left on the frame or in a pocket during the board.</li>
					</ul>
				</section>

				<section id="points" class="rule-card">
					<h2><span aria-hidden="true">📊</span> Points &amp; League Standings</h2>
					<div class="points-grid">
						<div class="points-tile win">
							<span class="points-value">2</span>
							<span class="points-label">Points for a Win</span>
						</div>
						<div class="points-tile draw">
							<span class="points-value">1</span>
							<span class="points-label">Point each for a Tie</span>
						</div>
						<div class="points-tile loss">
							<span class="points-value">0</span>
							<span class="points-label">Points for a Loss</span>
						</div>
					</div>
					<p>
						{{ leagueTieSentence }}
					</p>
				</section>

				<section id="tie-breakers" class="rule-card">
					<h2><span aria-hidden="true">⛓️</span> Tie-Breaker</h2>

					<h3>Ranking Ties</h3>
					<p>After the league stage, these tie-breakers separate teams tied for a knockout place.</p>
					<ul>
						<li>
							<b>Four or fewer teams:</b> They decide the #1 and #2 ranking for the Final.
						</li>
						<li>
							<b>Five to seven teams:</b> They decide teams tied for #1 (direct Final), #2, and #3 (Eliminator).
						</li>
						<li>
							<b>Eight or more teams:</b> They decide teams tied for #1, #2 (Qualifier 1), #3, and #4 (Eliminator).
						</li>
					</ul>
					<p>Teams on the same points are separated in this order:</p>
					<ol>
						<li>
							<b>Net Coins</b> - The team with the superior net coins tally ranks higher. Wins add
							the coin margin and losses subtract it.
						</li>
						<li>
							<b>Head-to-Head Result</b> - If the net coins are also level, the team that won the
							league match between the tied teams ranks higher.
						</li>
					</ol>
					<p>
						If a knockout place is still tied after both checks, the system schedules Golden Strike
						between those teams and assigns the place from that result.
					</p>

					<h3>Knockout Match Ties</h3>
					<p>
						If any knockout match (Final, Eliminator, Qualifier 1, or Qualifier 2) is tied after {{ regulationMinutes }} minutes, with the same number of white and
						black coins left, {{ extraMinutes }} more minutes are played. If the match is still tied after that extra
						time, it goes to a Golden Strike in the same match. These matches do not share 1 point. The
						winner of that Golden Strike wins the knockout match.
					</p>
				</section>

				<section id="golden-strike" class="rule-card highlight">
					<h2><span aria-hidden="true">🥇</span> Golden Strike</h2>
					<p>{{ goldenStrikeQueenNote }}</p>
					<ol>
						<li>A single Queen is placed at the center of the board.</li>
						<li>A toss decides the first striker.</li>
						<li>Each team gets one opportunity based on turn.</li>
						<li>The team that pockets the Queen first wins.</li>
						<li>No cover is required.</li>
						<li>
							If a player pockets the striker alone, no fine is imposed. The turn passes to the
							opposing team.
						</li>
						<li>
							If the striker and the Queen are pocketed in the same shot, the Queen is placed back at
							the center and the opposing team takes the next turn.
						</li>
					</ol>
				</section>

				<section id="knockout" class="rule-card">
					<h2><span aria-hidden="true">🏁</span> Finals</h2>
					<ul>
						<li>
							<b>Four or fewer teams:</b> When the league is complete, the system schedules a final
							between #1 and #2. Until both teams are known the final is shown as TBD against TBD. A tie
							for either place schedules Golden Strike first.
						</li>
						<li>
							<b>Five to seven teams:</b> When the league is complete, the system schedules an
							eliminator between #2 and #3, then a final between #1 and the eliminator winner. The
							eliminator and the final are shown as TBD against TBD until both of their teams are
							known. A tie for #1 or for an eliminator place schedules Golden Strike first.
						</li>
						<li>
							<b>Eight or more teams:</b> When the league is complete, #1 and #2 play Qualifier 1
							(winner goes directly to the Final), while #3 and #4 play the Eliminator. The Qualifier 1
							loser plays the Eliminator winner in Qualifier 2, and the Qualifier 2 winner takes the
							second place in the Final.
						</li>
					</ul>
				</section>
				<div class="rules-scroll-end" aria-hidden="true"></div>
			</div>
		</div>
	</div>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import { useSettingsStore } from "@/store/settingsStore";
import {
	goldenStrikeQueenNote as goldenStrikeQueenCopy,
	leagueBoardSentence as leagueBoardCopy,
	leagueQueenSentence as leagueQueenCopy,
	leagueTieSentence as leagueTieCopy,
	leagueWinnerSentence as leagueWinnerCopy,
} from "@/utils/queenRules";

const settingsStore = useSettingsStore();
const regulationMinutes = computed(() => settingsStore.regulation_minutes);
const extraMinutes = computed(() => settingsStore.extra_minutes);
const leagueQueenSentence = computed(() => leagueQueenCopy(settingsStore));
const leagueBoardSentence = computed(() => leagueBoardCopy(settingsStore));
const leagueWinnerSentence = computed(() => leagueWinnerCopy(settingsStore));
const leagueTieSentence = computed(() => leagueTieCopy(settingsStore, settingsStore.extra_minutes));
const goldenStrikeQueenNote = computed(() => goldenStrikeQueenCopy());

const sections = [
	{ id: "about", icon: "🏆", title: "About CPL" },
	{ id: "format", icon: "🎯", title: "Match Format" },
	{ id: "official", icon: "🪑", title: "Official play" },
	{ id: "points", icon: "📊", title: "Points" },
	{ id: "tie-breakers", icon: "⛓️", title: "Tie-Breaker" },
	{ id: "golden-strike", icon: "🥇", title: "Golden Strike" },
	{ id: "knockout", icon: "🏁", title: "Finals" },
];

const activeId = ref(sections[0].id);
const contentRef = ref(null);
const indexRef = ref(null);
let resizeObserver = null;
let lockActive = false;
let lockTimer = null;

// Must match the media query that enables the panel layout in the styles below.
const panelQuery = window.matchMedia("(min-width: 992px) and (min-height: 601px)");
const usesPageScroll = () => !panelQuery.matches;

const stuckIndexBottom = () => {
	const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--app-header-height")) || 64;
	return header + (indexRef.value?.offsetHeight || 0);
};

const markerTop = () => {
	if (usesPageScroll()) return stuckIndexBottom() + 28;
	return (contentRef.value?.getBoundingClientRect().top || 0) + 28;
};

const syncScrollEnd = () => {
	const scroller = contentRef.value;
	const spacer = scroller?.querySelector(".rules-scroll-end");
	if (!scroller || !spacer) return;
	if (!usesPageScroll()) {
		spacer.style.height = `${Math.max(scroller.clientHeight - 120, 24)}px`;
		return;
	}
	const last = document.getElementById(sections[sections.length - 1].id);
	if (!last) return;
	const lastTop = last.getBoundingClientRect().top + window.scrollY;
	const targetScroll = lastTop - stuckIndexBottom() - 8;
	const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
	spacer.style.height = `${Math.max(spacer.offsetHeight + targetScroll - maxScroll, 24)}px`;
};

const scrollChipIntoView = (id) => {
	const index = indexRef.value;
	if (!index || index.scrollWidth <= index.clientWidth + 1) return;
	const link = index.querySelector(`a[href="#${id}"]`);
	if (!link) return;
	const targetLeft = link.offsetLeft - (index.clientWidth - link.offsetWidth) / 2;
	const maxLeft = index.scrollWidth - index.clientWidth;
	index.scrollTo({
		left: Math.min(Math.max(targetLeft, 0), maxLeft),
		behavior: "smooth",
	});
};

const updateActiveFromScroll = () => {
	if (lockActive) return;
	if (!contentRef.value) return;
	const marker = markerTop();
	let current = sections[0].id;
	for (const section of sections) {
		const el = document.getElementById(section.id);
		if (el && el.getBoundingClientRect().top <= marker) current = section.id;
	}
	if (current !== activeId.value) activeId.value = current;
};

const scrollTo = (id) => {
	const panel = contentRef.value;
	const target = document.getElementById(id);
	if (!panel || !target) return;
	const pageScroll = usesPageScroll();
	const scroller = pageScroll ? window : panel;
	const top = pageScroll
		? target.getBoundingClientRect().top + window.scrollY - stuckIndexBottom() - 8
		: target.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - 4;
	lockActive = true;
	activeId.value = id;
	scroller.scrollTo({ top: Math.max(top, 0), behavior: "smooth" });
	clearTimeout(lockTimer);
	const release = () => {
		lockActive = false;
	};
	scroller.addEventListener("scrollend", release, { once: true });
	lockTimer = setTimeout(release, 800);
};

watch(activeId, (id) => scrollChipIntoView(id));

onMounted(() => {
	settingsStore.fetchSettings().catch(() => undefined);
	document.getElementById("app")?.classList.add("rules-screen");
	syncScrollEnd();
	resizeObserver = new ResizeObserver(syncScrollEnd);
	contentRef.value?.addEventListener("scroll", updateActiveFromScroll, { passive: true });
	window.addEventListener("scroll", updateActiveFromScroll, { passive: true });
	panelQuery.addEventListener("change", syncScrollEnd);
	if (contentRef.value) resizeObserver.observe(contentRef.value);
	resizeObserver.observe(document.documentElement);
});

onUnmounted(() => {
	clearTimeout(lockTimer);
	contentRef.value?.removeEventListener("scroll", updateActiveFromScroll);
	window.removeEventListener("scroll", updateActiveFromScroll);
	panelQuery.removeEventListener("change", syncScrollEnd);
	resizeObserver?.disconnect();
	document.getElementById("app")?.classList.remove("rules-screen");
});
</script>

<style scoped lang="scss">
/* Panel layout (viewport-locked, content scrolls inside) only where there is room for it;
   the breakpoint must match panelQuery in the script. */
@media (min-width: 992px) and (min-height: 601px) {
	:global(html:has(#app.rules-screen)),
	:global(body:has(#app.rules-screen)) {
		height: 100%;
		overflow: hidden;
	}

	:global(#app.rules-screen) {
		height: 100dvh;
		max-height: 100dvh;
		overflow: hidden;
	}

	:global(#app.rules-screen #app-content) {
		display: flex;
		flex: 1 1 auto;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
		overflow: hidden;
	}

	.rules-page {
		display: flex;
		flex: 1 1 auto;
		flex-direction: column;
		min-height: 0;
		overflow: hidden;
	}

	.rules-layout {
		flex: 1 1 auto;
		min-height: 0;
		overflow: hidden;
	}

	.rules-index {
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.rules-content {
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
}

.rules-page {
	width: 100%;
	min-width: 0;
	padding-top: clamp(12px, 2.5vw, 28px);
	padding-bottom: clamp(12px, 2vw, 20px);
}

.rules-page .page-heading {
	flex-shrink: 0;
	margin-bottom: clamp(12px, 2vw, 20px);
}

.rules-layout {
	display: grid;
	grid-template-columns: minmax(168px, 220px) minmax(0, 1fr);
	gap: clamp(12px, 2vw, 28px);
	align-items: stretch;
	min-width: 0;
}

.rules-index {
	display: flex;
	flex-direction: column;
	gap: 4px;
	align-self: stretch;
	min-width: 0;
	overflow-x: hidden;

	a {
		display: flex;
		gap: 10px;
		padding: 10px 14px;
		border-radius: 10px;
		color: var(--cpl-ink-600);
		text-decoration: none;
		font-size: 14px;
		font-weight: 500;
		white-space: nowrap;
		transition: background 0.2s ease, color 0.2s ease;

		&:hover {
			background: var(--cpl-surface);
			color: var(--cpl-ink-900);
		}

		&.is-active {
			background: var(--cpl-navy-900);
			color: var(--cpl-gold-400);
		}
	}
}

html.dark .rules-index a.is-active {
	background: var(--cpl-gold-100);
	border-color: var(--cpl-gold-border);
	color: var(--cpl-gold-400);
}

.rules-index {
	a {
	}
}

.rules-content {
	display: flex;
	flex-direction: column;
	gap: 18px;
	align-self: stretch;
	min-width: 0;
	overflow-x: hidden;
	padding-right: 4px;
	padding-bottom: 8px;
}

.rules-scroll-end {
	flex: 0 0 auto;
	height: 24px;
}

.rule-card {
	flex-shrink: 0;
	scroll-margin-top: 0;
	padding: clamp(18px, 3vw, 30px);
	border-radius: var(--cpl-radius-lg);
	background: var(--cpl-surface);
	border: 1px solid var(--cpl-line);
	box-shadow: var(--cpl-shadow-card);
	line-height: 1.7;
	color: var(--cpl-ink-600);
	overflow-wrap: anywhere;

	h2 {
		font-family: var(--cpl-font-display);
		font-size: clamp(19px, 2.6vw, 24px);
		font-weight: 700;
		color: var(--cpl-ink-900);
		margin: 0 0 12px;
	}

	h3 {
		font-size: 16px;
		font-weight: 600;
		color: var(--cpl-ink-900);
		margin: 18px 0 8px;
	}

	p:last-child,
	ul:last-child,
	ol:last-child {
		margin-bottom: 0;
	}

	b {
		color: var(--cpl-ink-900);
	}

	&.highlight {
		border-color: rgba(245, 184, 46, 0.45);
		background: linear-gradient(135deg, var(--cpl-gold-100) 0%, var(--cpl-surface) 55%);
	}
}

.points-grid {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 12px;
	margin-bottom: 14px;
}

.points-tile {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 18px 10px;
	border-radius: var(--cpl-radius-md);
	text-align: center;

	&.win {
		background: #ecfdf3;
		color: #166534;
	}
	&.draw {
		background: #fffbeb;
		color: #92400e;
	}
	&.loss {
		background: #fef2f2;
		color: #991b1b;
	}
}

html.dark .points-tile {
	&.win {
		background: rgba(34, 197, 94, 0.14);
		color: #86efac;
	}
	&.draw {
		background: rgba(245, 158, 11, 0.14);
		color: #fcd34d;
	}
	&.loss {
		background: rgba(239, 68, 68, 0.14);
		color: #fca5a5;
	}
}

.points-value {
	font-family: var(--cpl-font-display);
	font-size: 40px;
	font-weight: 800;
	line-height: 1;
}

.points-label {
	font-size: 13px;
	font-weight: 500;
	margin-top: 6px;
}

@media (max-width: 991.98px), (max-height: 600px) {
	.rules-index {
		position: sticky;
		top: var(--app-header-height);
		z-index: 5;
		align-self: start;
	}

	.rule-card {
		scroll-margin-top: calc(var(--app-header-height) + 64px);
	}
}

@media (max-width: 991.98px) {
	.rules-layout {
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr);
		gap: 12px;
	}

	.rules-index {
		flex-direction: row;
		align-self: stretch;
		overflow-x: auto;
		overflow-y: hidden;
		margin: 0 calc(-1 * var(--page-gutter));
		padding: 8px var(--page-gutter);
		background: var(--cpl-surface-muted);
		box-shadow: 0 6px 12px -10px rgba(15, 23, 42, 0.35);

		a {
			flex: 0 0 auto;
			background: var(--cpl-surface);
			border: 1px solid var(--cpl-line);
			border-radius: 999px;
			padding: 8px 14px;
		}
	}
}

@media (max-width: 575.98px) {
	.points-grid {
		gap: 8px;
	}

	.points-tile {
		padding: 14px 6px;
	}

	.points-value {
		font-size: 30px;
	}

	.points-label {
		font-size: 12px;
		line-height: 1.3;
	}
}

@media (max-width: 339.98px) {
	.points-grid {
		grid-template-columns: 1fr;
	}
}
</style>
