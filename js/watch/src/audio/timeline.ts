/**
 * The longest missing stretch of Opus that is concealed, in microseconds: the decoder is handed a packet of its TOC
 * byte alone for each lost frame, which libopus plays as a lost one, continuing the sound, rather than the ring
 * playing a hole of silence. WHIP audio that a loss took and no resend brought back left such holes. A longer gap
 * is an outage, and plays as one.
 */
export const CONCEAL_MAX = 120_000;
// A stamp this far off where the previous packet ended is rounding, not a gap.
const GAP_SLACK = 5_000;
// How far an Opus decoder's count may run ahead of the stamps before it starts over: audio this late is where lip
// sync starts to show.
const AHEAD_MAX = 40_000;

/** What a decoder needs before its next packet: starting over, or this many lost frames concealed from `from`. */
export type Before = { restart: boolean; conceal: number; from: number };

/**
 * Follows where an audio decoder's output ends, against the stamps of the packets it is fed.
 *
 * Chrome stamps decoded audio by counting samples from the first packet after a reset, so a gap nothing fills leaves
 * everything after it stamped that much early, which starting over puts right. That start is heard, though, and
 * Opus stamps wobble: a WebRTC gateway that takes them from RTCP sender reports moves them several milliseconds
 * either way with each report, and drifts them steadily where the sender's audio and wall clocks differ. So Opus is
 * held to where the decoder's own count has reached. A wobble cancels out there and costs nothing, a lost frame is
 * concealed once the stamps are half a frame ahead, and only a drift that has added up starts the decoder over.
 *
 * Every other codec is held to the previous packet's stamp, where any gap is a lost frame nothing conceals.
 */
export class Timeline {
	// Where the decoder's output ends: by its own count for Opus, by the last packet's stamp otherwise.
	#end: number | undefined;

	/** Forget where the decoder was, for a packet that starts a new timeline. */
	reset(): void {
		this.#end = undefined;
	}

	/**
	 * Take the next packet, stamped `timestamp` and playing for `duration` if its codec says, all in microseconds.
	 * `frame` is the length of one frame of the Opus packet before it, and undefined for any other codec.
	 */
	next(timestamp: number, duration: number | undefined, frame: number | undefined): Before {
		const end = this.#end;
		const gap = end === undefined ? 0 : timestamp - end;
		const restart = frame === undefined ? Math.abs(gap) > GAP_SLACK : gap > CONCEAL_MAX || gap < -AHEAD_MAX;
		const conceal = restart || frame === undefined || gap < frame / 2 ? 0 : Math.floor((gap + frame / 2) / frame);

		if (duration === undefined) this.#end = undefined;
		else if (restart || end === undefined || frame === undefined) this.#end = timestamp + duration;
		else this.#end = end + conceal * frame + duration;
		return { restart, conceal, from: end ?? timestamp };
	}
}
