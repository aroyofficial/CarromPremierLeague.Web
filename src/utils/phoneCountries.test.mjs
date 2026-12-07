import { test } from "node:test";
import assert from "node:assert/strict";
import { filterPhoneCountries, phoneCountryOptions } from "./phoneCountries.js";

const countries = [
	{ id: 1, name: "India", iso_code2: "IN", phone_code: "+91" },
	{ id: 2, name: "United States", iso_code2: "US", phone_code: "+1" },
	{ id: 3, name: "Canada", iso_code2: "CA", phone_code: "+1" },
	{ id: 4, name: "No code", iso_code2: "XX", phone_code: "" },
];

test("each country keeps its own row even when the dialling code is shared", () => {
	const options = phoneCountryOptions(countries);
	assert.deepEqual(
		options.map((country) => country.iso),
		["IN", "US", "CA"],
	);
	assert.equal(options[0].label, "India (+91)");
});

test("the list matches a country name or a dialling code, with or without +", () => {
	const options = phoneCountryOptions(countries);
	assert.deepEqual(filterPhoneCountries(options, "india").map((country) => country.iso), ["IN"]);
	assert.deepEqual(filterPhoneCountries(options, "91").map((country) => country.iso), ["IN"]);
	assert.deepEqual(filterPhoneCountries(options, "+91").map((country) => country.iso), ["IN"]);
	assert.deepEqual(filterPhoneCountries(options, "canada").map((country) => country.iso), ["CA"]);
	assert.deepEqual(filterPhoneCountries(options, "+1").map((country) => country.iso), ["US", "CA"]);
	assert.equal(filterPhoneCountries(options, "").length, 3);
});
