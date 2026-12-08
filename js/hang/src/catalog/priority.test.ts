import { expect, test } from "bun:test";
import { PRIORITY } from "./priority.ts";

// Cloudflare's relay never resumes a group that a higher-priority one preempts on a congested link, and the
// catalog goes out every second: above audio, it cost half a second of sound each time.
test("the catalog is sent under audio and over video", () => {
	expect(PRIORITY.catalog).toBeLessThan(PRIORITY.audio);
	expect(PRIORITY.catalog).toBeGreaterThan(PRIORITY.video);
	expect(PRIORITY.audio).toBeGreaterThan(PRIORITY.video);
});
