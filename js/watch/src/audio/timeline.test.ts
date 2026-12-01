import { describe, expect, it } from "bun:test";
import { CONCEAL_MAX, Timeline } from "./timeline";

const FRAME = 20_000;
const AAC = 21_333;

describe("timeline", () => {
	it("decodes contiguous opus straight on", () => {
		const timeline = new Timeline();
		expect(timeline.next(0, FRAME, undefined)).toEqual({ restart: false, conceal: 0, from: 0 });
		for (let i = 1; i < 100; i++) {
			expect(timeline.next(i * FRAME, FRAME, FRAME)).toEqual({ restart: false, conceal: 0, from: i * FRAME });
		}
	});

	it("decodes an opus packet stamped early straight on", () => {
		// Measured from a WHIP gateway: a 20 ms packet stamped 12 ms after the one before it.
		const timeline = new Timeline();
		timeline.next(0, FRAME, undefined);
		expect(timeline.next(12_000, FRAME, FRAME)).toEqual({ restart: false, conceal: 0, from: FRAME });
		// The decoder's count runs on from its own end, not from the early stamp.
		expect(timeline.next(32_000, FRAME, FRAME)).toEqual({ restart: false, conceal: 0, from: 2 * FRAME });
	});

	it("lets opus stamps that wobble cancel out", () => {
		// Steps as measured over four minutes, back and forward by a few ms at a time.
		const steps = [-7_300, 5_400, 5_600, -9_900, 6_900, -6_000, 5_500, -200];
		const timeline = new Timeline();
		let stamp = 0;
		timeline.next(stamp, FRAME, undefined);
		for (let i = 0; i < 4000; i++) {
			stamp += FRAME + (i % 50 === 0 ? steps[(i / 50) % steps.length] : 0);
			const { restart, conceal } = timeline.next(stamp, FRAME, FRAME);
			expect(restart).toBe(false);
			expect(conceal).toBe(0);
		}
	});

	it("starts over once opus stamps have drifted far behind the decoder's count", () => {
		// A sender whose audio clock runs fast: every packet is stamped a little short of a frame on.
		const timeline = new Timeline();
		let stamp = 0;
		timeline.next(stamp, FRAME, undefined);
		const restarts: number[] = [];
		for (let i = 1; i <= 1000; i++) {
			stamp += FRAME - 100;
			if (timeline.next(stamp, FRAME, FRAME).restart) restarts.push(i);
		}
		// 100 us a packet reaches the 40 ms it is allowed after 400 packets, and starts from there again.
		expect(restarts).toEqual([401, 802]);
	});

	it("conceals lost opus frames", () => {
		const timeline = new Timeline();
		timeline.next(0, FRAME, undefined);
		// One packet lost, then two.
		expect(timeline.next(2 * FRAME, FRAME, FRAME)).toEqual({ restart: false, conceal: 1, from: FRAME });
		expect(timeline.next(5 * FRAME, FRAME, FRAME)).toEqual({ restart: false, conceal: 2, from: 3 * FRAME });
		expect(timeline.next(6 * FRAME, FRAME, FRAME)).toEqual({ restart: false, conceal: 0, from: 6 * FRAME });
	});

	it("conceals a frame once opus stamps have crept half a frame ahead", () => {
		const timeline = new Timeline();
		let stamp = 0;
		timeline.next(stamp, FRAME, undefined);
		const concealed: number[] = [];
		for (let i = 1; i <= 8; i++) {
			stamp += FRAME + 3_000;
			concealed.push(timeline.next(stamp, FRAME, FRAME).conceal);
		}
		// 3 ms a packet: ahead by 12 ms at the fourth, then 8 ms behind, and ahead by 10 ms again six packets on.
		expect(concealed).toEqual([0, 0, 0, 1, 0, 0, 0, 0]);
	});

	it("starts over past an opus outage", () => {
		const timeline = new Timeline();
		timeline.next(0, FRAME, undefined);
		expect(timeline.next(FRAME + CONCEAL_MAX, FRAME, FRAME).restart).toBe(false);
		const outage = timeline.next(10_000_000, FRAME, FRAME);
		expect(outage).toEqual({ restart: true, conceal: 0, from: 8 * FRAME });
		// It starts from the packet past the outage.
		expect(timeline.next(10_000_000 + FRAME, FRAME, FRAME)).toEqual({
			restart: false,
			conceal: 0,
			from: 10_000_000 + FRAME,
		});
	});

	it("takes rounded aac timestamps as contiguous, however long they run", () => {
		// RTMP stamps in whole milliseconds, so a 21.33 ms frame lands 21 or 22 ms after the last.
		const timeline = new Timeline();
		let stamp = 0;
		timeline.next(stamp, AAC, undefined);
		for (let i = 1; i < 3000; i++) {
			stamp += i % 3 === 0 ? 22_000 : 21_000;
			expect(timeline.next(stamp, AAC, undefined).restart).toBe(false);
		}
	});

	it("starts over at any other aac gap, either way", () => {
		const timeline = new Timeline();
		timeline.next(0, AAC, undefined);
		expect(timeline.next(2 * AAC, AAC, undefined)).toEqual({ restart: true, conceal: 0, from: AAC });
		expect(timeline.next(3 * AAC - 6_000, AAC, undefined).restart).toBe(true);
	});

	it("takes the first packet after a reset where it is stamped", () => {
		const timeline = new Timeline();
		timeline.next(0, FRAME, undefined);
		timeline.reset();
		expect(timeline.next(5_000_000, FRAME, FRAME)).toEqual({ restart: false, conceal: 0, from: 5_000_000 });
	});
});
