// One row per country. The dialling code is not unique (+1 is shared), so the option value is the ISO code.
export function phoneCountryOptions(countries) {
	return (countries || [])
		.filter((country) => country && country.phone_code && country.iso_code2)
		.map((country) => ({
			iso: country.iso_code2,
			code: country.phone_code,
			name: country.name || "",
			label: `${country.name} (${country.phone_code})`,
		}));
}

// A name or ISO code matches as text. A dialling code matches as its own number, so "+1" finds
// the United States and Canada and does not also find India (+91).
export function filterPhoneCountries(options, query) {
	const text = String(query || "").trim().toLowerCase();
	if (!text) return options || [];
	const queryDigits = text.replace(/\D/g, "");
	return (options || []).filter((country) => {
		const name = String(country.name || "").toLowerCase();
		const iso = String(country.iso || "").toLowerCase();
		if (name.includes(text) || iso.includes(text)) return true;
		if (!queryDigits) return false;
		const codeDigits = String(country.code || "").replace(/\D/g, "");
		return codeDigits.startsWith(queryDigits);
	});
}
