// A fragmented MP4 muxer for one video track, for feeding frames to Media Source Extensions.

/** Timestamps and durations are in microseconds, like WebCodecs'. */
export const TIMESCALE = 1_000_000;

type Bytes = Uint8Array | number[];

function concat(parts: Bytes[]): Uint8Array {
	let size = 0;
	for (const part of parts) size += part.length;
	const out = new Uint8Array(size);
	let offset = 0;
	for (const part of parts) {
		out.set(part, offset);
		offset += part.length;
	}
	return out;
}

const u16 = (value: number) => [(value >> 8) & 255, value & 255];
const u32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
const u64 = (value: number) => [...u32(Math.floor(value / 2 ** 32)), ...u32(value >>> 0)];
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));
const zeros = (count: number) => new Array<number>(count).fill(0);

function box(type: string, ...children: Bytes[]): Uint8Array {
	const body = concat(children);
	return concat([u32(body.length + 8), ascii(type), body]);
}

function full(type: string, version: number, flags: number, ...children: Bytes[]): Uint8Array {
	return box(type, [version, ...u32(flags).slice(1)], ...children);
}

const MATRIX = [...u32(0x10000), ...zeros(12), ...u32(0x10000), ...zeros(12), ...u32(0x40000000)];

/** What a sample entry needs: `avc1` with an avcC, or `av01` with an av1C. */
export type Entry = { type: "avc1" | "av01"; config: Uint8Array; width: number; height: number };

export function initSegment({ type, config, width, height }: Entry): Uint8Array {
	const entry = box(
		type,
		[...zeros(6), ...u16(1)],
		zeros(16),
		[...u16(width), ...u16(height), ...u32(0x480000), ...u32(0x480000), ...u32(0), ...u16(1)],
		zeros(32),
		[...u16(0x18), 0xff, 0xff],
		box(type === "avc1" ? "avcC" : "av1C", config),
	);
	return concat([
		box("ftyp", ascii("iso5"), u32(0), ascii("iso5iso6mp41")),
		box(
			"moov",
			full(
				"mvhd",
				0,
				0,
				u32(0),
				u32(0),
				u32(TIMESCALE),
				u32(0),
				u32(0x10000),
				u16(0x100),
				zeros(10),
				MATRIX,
				zeros(24),
				u32(2),
			),
			box(
				"trak",
				full(
					"tkhd",
					0,
					3,
					u32(0),
					u32(0),
					u32(1),
					u32(0),
					u32(0),
					zeros(8),
					zeros(8),
					MATRIX,
					u32(width << 16),
					u32(height << 16),
				),
				box(
					"mdia",
					full("mdhd", 0, 0, u32(0), u32(0), u32(TIMESCALE), u32(0), u16(0x55c4), u16(0)),
					full("hdlr", 0, 0, u32(0), ascii("vide"), zeros(12), ascii("video\0")),
					box(
						"minf",
						full("vmhd", 0, 1, zeros(8)),
						box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
						box(
							"stbl",
							full("stsd", 0, 0, u32(1), entry),
							full("stts", 0, 0, u32(0)),
							full("stsc", 0, 0, u32(0)),
							full("stsz", 0, 0, u32(0), u32(0)),
							full("stco", 0, 0, u32(0)),
						),
					),
				),
			),
			box("mvex", full("trex", 0, 0, u32(1), u32(1), u32(0), u32(0), u32(0))),
		),
	]);
}

export type Sample = {
	data: Uint8Array;
	keyframe: boolean;
	/** Decode time, which only ever grows. */
	dts: number;
	/** Presentation time, which a B-frame puts before its decode time. */
	pts: number;
	duration: number;
};

/** One fragment of `samples`, which follow one another in decode order. */
export function fragment(sequence: number, samples: Sample[]): Uint8Array {
	const moof = (offset: number) =>
		box(
			"moof",
			full("mfhd", 0, 0, u32(sequence)),
			box(
				"traf",
				// default-base-is-moof
				full("tfhd", 0, 0x020000, u32(1)),
				full("tfdt", 1, 0, u64(samples[0].dts)),
				// data offset, and each sample's duration, size, flags and (signed, in version 1) composition offset
				full(
					"trun",
					1,
					0x000f01,
					u32(samples.length),
					u32(offset),
					...samples.map((sample) => [
						...u32(sample.duration),
						...u32(sample.data.length),
						...u32(sample.keyframe ? 0x02000000 : 0x01010000),
						...u32(sample.pts - sample.dts),
					]),
				),
			),
		);
	const size = moof(0).length;
	return concat([moof(size + 8), box("mdat", ...samples.map((sample) => sample.data))]);
}

/** The NAL units of an Annex B access unit, without their start codes. */
function nalUnits(data: Uint8Array): Uint8Array[] {
	const units: Uint8Array[] = [];
	let start = -1;
	let i = 0;
	while (i + 2 < data.length) {
		if (data[i] === 0 && data[i + 1] === 0 && (data[i + 2] === 1 || (data[i + 2] === 0 && data[i + 3] === 1))) {
			if (start >= 0) units.push(data.subarray(start, i));
			i += data[i + 2] === 1 ? 3 : 4;
			start = i;
		} else {
			i++;
		}
	}
	if (start >= 0) units.push(data.subarray(start));
	return units;
}

/**
 * An Annex B H.264 access unit as an MP4 sample (each NAL unit behind its length), and the avcC its parameter sets
 * make, when it carries them.
 */
export function avcSample(data: Uint8Array): { sample: Uint8Array; config?: Uint8Array } {
	const units = nalUnits(data);
	const parts: Bytes[] = [];
	const sps: Uint8Array[] = [];
	const pps: Uint8Array[] = [];
	for (const unit of units) {
		if (unit.length === 0) continue;
		const type = unit[0] & 31;
		if (type === 7) sps.push(unit);
		else if (type === 8) pps.push(unit);
		// The delimiter says nothing a sample needs, and parameter sets live in the avcC.
		if (type === 7 || type === 8 || type === 9) continue;
		parts.push(u32(unit.length), unit);
	}
	const sample = concat(parts);
	if (sps.length === 0 || pps.length === 0 || sps[0].length < 4) return { sample };
	const config = concat([
		[1, sps[0][1], sps[0][2], sps[0][3], 0xff, 0xe0 | sps.length],
		...sps.flatMap((unit) => [u16(unit.length), unit]),
		[pps.length],
		...pps.flatMap((unit) => [u16(unit.length), unit]),
		// The high profiles add the chroma format and bit depths: 4:2:0 at 8 bits, which is all that's streamed.
		[100, 110, 122, 144].includes(sps[0][1]) ? [0xfd, 0xf8, 0xf8, 0] : [],
	]);
	return { sample, config };
}

/** The sequence header OBU of an AV1 temporal unit of sized OBUs, when it has one. */
function sequenceHeader(data: Uint8Array): Uint8Array | undefined {
	let offset = 0;
	while (offset < data.length) {
		const header = data[offset];
		const type = (header >> 3) & 15;
		if (!((header >> 1) & 1)) return undefined;
		let at = offset + 1 + ((header >> 2) & 1);
		let size = 0;
		for (let shift = 0; at < data.length; shift += 7) {
			const byte = data[at++];
			size |= (byte & 127) << shift;
			if (!(byte & 128)) break;
		}
		if (type === 1) return data.subarray(offset, at + size);
		offset = at + size;
	}
	return undefined;
}

/** The av1C for a codec string (`av01.P.LLT.DD[.M.CCC]`) and the keyframe that starts the stream. */
export function av1Config(codec: string, keyframe: Uint8Array): Uint8Array {
	const [, profile = "0", level = "08M", depth = "08", mono = "0", chroma = "110"] = codec.split(".");
	const bits = Number.parseInt(depth, 10);
	const flags =
		(level.endsWith("H") ? 0x80 : 0) |
		(bits > 8 ? 0x40 : 0) |
		(bits === 12 ? 0x20 : 0) |
		(mono === "1" ? 0x10 : 0) |
		(chroma[0] === "1" ? 0x08 : 0) |
		(chroma[1] === "1" ? 0x04 : 0) |
		(Number.parseInt(chroma[2] ?? "0", 10) & 3);
	const head = [0x81, ((Number.parseInt(profile, 10) & 7) << 5) | (Number.parseInt(level, 10) & 31), flags, 0];
	return concat([head, sequenceHeader(keyframe) ?? []]);
}
