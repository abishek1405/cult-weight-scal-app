/**
 * Bluetooth protocol constants.
 *
 * NOTHING in this file is invented. Every UUID and byte offset is either
 * (a) a Bluetooth SIG assigned number, or
 * (b) cross-checked against at least two independent open-source
 *     reverse-engineering projects for the Cult scale.
 *
 * See docs/BLE-PROTOCOL.md for the full provenance table, the fields that are
 * still unknown, and the conflicts between sources.
 */

export const BT_BASE_SUFFIX = '-0000-1000-8000-00805f9b34fb';

/** Bluetooth SIG assigned numbers. */
export const SIG = {
  WEIGHT_SCALE_SERVICE: '0000181d' + BT_BASE_SUFFIX,
  WEIGHT_MEASUREMENT_CHAR: '00002a9d' + BT_BASE_SUFFIX,
  BODY_COMPOSITION_SERVICE: '0000181b' + BT_BASE_SUFFIX,
  BODY_COMPOSITION_MEASUREMENT_CHAR: '00002a9c' + BT_BASE_SUFFIX,
  BODY_COMPOSITION_FEATURE_CHAR: '00002a9b' + BT_BASE_SUFFIX,
  BATTERY_SERVICE: '0000180f' + BT_BASE_SUFFIX,
  BATTERY_LEVEL_CHAR: '00002a19' + BT_BASE_SUFFIX,
  DEVICE_INFO_SERVICE: '0000180a' + BT_BASE_SUFFIX,
  CURRENT_TIME_SERVICE: '00001805' + BT_BASE_SUFFIX,
} as const;

/**
 * Cult smart scale (CS-BF01 and siblings) vendor GATT profile.
 *
 * Confirmed identically by:
 *   - anshuman852/occult        (js/ble/uuids.js, research/cult_scale_protocol.md)
 *   - cmxau/opencult            (docs/ble-protocol.md)
 *   - techman395/weightocult    (README protocol table)
 *   - harik/kult-konnect        (docs/design.md, "Pro" 8-electrode model)
 */
export const CULT = {
  SERVICE: '0000fff0' + BT_BASE_SUFFIX,
  /** All measurement frames arrive here as notifications. */
  NOTIFY_CHAR: '0000fff4' + BT_BASE_SUFFIX,
  /**
   * Vendor "command pipe". occult documents three writes here (unit/date/history)
   * but reports they changed nothing observable, and its working client never
   * writes at all. We therefore do NOT write by default - see HANDSHAKE below.
   */
  WRITE_CHAR: '0000fff1' + BT_BASE_SUFFIX,
  /** Advertised name substrings, from occult's uuids.js NAME_PREFIXES. */
  NAME_PREFIXES: ['cult', 'cs-bf', 'csbf'],
} as const;

/** Frame leading bytes seen on the notify characteristic. */
export const CULT_FRAME = {
  /** 11-byte weight / body-analysis frame. Fully decoded. */
  COMPOSITION: 0xcf,
  /** 13-byte segmental impedance frame, 8-electrode "Pro" only. Partially decoded. */
  SEGMENTAL: 0xbe,
  /** 17-byte frame, "Pro" only. Layout UNKNOWN - captured, never interpreted. */
  UNKNOWN_DF: 0xdf,
} as const;

export const CULT_FRAME_LEN = {
  [CULT_FRAME.COMPOSITION]: 11,
  [CULT_FRAME.SEGMENTAL]: 13,
  [CULT_FRAME.UNKNOWN_DF]: 17,
} as const;

/**
 * Byte map of the 0xCF frame. Offsets agreed by all four projects.
 *
 *   0      0xCF            fixed marker
 *   1      heart rate      bpm, meaningful only in the body phase
 *   2      UNDECODED       occult + opencult + kult all decline to decode it;
 *                          weightocult alone calls it "unit/status flags" and
 *                          no source code supports that. We never read it.
 *   3..4   weight          uint16 LE, raw / 100 = kg
 *   5..6   impedance       uint16 LE, ohms, 0 while still weighing
 *   7..8   reserved
 *   9      phase           0x01 = live weighing, 0x00 = body analysis
 *   10     checksum        XOR of bytes 0..9
 */
export const CULT_CF = {
  OFF_MARKER: 0,
  OFF_HEART_RATE: 1,
  OFF_UNDECODED: 2,
  OFF_WEIGHT: 3,
  OFF_IMPEDANCE: 5,
  OFF_RESERVED: 7,
  OFF_PHASE: 9,
  OFF_CHECKSUM: 10,
  WEIGHT_DIVISOR: 100,
  PHASE_LIVE: 0x01,
  PHASE_BODY: 0x00,
} as const;

/**
 * 0xBE segmental impedance frame (8-electrode "Pro"), per kult-konnect design.md.
 *   0      0xBE
 *   1      packet index (0x00 / 0x01)
 *   2..11  five uint16 LE impedance values
 *   12     XOR of bytes 0..11
 *
 * KNOWN AMBIGUITY: design.md's table says ohms while its prose says 0.1 ohm.
 * We store the raw integer and surface it as raw, never feeding it to an
 * estimate, until it can be checked against hardware.
 */
export const CULT_BE = {
  OFF_MARKER: 0,
  OFF_PACKET_INDEX: 1,
  OFF_IMPEDANCES: 2,
  IMPEDANCE_COUNT: 5,
  OFF_CHECKSUM: 12,
  /** index -> body segment, per kult-konnect. Index 2 is the whole-body value. */
  SEGMENTS: ['rightArm', 'leftArm', 'wholeBody', 'rightLeg', 'leftLeg'] as const,
} as const;

/**
 * Measurement state machine thresholds, taken from occult's js/ble/client.js,
 * which is the only source with a working lock/complete implementation.
 */
export const CULT_SESSION = {
  WEIGHT_LOCK_FRAMES: 3,
  HR_LOCK_FRAMES: 4,
  MEASURE_TIMEOUT_MS: 30_000,
  /** Weights below this are treated as "nobody on the scale". */
  MIN_PLAUSIBLE_KG: 2,
  MAX_PLAUSIBLE_KG: 300,
  /** Impedance outside this range is almost certainly not a body reading. */
  MIN_PLAUSIBLE_OHM: 100,
  MAX_PLAUSIBLE_OHM: 1200,
  MIN_PLAUSIBLE_BPM: 30,
  MAX_PLAUSIBLE_BPM: 220,
} as const;

/**
 * occult's research doc lists three writes to 0xFFF1 but states plainly that
 * the handshake "did NOT change live behaviour". Its shipped client subscribes
 * and nothing more, and kult-konnect agrees that subscribing alone starts the
 * stream. We ship with no handshake and expose it as an opt-in experiment in
 * the debug screen rather than guessing at placeholder bytes we do not have.
 */
export const CULT_HANDSHAKE_SUPPORTED = false;
