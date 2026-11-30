/* @ts-self-types="./decode.d.ts" */
/**
 * MP4 decoding utilities for parsing fMP4 init and data segments.
 * Used by WebCodecs to extract raw frames from CMAF container.
 */
import { readAvc1, readHdlr, readHev1, readHvc1, readIsoBoxes, readMdat, readMdhd, readMfhd, readMp4a, readStsd, readTfdt, readTfhd, readTkhd, readTrex, readTrun, } from "@svta/cml-iso-bmff";
// Configure readers for specific box types we need to parse
const INIT_READERS = {
    avc1: readAvc1,
    avc3: readAvc1, // avc3 has same structure
    hvc1: readHvc1,
    hev1: readHev1,
    mp4a: readMp4a,
    stsd: readStsd,
    mdhd: readMdhd,
    hdlr: readHdlr,
    tkhd: readTkhd,
    trex: readTrex,
};
const DATA_READERS = {
    mfhd: readMfhd,
    tfhd: readTfhd,
    tfdt: readTfdt,
    trun: readTrun,
    mdat: readMdat,
};
/**
 * Recursively find a box by type in the box tree.
 * This is more reliable than the library's findIsoBox which may not traverse all children.
 */
function findBox(boxes, predicate) {
    for (const box of boxes) {
        if (predicate(box)) {
            return box;
        }
        // Recursively search children - boxes may have a 'boxes' property with children
        // biome-ignore lint/suspicious/noExplicitAny: ISO box structure varies
        const children = box.boxes;
        if (children && Array.isArray(children)) {
            const found = findBox(children, predicate);
            if (found)
                return found;
        }
    }
    return undefined;
}
// Helper to convert Uint8Array to ArrayBuffer for the library
function toArrayBuffer(data) {
    // Create a new ArrayBuffer and copy data to avoid SharedArrayBuffer issues
    const buffer = new ArrayBuffer(data.byteLength);
    new Uint8Array(buffer).set(data);
    return buffer;
}
// Type guard for finding boxes by type
function isBoxType(type) {
    return (box) => box.type === type;
}
/**
 * Parse an init segment (ftyp + moov) to extract codec description and timescale.
 *
 * @param init - The init segment data
 * @returns Parsed init segment information
 */
export function decodeInitSegment(init) {
    // Cast to ParsedIsoBox[] since the library's return type changes with readers
    const boxes = readIsoBoxes(toArrayBuffer(init), { readers: INIT_READERS });
    // Find moov > trak > mdia > mdhd for timescale
    const mdhd = findBox(boxes, isBoxType("mdhd"));
    if (!mdhd) {
        throw new Error("No mdhd box found in init segment");
    }
    // Find moov > trak > tkhd for track ID
    // biome-ignore lint/suspicious/noExplicitAny: ISO box traversal
    const tkhd = findBox(boxes, isBoxType("tkhd"));
    const trackId = tkhd?.trackId ?? 1;
    // Find moov > trak > mdia > hdlr for the track kind
    const hdlr = findBox(boxes, isBoxType("hdlr"));
    if (!hdlr) {
        throw new Error("No hdlr box found in init segment");
    }
    const kind = hdlr.handlerType === "soun" ? "audio" : hdlr.handlerType === "vide" ? "video" : undefined;
    if (!kind) {
        throw new Error(`Unsupported track handler: ${hdlr.handlerType}`);
    }
    // Find moov > trak > mdia > minf > stbl > stsd for sample description
    const stsd = findBox(boxes, isBoxType("stsd"));
    if (!stsd?.entries || stsd.entries.length === 0) {
        throw new Error("No stsd box found in init segment");
    }
    // Extract codec-specific description from the first sample entry
    const entry = stsd.entries[0];
    const description = extractDescription(entry);
    // Find moov > mvex > trex for this track to extract default sample values.
    // These are the bottom of the fallback chain when tfhd/trun don't specify them.
    const trex = findBox(boxes, (box) => box.type === "trex" && box.trackId === trackId);
    return {
        description,
        timescale: mdhd.timescale,
        trackId,
        kind,
        defaultSampleDuration: trex?.defaultSampleDuration ?? 0,
        defaultSampleSize: trex?.defaultSampleSize ?? 0,
        defaultSampleFlags: trex?.defaultSampleFlags ?? 0,
    };
}
/**
 * Extract codec-specific description from a sample entry.
 * The description is codec-specific: avcC for H.264, hvcC for H.265, esds for AAC, dOps for Opus.
 */
// biome-ignore lint/suspicious/noExplicitAny: ISO box types vary
function extractDescription(entry) {
    if (!entry.boxes || !Array.isArray(entry.boxes)) {
        return undefined;
    }
    // Look for codec config boxes in the sample entry
    for (const box of entry.boxes) {
        // Handle raw Uint8Array boxes (already serialized)
        if (box instanceof Uint8Array) {
            // Extract the payload without the box header (8 bytes: 4 size + 4 type)
            if (box.length > 8) {
                // Check if this looks like a codec config box by reading the type
                const typeBytes = String.fromCharCode(box[4], box[5], box[6], box[7]);
                if (typeBytes === "avcC" || typeBytes === "hvcC" || typeBytes === "dOps") {
                    return new Uint8Array(box.slice(8));
                }
                if (typeBytes === "esds") {
                    // esds payload has nested descriptors; extract the AudioSpecificConfig (tag 0x05).
                    return extractAudioSpecificConfig(new Uint8Array(box.slice(8)));
                }
            }
            continue;
        }
        // Check for known codec config box types
        const boxType = box.type;
        if (boxType === "avcC" || boxType === "hvcC" || boxType === "dOps") {
            if (box.view) {
                const view = box.view;
                const headerSize = 8;
                const payloadOffset = view.byteOffset + headerSize;
                const payloadLength = box.size - headerSize;
                return new Uint8Array(view.buffer, payloadOffset, payloadLength);
            }
            if (box.data instanceof Uint8Array) {
                return new Uint8Array(box.data);
            }
            if (box.raw instanceof Uint8Array) {
                return new Uint8Array(box.raw.slice(8));
            }
        }
        if (boxType === "esds") {
            let payload;
            if (box.view) {
                const view = box.view;
                const headerSize = 8;
                payload = new Uint8Array(view.buffer, view.byteOffset + headerSize, box.size - headerSize);
            }
            else if (box.data instanceof Uint8Array) {
                payload = new Uint8Array(box.data);
            }
            else if (box.raw instanceof Uint8Array) {
                payload = new Uint8Array(box.raw.slice(8));
            }
            if (payload)
                return extractAudioSpecificConfig(payload);
        }
    }
    return undefined;
}
/**
 * Extract AudioSpecificConfig from an esds box payload.
 * The esds contains nested descriptors: ES_Descriptor (0x03) → DecoderConfigDescriptor (0x04)
 * → DecoderSpecificInfo (0x05). The DecoderSpecificInfo payload is the AudioSpecificConfig
 * that AudioDecoder.configure() expects.
 */
function extractAudioSpecificConfig(esds) {
    // Skip version + flags (4 bytes)
    let offset = 4;
    // Scan for DecoderSpecificInfo tag (0x05)
    while (offset < esds.length) {
        const tag = esds[offset++];
        // Parse variable-length size (up to 4 bytes, high bit = continuation)
        let size = 0;
        for (let i = 0; i < 4 && offset < esds.length; i++) {
            const b = esds[offset++];
            size = (size << 7) | (b & 0x7f);
            if ((b & 0x80) === 0)
                break;
        }
        if (tag === 0x05) {
            // Found DecoderSpecificInfo — payload is the AudioSpecificConfig
            if (offset + size <= esds.length) {
                return new Uint8Array(esds.buffer, esds.byteOffset + offset, size);
            }
            return undefined;
        }
        // For container descriptors (0x03, 0x04), skip their fixed header fields
        // but continue scanning their children (don't skip the full size).
        if (tag === 0x03) {
            offset += 3; // ES_ID (2) + flags (1)
        }
        else if (tag === 0x04) {
            offset += 13; // objectTypeIndication (1) + streamType (1) + bufferSizeDB (3) + maxBitrate (4) + avgBitrate (4)
        }
        else {
            // Unknown tag — skip its payload entirely
            offset += size;
        }
    }
    return undefined;
}
/**
 * Extract just the base media decode time from a data segment (moof + mdat).
 * This is a lighter-weight function when you only need the timestamp.
 *
 * @param segment - The moof + mdat data
 * @param init - Parsed init segment (provides timescale)
 * @returns The base media decode time in microseconds
 */
export function decodeTimestamp(segment, init) {
    const boxes = readIsoBoxes(toArrayBuffer(segment), { readers: DATA_READERS });
    // Find moof > traf > tfdt for base media decode time
    const tfdt = findBox(boxes, isBoxType("tfdt"));
    const baseDecodeTime = tfdt?.baseMediaDecodeTime ?? 0;
    // Convert to microseconds
    return ((baseDecodeTime * 1_000_000) / init.timescale);
}
/**
 * Parse a data segment (moof + mdat) to extract raw samples.
 *
 * Sample duration/size/flags fall back through trun → tfhd → trex (init segment)
 * per ISO/IEC 14496-12 §8.8.7. The init segment's trex defaults are required for
 * fragments where the encoder only set them once in moov (e.g. gstreamer passthrough).
 *
 * @param segment - The moof + mdat data
 * @param init - Parsed init segment (provides timescale and trex defaults)
 * @returns Array of decoded samples
 */
export function decodeDataSegment(segment, init) {
    // Cast to ParsedIsoBox[] since the library's return type changes with readers
    const boxes = readIsoBoxes(toArrayBuffer(segment), { readers: DATA_READERS });
    // Find moof > traf > tfdt for base media decode time
    const tfdt = findBox(boxes, isBoxType("tfdt"));
    const baseDecodeTime = tfdt?.baseMediaDecodeTime ?? 0;
    // Find moof > traf > tfhd for default sample values, falling back to trex from the init segment.
    const tfhd = findBox(boxes, isBoxType("tfhd"));
    const defaultDuration = tfhd?.defaultSampleDuration ?? init.defaultSampleDuration;
    const defaultSize = tfhd?.defaultSampleSize ?? init.defaultSampleSize;
    const defaultFlags = tfhd?.defaultSampleFlags ?? init.defaultSampleFlags;
    // Find moof > traf > trun for sample info
    const trun = findBox(boxes, isBoxType("trun"));
    if (!trun) {
        throw new Error("No trun box found in data segment");
    }
    // Find mdat for sample data
    // biome-ignore lint/suspicious/noExplicitAny: mdat box type
    const mdat = findBox(boxes, isBoxType("mdat"));
    if (!mdat) {
        throw new Error("No mdat box found in data segment");
    }
    // mdat.data contains the raw sample data
    const mdatData = mdat.data;
    if (!mdatData) {
        throw new Error("No data in mdat box");
    }
    const samples = [];
    // trun.dataOffset is an offset from the base data offset (typically moof start) to the first sample.
    // For simple CMAF segments where moof is followed immediately by mdat, this equals moof.size + 8.
    // Since mdat.data is the mdat payload (excluding the 8-byte header), we need to compute the
    // offset within mdatData. For now, we assume samples start at the beginning of mdat.data
    // when dataOffset is not specified or when it points to the start of mdat payload.
    // TODO: For complex cases with base_data_offset in tfhd, this needs additional handling.
    let dataOffset = 0;
    let decodeTime = baseDecodeTime;
    for (let i = 0; i < trun.sampleCount; i++) {
        const sample = trun.samples[i] ?? {};
        const sampleSize = sample.sampleSize ?? defaultSize;
        const sampleDuration = sample.sampleDuration ?? defaultDuration;
        // Validate sample size - must be positive to produce valid data
        if (sampleSize <= 0) {
            throw new Error(`Invalid sample size ${sampleSize} for sample ${i} in trun`);
        }
        // Duration 0 is valid for single-sample CMAF fragments where duration
        // is implicit. Negative duration would indicate corrupt data.
        if (sampleDuration < 0) {
            throw new Error(`Invalid sample duration ${sampleDuration} for sample ${i} in trun`);
        }
        // Bounds check before slicing to prevent reading past mdat data
        if (dataOffset + sampleSize > mdatData.length) {
            throw new Error(`Sample ${i} would overflow mdat: offset=${dataOffset}, size=${sampleSize}, mdatLength=${mdatData.length}`);
        }
        const sampleFlags = i === 0 && trun.firstSampleFlags !== undefined
            ? trun.firstSampleFlags
            : (sample.sampleFlags ?? defaultFlags);
        const compositionOffset = sample.sampleCompositionTimeOffset ?? 0;
        // Extract sample data
        const data = new Uint8Array(mdatData.slice(dataOffset, dataOffset + sampleSize));
        dataOffset += sampleSize;
        // Calculate presentation timestamp in microseconds
        // PTS = (decode_time + composition_offset) * 1_000_000 / timescale
        const pts = decodeTime + compositionOffset;
        const timestamp = Math.round((pts * 1_000_000) / init.timescale);
        const duration = Math.round((sampleDuration * 1_000_000) / init.timescale);
        // Check if keyframe (sample_is_non_sync_sample flag is bit 16)
        // If flag is 0, treat as keyframe for safety. Audio never reports one: every
        // audio sample is a sync sample, and the group start is the consumer's to mark.
        const keyframe = init.kind === "video" && (sampleFlags === 0 || (sampleFlags & 0x00010000) === 0);
        samples.push({
            data,
            timestamp,
            keyframe,
            duration,
        });
        decodeTime += sampleDuration;
    }
    return samples;
}
//# sourceMappingURL=decode.js.map