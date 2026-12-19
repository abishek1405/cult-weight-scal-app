# Cult smart scale — BLE protocol

This is the protocol SmartScale implements, where each fact came from, and
which parts are still unknown. It is written so that a future reader can tell
the difference between *verified*, *assumed* and *guessed* — because the last
category does not appear in the code at all.

**The manufacturer has published nothing.** Everything below was established by
independent reverse-engineering projects. Before a byte offset was written into
`src/constants/protocol.ts` it had to agree across at least two of them, and
the sources that disagree are recorded here rather than quietly resolved.

---

## 1. Sources

| Project | What it is | What was read |
| --- | --- | --- |
| [`anshuman852/occult`](https://github.com/anshuman852/occult) | The upstream reverse-engineering effort both other clients credit | `README.md`, `research/cult_scale_protocol.md`, `js/ble/client.js`, `js/ble/parser.js`, `js/ble/uuids.js` |
| [`cmxau/opencult`](https://github.com/cmxau/opencult) | Web Bluetooth PWA for the CS-BF01 | `README.md`, `docs/ble-protocol.md`, `src/features/bluetooth/decoder.ts` |
| [`techman395/weightocult`](https://github.com/techman395/weightocult) | Android/Kotlin client | `README.md` protocol table |
| [`harik/kult-konnect`](https://github.com/harik/kult-konnect) | Capacitor app targeting the 8-electrode "Pro" | `docs/design.md` |

None of these is an official specification, and none was verified against
hardware by this project. Treat the whole document as well-corroborated field
notes, not a datasheet.

---

## 2. GATT profile

| Role | UUID | Notes |
| --- | --- | --- |
| Vendor service | `0000fff0-0000-1000-8000-00805f9b34fb` | All four sources agree |
| Measurement notifications | `0000fff4-0000-1000-8000-00805f9b34fb` | All four sources agree |
| Vendor command pipe | `0000fff1-0000-1000-8000-00805f9b34fb` | **Not used** — see §5 |
| Battery level | `0000180f` / `00002a19` | Listed by `occult`; not read by SmartScale |

`FFF0` is a generic UUID shipped on countless Chinese BLE modules, so its
presence alone does not identify a Cult scale. SmartScale scores a device on
*both* the advertised service and the advertised name, and only treats a match
on both as certain — see `cultScaleAdapter.match()`.

**Advertised name.** `occult`'s `uuids.js` filters on the prefixes `Cult` and
`CULT`. No source records an exact local name, and these scales often advertise
with no name at all. SmartScale therefore scans unfiltered by default and
matches in software; the "known scales only" filter in the scanner is opt-in
precisely because it can hide the device.

**Starting the stream.** Subscribing to `FFF4` is sufficient. `occult`'s working
client never writes to the scale, and `kult-konnect` states that enabling
notifications alone activates streaming.

---

## 3. The 0xCF measurement frame (11 bytes)

This is the frame SmartScale decodes. All four sources agree on every offset
except byte 2.

```
offset  size  field
------  ----  ----------------------------------------------------------------
  0      1    marker, always 0xCF
  1      1    heart rate, bpm — meaningful only in the body-analysis phase
  2      1    UNDECODED — see below
  3..4   2    weight,     uint16 little-endian, raw / 100 = kilograms
  5..6   2    impedance,  uint16 little-endian, ohms; 0 while still weighing
  7..8   2    reserved
  9      1    phase: 0x01 = live weighing, 0x00 = body analysis
 10      1    checksum: XOR of bytes 0..9
```

A frame is rejected outright if it is shorter than 11 bytes, if byte 0 is not
`0xCF`, or if the XOR check fails. Rejected frames are logged with their hex so
they show up in the Bluetooth Debug screen rather than disappearing.

Worked example from `opencult`'s doc:

```
CF 48 00 A4 1B 7C 01 00 00 00 xx
   ^^       ^^ ^^ ^^ ^^       ^^
   |        |     |           phase 0x00 → body analysis
   |        |     impedance 0x017C = 380 Ω
   |        weight 0x1BA4 = 7076 → 70.76 kg
   heart rate 0x48 = 72 bpm
```

### Byte 2 — deliberately ignored

| Source | Claim |
| --- | --- |
| `opencult` decoder | "Signal quality / counter (undecoded)" — never read |
| `occult` parser | "Unknown (rising counter / signal quality — not decoded)" — never read |
| `occult` research doc | bytes 1–2 are "NOT a reliable field" |
| `kult-konnect` | "Reserved" |
| `weightocult` README | "Flags — unit and status flags" |

Four sources decline to decode it; one asserts a meaning that no working
implementation supports. SmartScale reads byte 2 into the debug log and
**never acts on it**. In particular it does *not* treat it as a unit flag: no
source reads a unit from the frame, and every one divides by 100 for kilograms
unconditionally.

### Plausibility limits

The decoder discards values outside human ranges rather than feeding them to an
equation (`CULT_SESSION` in `src/constants/protocol.ts`):

- weight 2–300 kg
- impedance 100–1200 Ω (and 0 is explicitly "not measured yet")
- heart rate 30–220 bpm, body phase only

These bounds are SmartScale's own judgement, not something the protocol states.
They exist so a garbled frame cannot become a measurement.

---

## 4. Deciding a measurement is finished

Taken from `occult`'s `js/ble/client.js`, the only reference implementation with
working lock logic. `opencult` has none; `kult-konnect` describes a different
state machine for the Pro.

1. **Weight lock** — 3 consecutive identical non-zero weights.
2. **Complete (`stable`)** — after the lock, 4 consecutive identical body-phase
   heart rates *and* a non-null impedance.
3. **Complete (`timeout`)** — 30 s after the weight locks, whatever has arrived.
4. **Complete (`disconnect`)** — the scale drops the link after a weight lock.

Completion fires at most once per session. If the weight never locks, nothing is
saved — the measurement screen will not show success without data, by design.

---

## 5. The handshake that isn't

`occult`'s research doc lists three writes to `FFF1`:

```
FD 37 <unit> <group> 00 00 00 00 00 00 <xor>     unit: 00 = kg
F1 <year-BE> <month> <day> <hh> <mm> <ss>        scale ACKs F1 00
F2 00                                            scale ACKs F2 00
```

The same document reports that this handshake **did not change live behaviour**
and that the history read came back empty. The placeholder fields are never
given as concrete hex. `occult`'s shipped client writes nothing at all.

SmartScale therefore ships with `handshake: []` and
`CULT_HANDSHAKE_SUPPORTED = false`. Writing half-known bytes to a device's
command pipe is a good way to brick a setting; the adapter interface supports
handshakes, so adding one later is a one-line change if anyone confirms them.

---

## 6. The 8-electrode "Pro" — partially supported

`kult-konnect` documents two further frame types on the same characteristic.

**`0xBE`, 13 bytes, segmental impedance**

```
  0      1    marker 0xBE
  1      1    packet index (0x00 / 0x01)
  2..11  10   five uint16 LE impedance values
 12      1    XOR of bytes 0..11
```

Index order is right arm, left arm, whole body, right leg, left leg.

**Unresolved:** the design doc's table says the unit is ohms while its prose
says 0.1 Ω. SmartScale decodes these frames, logs the raw integers, and
**never feeds them to an estimate** until the scaling can be checked against
hardware.

**`0xDF`, 17 bytes** — layout not documented anywhere. Captured and logged as
an unrecognised marker; never interpreted.

---

## 7. What the scale does *not* send

Exactly three physical quantities cross the radio: **weight**, **whole-body
bioimpedance**, and **heart rate**. Everything else the box advertises —
body fat, muscle mass, visceral fat, bone mass, protein, water, BMR — is
computed by the app, in the official one as much as in this one.

`opencult`'s doc puts it plainly: *"Impedance is the only bioimpedance input.
All composition values are estimated from published formulas, not read from the
device."*

That is why SmartScale labels every value with its provenance, and why four
metrics are shown as unavailable instead of filled in. See
[`../README.md`](../README.md) for the equations and their error bars.

---

## 8. Adding another scale

The transport (`src/services/bluetooth/BleService.ts`) knows nothing about any
vendor. To support a new model, add one file to
`src/services/bluetooth/adapters/` exporting a `ScaleAdapter`, and list it in
`adapters/index.ts`. Nothing else changes.

The quickest route to a new protocol:

1. Scanner → connect to the device.
2. Bluetooth Debug → **Raw capture connect**. This subscribes to every
   notifiable characteristic and decodes nothing.
3. Step on the scale, then share the log. Each line carries the hex payload,
   and the capture adapter annotates any 16-bit little-endian field that lands
   in a plausible weight range, plus whether a trailing XOR checksum validates.
4. Write a decoder with those offsets, and a `match()` that scores the
   advertisement.

`StandardScaleAdapter` already implements the Bluetooth SIG Weight Scale
(`0x181D`) and Body Composition (`0x181B`) services, so a standards-compliant
scale needs no new code at all. Values arriving that way are reported by the
device and are labelled `measured`, not `estimated`.
