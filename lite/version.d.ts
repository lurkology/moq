export declare const Version: {
    readonly DRAFT_01: 4279086337;
    readonly DRAFT_02: 4279086338;
    readonly DRAFT_03: 4279086339;
    readonly DRAFT_04: 4279086340;
    readonly DRAFT_05: 4279086341;
    readonly DRAFT_06: 4279086342;
    readonly DRAFT_07: 4279086343;
};
export type Version = (typeof Version)[keyof typeof Version];
/**
 * Whether the PROBE message carries the RTT field.
 *
 * Added in lite-04. Lite-03 carries the bitrate alone, so a report with only an RTT to
 * give says nothing there and must not be sent.
 */
export declare function hasProbeRtt(version: Version): boolean;
export declare function hasSetupStream(version: Version): boolean;
export declare function hasDatagrams(version: Version): boolean;
/** Whether announce streams begin with ANNOUNCE_OK and omit the sender's origin from each hop chain. */
export declare function hasAnnounceOk(version: Version): boolean;
/** Whether the version can replace an advertisement in place rather than retracting and
 * re-announcing it. Added in lite-05 as a duplicate ANNOUNCE; lite-06 gave it a message of
 * its own (ANNOUNCE_UPDATE) and made the duplicate a violation. */
export declare function restartSupported(version: Version): boolean;
/** Whether announcements carry implicit announce ids: each `active` assigns the next
 * per-stream ordinal, and `ended`/`restart` reference that id instead of repeating the
 * path. Added in lite-06. */
export declare function hasAnnounceId(version: Version): boolean;
/** Whether ANNOUNCE_REQUEST carries the Exclude Hop field: the subscriber's own
 * Hop ID, which the publisher uses to skip announces whose hop chain already
 * passed through the subscriber. Present in lite-04 and lite-05 only.
 *
 * The receiver's own reflected-announce check drops those announces anyway (and
 * catches loops of any length, not just the two-hop case), so lite-06 drops the
 * field and keeps the check.
 *
 * Unlike the gates above, this lists the versions that *have* the field: it was
 * removed rather than added, so future versions default to not carrying it. */
export declare function hasExcludeHop(version: Version): boolean;
/** Whether announcements carry the route cost varints alongside the hop chain: the
 * warm and cold cost of pulling the broadcast via this route, accumulated per link.
 * Added in lite-06. Older versions carry neither, so a received route has no cost
 * at all and routing falls back to the hop-count tie-break. */
export declare function hasRouteCost(version: Version): boolean;
/** Whether SUBSCRIBE, SUBSCRIBE_UPDATE, FETCH, and GROUP carry frame indices alongside
 * their group sequences, so a subscription or fetch can start and end partway through a
 * group. Added in lite-06. Older versions only address whole groups, so a route change
 * has to wait for the next group before it can resume.
 *
 * SUBSCRIBE_OK is deliberately not in that list: the resolved start frame follows from
 * its group plus the subscriber's own request, so it needs no frame field. */
export declare function hasFrameBounds(version: Version): boolean;
/** Whether SUBSCRIBE, SUBSCRIBE_UPDATE, SUBSCRIBE_OK, and TRACK_INFO carry the retired
 * `Ordered` byte.
 *
 * The field is gone from the model: a publisher transmits newest-first within a track,
 * always. Deployed drafts still have the byte in their layout, so it is written as 0 and
 * ignored on read rather than shifting every field behind it. */
export declare function hasGroupOrder(version: Version): boolean;
/**
 * Whether SUBSCRIBE's `Group Start` is an absolute floor the publisher resolves a start
 * from: the raw minimum group sequence (default 0), with `Subscriber Max Age` as the only
 * gate on how far back delivery begins. Changed in lite-06.
 *
 * Older versions encode `Group Start` as the sequence + 1, with 0 meaning the latest
 * group, so an absent start there pins the cursor to the live edge instead of letting the
 * budget reach back.
 */
export declare function resolvesStart(version: Version): boolean;
/** Whether ANNOUNCE_REQUEST carries the hidden opt-in. Added in lite-07. */
export declare function hasHidden(version: Version): boolean;
/**
 * Whether SUBSCRIBE_END carries the subscription's group stream count, sent once every
 * counted stream is open, in place of SUBSCRIBE_DROP. Added in lite-07.
 */
export declare function hasStreamCount(version: Version): boolean;
/** Whether ANNOUNCE_START and ANNOUNCE_UPDATE may copy a path head or hop-chain tail from a live announcement. Added in lite-07. */
export declare function hasAnnounceCompression(version: Version): boolean;
export declare const ALPN = "moql";
export declare const ALPN_03 = "moq-lite-03";
export declare const ALPN_04 = "moq-lite-04";
export declare const ALPN_05 = "moq-lite-05";
export declare const ALPN_06 = "moq-lite-06";
export declare const ALPN_07_WIP = "moq-lite-07-wip";
export declare function versionName(v: Version): string;
//# sourceMappingURL=version.d.ts.map