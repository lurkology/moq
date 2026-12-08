import { expect, test } from "bun:test";
import { JitterBuffer, MIN_DELAY } from "./jitter";

const WINDOW = 1100;

test("stalls alone raise the delay, with no punctual frame to close a window", () => {
	const jitter = new JitterBuffer();
	for (let i = 0; i < 6; i++) jitter.stalled(980, i * WINDOW);
	expect(jitter.delay).toBeGreaterThanOrEqual(1000);
});

test("one stall is not learned", () => {
	const jitter = new JitterBuffer();
	jitter.stalled(980, 0);
	for (let i = 1; i < 6; i++) jitter.add(0, i * WINDOW);
	expect(jitter.delay).toBe(MIN_DELAY);
});

test("an arrival later than a stall but inside the delay keeps the delay there", () => {
	const jitter = new JitterBuffer();
	let now = 0;
	for (let i = 0; i < 6; i++, now += WINDOW) jitter.stalled(980, now);
	const raised = jitter.delay;
	// 700 ms is past the 500 ms a stall starts at, and under what the delay covers by now.
	for (let i = 0; i < 60; i++, now += WINDOW) jitter.add(700, now);
	expect(jitter.delay).toBeLessThanOrEqual(raised);
	expect(jitter.delay).toBeGreaterThanOrEqual(700);
});

test("an arrival past both the stall limit and the delay is left to the stall path", () => {
	const jitter = new JitterBuffer();
	for (let i = 0; i < 20; i++) jitter.add(700, i * WINDOW);
	expect(jitter.delay).toBe(MIN_DELAY);
});

test("the delay climbs to four seconds and no further", () => {
	const jitter = new JitterBuffer();
	let now = 0;
	for (let i = 0; i < 12; i++, now += WINDOW) jitter.stalled(3900, now);
	expect(jitter.delay).toBeGreaterThan(2000);
	expect(jitter.delay).toBeLessThanOrEqual(4000);
	const before = jitter.delay;
	for (let i = 0; i < 4; i++, now += WINDOW) jitter.stalled(9000, now);
	expect(jitter.delay).toBeLessThanOrEqual(Math.max(before, 4000));
});

test("a shortfall is voted in past the delay it fell short of", () => {
	const jitter = new JitterBuffer();
	for (let i = 0; i < 6; i++) jitter.short(500, i * WINDOW);
	expect(jitter.delay).toBeGreaterThanOrEqual(MIN_DELAY + 400);
});
