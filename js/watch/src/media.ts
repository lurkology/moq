import type { Container } from "@moq/hang";
import type * as Moq from "@moq/net";
import { Error as NetError, type Time } from "@moq/net";
import { type Effect, type Getter, Signal } from "@moq/signals";

/**
 * Open a media subscription with its max age on the initial request and every update.
 *
 * @internal
 */
export function subscribeMedia(
	effect: Effect,
	props: {
		broadcast: Moq.Broadcast.Consumer;
		track: string;
		priority: number;
		maxAge: Getter<Time.Milli>;
	},
): Moq.Track.Subscriber | undefined {
	if (effect.get(props.broadcast.closed) !== undefined) return;
	const subscription = () => ({ priority: props.priority, maxAge: props.maxAge.peek() });
	const subscriber = props.broadcast.track(props.track).subscribe(subscription());
	effect.cleanup(() => subscriber.close());

	effect.run((inner) => {
		subscriber.update({ priority: props.priority, maxAge: inner.get(props.maxAge) });
	});

	return subscriber;
}

/**
 * Read the next media frame, or undefined once its subscription is over: reset, ended, or refused
 * (a relay answers a SUBSCRIBE it still holds a copy of with "duplicate subscription"). The caller
 * subscribes again through a {@link Retry}.
 *
 * @internal
 */
export async function nextMedia(consumer: Container.Consumer) {
	try {
		return await consumer.next();
	} catch (err) {
		// The session is gone, which the connection's own reconnect handles.
		if (err instanceof NetError.Session) throw err;
		if (err instanceof NetError.Stream) console.debug("media subscription ended", err);
		else console.warn("media subscription failed", err);
		return undefined;
	}
}

const RETRY_MIN = 250;
const RETRY_MAX = 4000;

/**
 * Subscribes a track again when its subscription ends on its own, backing off while it keeps
 * failing. Nothing else would: the effects only rerun for a new broadcast, track or config, so one
 * ended subscription left the picture frozen or the sound gone for good.
 *
 * @internal
 */
export class Retry {
	/** Read with `effect.get` in the effect that subscribes, so a retry reruns it. */
	readonly count = new Signal(0);
	#delay = RETRY_MIN;

	/** Media arrived, so the next failure retries quickly again. */
	ok(): void {
		this.#delay = RETRY_MIN;
	}

	/** Call when the read loop of `effect` has ended. Nothing happens if the effect is being torn down. */
	schedule(effect: Effect, label: string): void {
		if (effect.abort.aborted) return;
		const delay = this.#delay;
		this.#delay = Math.min(delay * 2, RETRY_MAX);
		console.debug(`${label}: subscription over, subscribing again in ${delay}ms`);
		effect.timer(() => this.count.update((n) => n + 1), delay);
	}
}
