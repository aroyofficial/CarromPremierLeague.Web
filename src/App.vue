<template>
	<Navbar v-if="!isWidgetRoute" />
	<main id="app-content">
		<router-view />
	</main>
	<template v-if="!isWidgetRoute">
		<Footer v-if="!isAdminRoute" />
		<StrikerChat v-if="showPublicAssistant" mode="public" />
		<SessionHandoff v-if="authStore.isAuthenticated" />
		<NotifyHost />
	</template>
</template>

<script setup>
import { computed, onMounted, onUnmounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { authToken } from "@/utils/authToken";
import { readClaims } from "@/utils/tokenClaims";
import { IDLE_EXPIRED_MESSAGE, sessionEndReason, sessionWaitMs, tokenExpiryMs } from "@/utils/sessionClock";
import { notify } from "@/utils/notify";
import { listenForForegroundPush } from "@/utils/foregroundPush";
import { authService } from "@/services/authService";
import { hub, watchLive } from "@/utils/realtime";
import { areaOf, areas } from "@/utils/realtimeRules";
import { useSeasonStore } from "@/store/seasonStore";
import { useTeamStore } from "@/store/teamStore";
import Navbar from "./components/Navbar.vue";
import Footer from "./components/Footer.vue";
import StrikerChat from "./components/striker/StrikerChat.vue";
import SessionHandoff from "./components/admin/SessionHandoff.vue";
import NotifyHost from "./components/NotifyHost.vue";
import { useAuthStore } from "@/store/authStore";
import { useSettingsStore } from "@/store/settingsStore";
import { assistantIsVisible } from "@/utils/assistantVisibility";
import { Routes } from "@/utils/constants";
import { sessionExpiredMessage } from "@/utils/signInNotice";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const settingsStore = useSettingsStore();
const seasonStore = useSeasonStore();
const teamStore = useTeamStore();

const adminTicket = async () => {
	if (!authStore.isAuthenticated) return null;
	try {
		const response = await authService.realtimeTicket();
		return response?.ticket || null;
	} catch {
		return null;
	}
};

watch(
	() => authStore.isAuthenticated,
	(signedIn) => hub.setTicketSource(signedIn ? adminTicket : null),
	{ immediate: true },
);

const quietly = (promise) => Promise.resolve(promise).catch(() => undefined);

// Shared data the navbar, countdown, home page, and admin sidebar read without fetching themselves.
const refreshStores = (area) => {
	if (!area || area === "seasons") quietly(seasonStore.fetchSeasons());
	if (!area || area === "teams") quietly(teamStore.fetchTeams());
	if (!area || area === "settings") quietly(settingsStore.fetchSettings());
	if ((!area || area === "me") && authStore.isAuthenticated) quietly(authStore.loadProfile({ force: true }));
};

let streamOpened = false;
let streamWasOpen = false;
const stopStoreSync = watchLive({
	areas: areas.stores,
	onEvent: (body) => refreshStores(areaOf(body)),
	onState: (state) => {
		const reopened = state === "open" && !streamWasOpen && streamOpened;
		if (state === "open") streamOpened = true;
		streamWasOpen = state === "open";
		if (reopened) refreshStores(null);
	},
});

const isAdminRoute = computed(() => route.path.startsWith(Routes.ADMIN));
// The widget page is an overlay for a streaming tool: no site chrome, no toasts, no assistant.
const isWidgetRoute = computed(() => route.path.startsWith(`${Routes.WIDGET}/`));
const showPublicAssistant = computed(
	() =>
		!isAdminRoute.value &&
		route.path !== Routes.LOGIN &&
		settingsStore.loaded &&
		assistantIsVisible({
			enabled: settingsStore.assistant_public_enabled,
			checked: settingsStore.assistantChecked,
			available: settingsStore.assistantAvailable,
		}),
);

const TOUCH_KEY = "cpl_admin_touch";

const readTouch = () => {
	try {
		const stored = Number(sessionStorage.getItem(TOUCH_KEY));
		if (Number.isFinite(stored) && stored > 0) return stored;
	} catch {
		// Private browsing can refuse storage. The clock then starts from this page load.
	}
	return Date.now();
};

const writeTouch = (at) => {
	try {
		sessionStorage.setItem(TOUCH_KEY, String(at));
	} catch {
		// The in-memory clock still ends the session on this page.
	}
};

let clockTimer = 0;
let lastTouchAt = readTouch();
let leaving = false;

const clearClock = () => {
	window.clearTimeout(clockTimer);
	clockTimer = 0;
};

const sessionClocks = () => ({
	tokenExpiresAt: tokenExpiryMs(readClaims(authStore.token).exp),
	lastTouchAt,
});

const leaveForLogin = (message) => {
	if (leaving) return;
	if (!authStore.token && !authToken.get()) return;
	leaving = true;
	clearClock();
	const admin = isAdminRoute.value;
	const redirect = route.fullPath;
	const widget = isWidgetRoute.value;
	authStore.signInNotice = sessionExpiredMessage(message);
	// Drop the local session first so a slow logout cannot leave the console on screen.
	const ending = authStore.logout();
	if (!widget && route.path !== Routes.LOGIN) {
		router.replace({ path: Routes.LOGIN, query: admin ? { redirect } : {} }).catch(() => undefined);
	}
	Promise.resolve(ending).finally(() => {
		leaving = false;
	});
};

const checkSession = () => {
	clearClock();
	if (!authStore.token) return;
	const clocks = sessionClocks();
	const reason = sessionEndReason(Date.now(), clocks);
	if (reason === "idle") {
		leaveForLogin(IDLE_EXPIRED_MESSAGE);
		return;
	}
	if (reason === "token") {
		leaveForLogin();
		return;
	}
	const wait = sessionWaitMs(Date.now(), clocks);
	clockTimer = window.setTimeout(checkSession, Math.max(wait, 250));
};

const onSessionTouched = () => {
	if (!authStore.token || leaving) return;
	lastTouchAt = Date.now();
	writeTouch(lastTouchAt);
	checkSession();
};

const onSessionExpired = (event) => {
	leaveForLogin(event?.detail?.message);
};

const onVisible = () => {
	if (document.visibilityState === "visible") checkSession();
};

watch(
	() => authStore.token,
	(token, previous) => {
		// A new sign-in starts a fresh five minutes. Reloading keeps the touch saved in this tab,
		// so a session that already ran out leaves before the next request.
		if (token && previous === null) {
			lastTouchAt = Date.now();
			writeTouch(lastTouchAt);
			leaving = false;
		}
		checkSession();
	},
	{ immediate: true },
);

const onStorage = (event) => {
	if (event.key !== "cpl_admin_token") return;
	if (!event.newValue) {
		const admin = isAdminRoute.value;
		const redirect = route.fullPath;
		clearClock();
		authStore.dropLocal();
		if (admin && route.path !== Routes.LOGIN) {
			router.replace({ path: Routes.LOGIN, query: { redirect } }).catch(() => undefined);
		}
		return;
	}
	authStore.token = event.newValue;
	authStore.profileLoaded = false;
	authStore.loadProfile({ force: true }).catch(() => undefined);
};

const onPermissionDenied = () => {
	authStore.loadProfile({ force: true }).catch(() => undefined);
};

let stopForegroundPush = () => undefined;

onMounted(() => {
	window.addEventListener("cpl:session-expired", onSessionExpired);
	window.addEventListener("cpl:session-touched", onSessionTouched);
	window.addEventListener("cpl:permission-denied", onPermissionDenied);
	window.addEventListener("storage", onStorage);
	document.addEventListener("visibilitychange", onVisible);
	stopForegroundPush = listenForForegroundPush(navigator.serviceWorker, (message) => notify.info(message));
	if (authStore.isAuthenticated) authStore.loadProfile().catch(() => undefined);
	if (!settingsStore.loaded) settingsStore.fetchSettings().catch(() => undefined);
});
onUnmounted(() => {
	stopStoreSync();
	stopForegroundPush();
	clearClock();
	window.removeEventListener("cpl:session-expired", onSessionExpired);
	window.removeEventListener("cpl:session-touched", onSessionTouched);
	window.removeEventListener("cpl:permission-denied", onPermissionDenied);
	window.removeEventListener("storage", onStorage);
	document.removeEventListener("visibilitychange", onVisible);
});
</script>

<style lang="scss">
#app-content {
	flex: 1 0 auto;
	width: 100%;
}
</style>
