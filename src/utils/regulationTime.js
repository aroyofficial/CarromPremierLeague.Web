// The home page used to say "fifteen-minute" no matter what Settings stored.
export function regulationMinuteLabel(minutes) {
	const value = Number(minutes);
	const count = Number.isFinite(value) && value > 0 ? value : 15;
	const text = Number.isInteger(count) ? String(count) : String(Math.round(count * 10) / 10);
	return `${text}-minute`;
}

// Rebuilds live match clock state from server timestamps (`started_at` / `extra_started_at`)
// so reloading or re-signing in picks up at the exact elapsed time and stops cleanly at regulation/extra time.
export function computeRestoredClock({
	startedAtMs,
	extraStartedAtMs = null,
	regulationSec = 900,
	extraSec = 300,
	isGoldenStrike = false,
	nowMs = Date.now(),
} = {}) {
	if (isGoldenStrike) {
		return {
			live: false,
			targetMs: 0,
			regulationTimeExhausted: false,
			extraTimeStarted: false,
			extraTimeExhausted: false,
			timerFrozenAtZero: true,
			enableFinishBtn: true,
			openGoldenStrike: true,
		};
	}

	const regSeconds = Math.max(1, Number(regulationSec) || 900);
	const extSeconds = Math.max(1, Number(extraSec) || 300);

	if (extraStartedAtMs != null && Number.isFinite(extraStartedAtMs)) {
		const extraEnd = extraStartedAtMs + extSeconds * 1000;
		const exhausted = extraEnd <= nowMs;
		return {
			live: true,
			targetMs: extraEnd,
			regulationTimeExhausted: true,
			extraTimeStarted: true,
			extraTimeExhausted: exhausted,
			timerFrozenAtZero: exhausted,
			enableFinishBtn: false,
			openGoldenStrike: false,
		};
	}

	const start = Number.isFinite(startedAtMs) ? startedAtMs : nowMs;
	const regulationEnd = start + regSeconds * 1000;
	const exhausted = regulationEnd <= nowMs;
	return {
		live: true,
		targetMs: regulationEnd,
		regulationTimeExhausted: exhausted,
		extraTimeStarted: false,
		extraTimeExhausted: false,
		timerFrozenAtZero: exhausted,
		enableFinishBtn: false,
		openGoldenStrike: false,
	};
}
