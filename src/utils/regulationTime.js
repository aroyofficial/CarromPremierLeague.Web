// The home page used to say "fifteen-minute" no matter what Settings stored.
export function regulationMinuteLabel(minutes) {
	const value = Number(minutes);
	const count = Number.isFinite(value) && value > 0 ? value : 15;
	const text = Number.isInteger(count) ? String(count) : String(Math.round(count * 10) / 10);
	return `${text}-minute`;
}
