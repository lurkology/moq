// A new output underruns while it starts, which says nothing about its buffer.
const STARTUP = 3;
// Trouble found on this many checks, within this many seconds of playback, is an output that keeps running dry.
const CHECKS = 3;
const WINDOW = 30;
// The output's clock losing this many ms between two checks is a hole. One is a device period long, 10 ms or so,
// while a healthy clock wanders half of this.
const LOST = 8;

/**
 * Tells when an audio output keeps running dry, which a deeper device buffer cures.
 *
 * A device buffer covers the audio thread being held up for about as long as it is deep. Held up for longer, the
 * output plays a hole, and often its clock falls behind the wall clock by one. The ring sees none of that, since it
 * was never asked for the samples. There are two witnesses, and each misses holes the other sees: the underruns the
 * browser counts (`AudioContext.playbackStats`), and the time the output's clock has lost.
 *
 * One hold-up counts as several underruns and a lone one isn't worth the latency, so it takes trouble on several
 * checks, a second or so apart, to say so.
 */
export class Underruns {
	// What the last check was given.
	#counted: number | undefined;
	#lost: number | undefined;
	#latency: number | undefined;
	// When a check found trouble, in seconds played.
	#troubled: number[] = [];

	/**
	 * Check an output `played` seconds into its playback, given the underruns counted so far and how many ms its
	 * clock has `lost` against the wall clock, if it can say. Reports whether it has now run dry often enough to need
	 * a deeper buffer, and starts over once it has. That clock is the speaker's, which also falls behind when the
	 * output's `latency`, in ms, grows: time lost to that is no hole.
	 */
	check(played: number, counted: number, lost: number | undefined, latency = 0): boolean {
		const underran = this.#counted !== undefined && counted > this.#counted;
		const since = this.#lost === undefined || lost === undefined ? 0 : lost - this.#lost;
		// The latency's own report scatters by a period or two, so it has to leave most of the loss unexplained.
		const unexplained = since - (latency - (this.#latency ?? latency));
		const slipped = since > LOST && unexplained > Math.max(LOST, since / 2);
		this.#counted = counted;
		if (lost !== undefined) {
			this.#lost = lost;
			this.#latency = latency;
		}
		if (played < STARTUP || !(underran || slipped)) return false;

		this.#troubled = this.#troubled.filter((at) => played - at < WINDOW);
		this.#troubled.push(played);
		if (this.#troubled.length < CHECKS) return false;
		this.#troubled = [];
		return true;
	}
}
