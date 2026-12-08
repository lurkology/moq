import { describe, expect, it, spyOn } from "bun:test";
import type * as Catalog from "@moq/hang/catalog";
import { Time } from "@moq/net";
import { Signal } from "@moq/signals";
import { playbackJitter } from "./audio/config";
import { type Delay, Sync } from "./sync";
import { renditionJitter } from "./video/playhead";

// Effects in @moq/signals flush on a microtask, so let pending updates drain before asserting.
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("delay and buffer", () => {
	it("keeps a fixed delay independent of rendition jitter", () => {
		const jobs: (() => void)[] = [];
		const microtasks = spyOn(globalThis, "queueMicrotask").mockImplementation((job) => {
			jobs.push(job);
		});
		const clock = spyOn(Time.Milli, "now").mockReturnValue(Time.Milli(1_000));
		const flushJobs = () => {
			for (let job = jobs.shift(); job; job = jobs.shift()) job();
		};
		let sync: Sync | undefined;
		try {
			for (const fixed of [0, 100, 250]) {
				const delay = new Signal<Delay>(Time.Milli(fixed));
				const rendition = new Signal<Time.Milli | undefined>(Time.Milli(234));
				sync = new Sync({ delay, buffer: Time.Milli(500) });
				const unregister = sync.register(rendition);
				flushJobs();
				sync.received(Time.Milli(500));
				expect(sync.out.delay.peek()).toBe(Time.Milli(fixed));
				expect(sync.out.maxAge.peek()).toBe(Time.Milli(fixed + 500));
				expect(sync.now()).toBe(Time.Milli(500 - fixed));

				// A growing publisher estimate must not move the fixed-delay playhead back.
				rendition.set(Time.Milli(42_000));
				flushJobs();
				expect(sync.out.delay.peek()).toBe(Time.Milli(fixed));
				expect(sync.now()).toBe(Time.Milli(500 - fixed));

				delay.set(Time.Milli(fixed + 50));
				flushJobs();
				expect(sync.out.delay.peek()).toBe(Time.Milli(fixed + 50));
				expect(sync.out.maxAge.peek()).toBe(Time.Milli(fixed + 550));

				unregister();
				flushJobs();
				expect(sync.out.delay.peek()).toBe(Time.Milli(fixed + 50));
				sync.close();
			}
		} finally {
			sync?.close();
			clock.mockRestore();
			microtasks.mockRestore();
		}
	});

	it("holds no lookahead by default", async () => {
		const sync = new Sync();
		await flush();
		expect(sync.out.buffered.peek()).toBe(false);
		sync.close();
	});

	it("caps maxAge at the delay when no buffer is configured", async () => {
		const sync = new Sync({ delay: 100 as Time.Milli });
		await flush();
		expect(sync.out.buffered.peek()).toBe(false);
		expect(sync.out.delay.peek()).toBe(100 as Time.Milli);
		expect(sync.out.maxAge.peek()).toBe(100 as Time.Milli);
		sync.close();
	});

	it("adds the buffer on top of the delay", async () => {
		// The buffer is measured from the live edge, so it does not swallow the delay: a frame may
		// sit `delay + buffer` ahead of the playhead before playback skips forward.
		const sync = new Sync({ delay: 100 as Time.Milli, buffer: 30_000 as Time.Milli });
		await flush();
		expect(sync.out.buffered.peek()).toBe(true);
		expect(sync.out.maxAge.peek()).toBe(30_100 as Time.Milli);
		sync.close();
	});

	it("stays unbuffered for a zero buffer", async () => {
		const sync = new Sync({ delay: 200 as Time.Milli, buffer: 0 as Time.Milli });
		await flush();
		expect(sync.out.buffered.peek()).toBe(false);
		expect(sync.out.maxAge.peek()).toBe(200 as Time.Milli);
		sync.close();
	});

	it("reacts to a buffer set after construction", async () => {
		const buffer = new Signal<Time.Milli>(0 as Time.Milli);
		const sync = new Sync({ delay: 100 as Time.Milli, buffer });
		await flush();
		expect(sync.out.buffered.peek()).toBe(false);

		buffer.set(30_000 as Time.Milli);
		await flush();
		expect(sync.out.buffered.peek()).toBe(true);
		expect(sync.out.maxAge.peek()).toBe(30_100 as Time.Milli);
		sync.close();
	});

	it("holds nothing when instant, whatever the buffer says", async () => {
		const sync = new Sync({ delay: "instant", buffer: 30_000 as Time.Milli });
		sync.register(new Signal(Time.Milli(42_000)));
		await flush();
		expect(sync.out.buffered.peek()).toBe(false);
		expect(sync.out.delay.peek()).toBe(0 as Time.Milli);
		expect(sync.out.maxAge.peek()).toBe(0 as Time.Milli);
		sync.close();
	});

	it("includes registered decoder jitter until the decoder unregisters", async () => {
		const media = new Signal<Time.Milli | undefined>(20 as Time.Milli);
		const sync = new Sync({ delay: "auto" });
		const unregister = sync.register(media);
		await flush();
		expect(sync.out.delay.peek()).toBe(120 as Time.Milli);

		media.set(80 as Time.Milli);
		await flush();
		expect(sync.out.delay.peek()).toBe(180 as Time.Milli);

		unregister();
		await flush();
		expect(sync.out.delay.peek()).toBe(100 as Time.Milli);
		sync.close();
	});

	it("holds the largest delay plus jitter among subscribed renditions", async () => {
		const audio = { codec: "opus", container: { kind: "legacy" }, sampleRate: 48000, numberOfChannels: 2 };
		const video = { codec: "avc1.640028", container: { kind: "legacy" }, jitter: 34, delay: 200 };
		const sync = new Sync({ delay: "auto" });
		sync.register(new Signal(playbackJitter(audio as Catalog.AudioConfig)));
		const unsubscribe = sync.register(new Signal(renditionJitter(video as Catalog.VideoConfig)));
		await flush();
		// 100 ms of network jitter over the video's 200 ms delay and 34 ms spread.
		expect(sync.out.delay.peek()).toBe(334 as Time.Milli);

		// Dropping the slow rendition lowers latency to the audio's own 20 ms frame and 3 ms quantum.
		unsubscribe();
		await flush();
		expect(sync.out.delay.peek()).toBe(123 as Time.Milli);
		sync.close();
	});

	it("unregisters duplicate jitter inputs independently", async () => {
		const media = new Signal<Time.Milli | undefined>(20 as Time.Milli);
		const sync = new Sync({ delay: "auto" });
		const unregisterFirst = sync.register(media);
		const unregisterSecond = sync.register(media);

		unregisterFirst();
		await flush();
		expect(sync.out.delay.peek()).toBe(120 as Time.Milli);

		unregisterSecond();
		await flush();
		expect(sync.out.delay.peek()).toBe(100 as Time.Milli);
		sync.close();
	});
});

describe("wait", () => {
	it("wakes a sleeping wait when the delay switches to instant", async () => {
		const delay = new Signal<Delay>(10_000 as Time.Milli);
		const sync = new Sync({ delay });
		await flush();
		sync.received(Time.Milli.now());

		let woke = false;
		const waiting = sync.wait(Time.Milli.now()).then(() => {
			woke = true;
		});
		await flush();
		expect(woke).toBe(false);

		delay.set("instant");
		await waiting;
		expect(woke).toBe(true);
		sync.close();
	});

	it("wakes a sleeping wait on reset", async () => {
		const sync = new Sync({ delay: 10_000 as Time.Milli });
		await flush();
		sync.received(Time.Milli.now());

		const waiting = sync.wait(Time.Milli.now());
		await flush();
		sync.reset();
		await waiting;
		sync.close();
	});
});

describe("patience", () => {
	it("leaves most of a fixed delay for a late group", async () => {
		const sync = new Sync({ delay: Time.Milli(4000) });
		await flush();
		expect(sync.out.patience.peek()).toBe(Time.Milli(3600));
		sync.close();
	});

	it("is nothing where the delay is under the margin", async () => {
		const sync = new Sync({ delay: Time.Milli(300) });
		await flush();
		expect(sync.out.patience.peek()).toBe(Time.Milli.zero);
		sync.close();
	});

	it("is nothing where nothing is caught up", async () => {
		for (const sync of [
			new Sync({ delay: "instant" }),
			new Sync({ delay: Time.Milli(4000), buffer: Time.Milli(500) }),
		]) {
			await flush();
			expect(sync.out.patience.peek()).toBe(Time.Milli.zero);
			sync.close();
		}
	});

	it("follows the adaptive delay", async () => {
		const sync = new Sync({ delay: "adaptive" });
		await flush();
		expect(sync.out.patience.peek()).toBe(Time.Milli(Math.max(0, sync.out.delay.peek() - 400)));
		sync.close();
	});
});

describe("missed", () => {
	it("raises the adaptive delay for sound that had to be skipped", async () => {
		let now = 100_000;
		const clock = spyOn(Time.Milli, "now").mockImplementation(() => Time.Milli(now));
		const sync = new Sync({ delay: "adaptive" });
		try {
			await flush();
			sync.received(Time.Milli(0), "audio");
			now += 10_000;
			const before = sync.out.delay.peek();
			for (let i = 0; i < 8; i++) {
				sync.missed(600);
				now += 1100;
			}
			await flush();
			expect(sync.out.delay.peek()).toBeGreaterThan(before);
		} finally {
			sync.close();
			clock.mockRestore();
		}
	});

	it("does nothing to a fixed delay", async () => {
		const sync = new Sync({ delay: Time.Milli(2000) });
		await flush();
		for (let i = 0; i < 8; i++) sync.missed(600);
		await flush();
		expect(sync.out.delay.peek()).toBe(Time.Milli(2000));
		sync.close();
	});
});
