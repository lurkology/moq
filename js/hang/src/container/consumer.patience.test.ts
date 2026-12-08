import { expect, spyOn, test } from "bun:test";
import { Group, Time, Track, Varint } from "@moq/net";
import { Signal } from "@moq/signals";
import { Consumer } from "./consumer.ts";
import { Format } from "./legacy.ts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Group 0 delivers a frame and goes quiet without ending, while group 1 keeps arriving.
async function stuckFor(patience: number | undefined, wait: number): Promise<number> {
	const warn = spyOn(console, "warn").mockImplementation(() => {});
	const track = new Track.Producer("tone");
	const consumer = new Consumer(track.subscribe({ maxAge: Time.Milli(30_000) }), {
		format: new Format("data"),
		maxAge: new Signal(Time.Milli(30_000)),
		...(patience === undefined ? {} : { patience: new Signal(Time.Milli(patience)) }),
	});
	const frame = (timestamp: number) => ({ payload: Varint.encode(timestamp), timestamp: Time.Timestamp.now() });
	try {
		const first = new Group.Producer(0);
		first.writeFrame(frame(0));
		track.writeGroup(first);
		const second = new Group.Producer(1);
		second.writeFrame(frame(1000));
		track.writeGroup(second);
		expect((await consumer.next())?.group).toBe(0);
		const pending = consumer.next();
		for (let waited = 0; waited < wait; waited += 100) {
			await sleep(100);
			second.writeFrame(frame(1000 + waited + 100));
		}
		await sleep(50);
		const skips = warn.mock.calls.filter(([line]) => String(line).startsWith("skipping slow groups")).length;
		void pending.catch(() => {});
		return skips;
	} finally {
		consumer.close();
		track.close();
		warn.mockRestore();
	}
}

test("a quiet head group is skipped after half a second by default", async () => {
	expect(await stuckFor(undefined, 900)).toBe(1);
});

test("patience keeps a quiet head group past the default wait", async () => {
	expect(await stuckFor(1500, 900)).toBe(0);
});

test("patience runs out", async () => {
	expect(await stuckFor(800, 1300)).toBe(1);
});
