import { describe, expect, it } from "bun:test";
import { Underruns } from "./underrun";

describe("underruns", () => {
	it("ignores an output that never underruns", () => {
		const underruns = new Underruns();
		// A healthy clock wanders a few ms either way, as measured on Linux.
		for (let played = 0; played < 120; played++)
			expect(underruns.check(played, 0, played % 2 ? 4 : -1)).toBe(false);
	});

	it("ignores the underruns of an output starting up", () => {
		// Measured on Windows: four underruns in the first second of a new context, then none.
		const underruns = new Underruns();
		expect(underruns.check(0.5, 2, 0)).toBe(false);
		expect(underruns.check(1.5, 4, 40)).toBe(false);
		for (let played = 2.5; played < 60; played++) expect(underruns.check(played, 4, 40)).toBe(false);
	});

	it("ignores one hold-up, however many underruns it counted as", () => {
		const underruns = new Underruns();
		expect(underruns.check(9, 0, 0)).toBe(false);
		expect(underruns.check(10, 6, 30)).toBe(false);
		for (let played = 11; played < 60; played++) expect(underruns.check(played, 6, 30)).toBe(false);
	});

	it("reports an output that underruns on three checks", () => {
		const underruns = new Underruns();
		expect(underruns.check(9, 0, 0)).toBe(false);
		expect(underruns.check(10, 3, 0)).toBe(false);
		expect(underruns.check(11, 3, 0)).toBe(false);
		expect(underruns.check(12, 6, 0)).toBe(false);
		expect(underruns.check(13, 6, 0)).toBe(false);
		expect(underruns.check(14, 9, 0)).toBe(true);
	});

	it("reports an output whose clock keeps losing time, though no underrun is counted", () => {
		// Measured on Windows at a 50 ms buffer: 24 ms lost to each hold-up, none of them counted.
		const underruns = new Underruns();
		expect(underruns.check(9, 0, 0)).toBe(false);
		expect(underruns.check(10, 0, 24)).toBe(false);
		expect(underruns.check(11, 0, 24)).toBe(false);
		expect(underruns.check(12, 0, 48)).toBe(false);
		expect(underruns.check(13, 0, 48)).toBe(false);
		expect(underruns.check(14, 0, 72)).toBe(true);
	});

	it("measures lost time across a check that couldn't say", () => {
		const underruns = new Underruns();
		expect(underruns.check(9, 0, 0)).toBe(false);
		expect(underruns.check(10, 0, undefined)).toBe(false);
		expect(underruns.check(11, 0, 20)).toBe(false);
		expect(underruns.check(12, 0, 40)).toBe(false);
		expect(underruns.check(13, 0, undefined)).toBe(false);
		expect(underruns.check(14, 0, 60)).toBe(true);
	});

	it("starts over once it has reported", () => {
		const underruns = new Underruns();
		underruns.check(9, 0, 0);
		underruns.check(10, 1, 0);
		underruns.check(11, 2, 0);
		expect(underruns.check(12, 3, 0)).toBe(true);
		expect(underruns.check(13, 4, 0)).toBe(false);
		expect(underruns.check(14, 5, 0)).toBe(false);
		expect(underruns.check(15, 6, 0)).toBe(true);
	});

	it("forgets trouble that is far apart", () => {
		const underruns = new Underruns();
		let counted = 0;
		underruns.check(9, counted, 0);
		// One every 20 s: never three within the window.
		for (let played = 10; played < 300; played += 20) {
			counted++;
			expect(underruns.check(played, counted, 0)).toBe(false);
		}
	});
});
