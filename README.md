# SmartScale

An independent Android app for Cult Bluetooth body-composition scales.
No vendor account, no cloud, no network permission in the release build.

Built because the official Cult Connect app would not install on this phone.

---

## What it actually does

SmartScale connects to the scale over Bluetooth Low Energy, decodes its vendor
frames, stores every reading in a local SQLite database, and shows trends.

The design rule the whole app is built around:

> **A number is never shown without saying where it came from.**

Every metric carries one of four badges:

| Badge | Meaning |
| --- | --- |
| `MEASURED` | The scale transmitted this over Bluetooth |
| `CALCULATED` | Exact arithmetic on measured values (BMI, standard weight) |
| `ESTIMATED` | A published regression equation, with real error bars |
| `UNAVAILABLE` | The hardware cannot supply it and no open equation exists |

The scale sends exactly **three** physical quantities: weight, whole-body
bioimpedance, and heart rate. Everything else — in this app and in the
manufacturer's — is computed on the phone. SmartScale says so on every card.

---

## The 15 advertised parameters, honestly

| # | Parameter | Status | How |
| --- | --- | --- | --- |
| 1 | Weight | **Measured** | uint16 LE ÷ 100, kg |
| 2 | Heart rate | **Measured** | Byte 1, body-analysis phase only. Blank when the scale sends nothing — never invented |
| 3 | BMI | **Calculated** | weight ÷ height² |
| 4 | Body fat % | **Estimated** | Deurenberg 1991, SE ≈ 4.1 pp |
| 5 | Muscle mass | **Estimated** | Janssen 2000, SE ≈ 2.7 kg — *the one metric that uses the measured impedance* |
| 6 | Body type | **Calculated** | 9-way BMI × body-fat label |
| 7 | Visceral fat | **Unavailable** | No published equation for foot-to-foot impedance |
| 8 | Bone mass | **Unavailable** | Needs DXA or a proprietary vendor model |
| 9 | BMR | **Estimated** | Mifflin-St Jeor 1990 |
| 10 | Protein % | **Unavailable** | Requires bone mineral content |
| 11 | Obesity level | **Calculated** | Deviation from standard weight |
| 12 | Subcutaneous fat % | **Unavailable** | Needs imaging to separate from visceral |
| 13 | Lean body mass | **Estimated** | weight − estimated fat mass |
| 14 | Body water % | **Estimated** | Watson 1980 |
| 15 | Standard weight | **Calculated** | Weight at BMI 22 |

Plus bioimpedance (Ω) and fat mass, both surfaced in the app.

**Four parameters are shown as unavailable rather than filled in.** Other apps
print a number anyway. The hardware does not provide one, and a fabricated
body-fat compartment is worse than an honest blank.

### The equations

```
Body fat %   BF% = 1.20·BMI + 0.23·age − 10.8·sex − 5.4            (sex: M=1, F=0)
             Deurenberg P, Weststrate JA, Seidell JC. Br J Nutr. 1991;65(2):105-114.

Muscle mass  SMM = 0.401·(height_cm²/R) + 3.825·sex − 0.071·age + 5.102
             Janssen I, Heymsfield SB, Baumgartner RN, Ross R. J Appl Physiol. 2000;89(2):465-471.

Body water   M: TBW = 2.447 − 0.09516·age + 0.1074·height + 0.3362·weight
             F: TBW = −2.097 + 0.1069·height + 0.2466·weight
             Watson PE, Watson ID, Batt RD. Am J Clin Nutr. 1980;33(1):27-39.

BMR          M: 10·kg + 6.25·cm − 5·age + 5
             F: 10·kg + 6.25·cm − 5·age − 161
             Mifflin MD, St Jeor ST, et al. Am J Clin Nutr. 1990;51(2):241-247.
```

Only raw device values and a profile snapshot are stored. Estimates are
recomputed on read, so improving an equation improves your whole history.

> **Not a medical device.** Fitness estimates only. Nothing here diagnoses,
> treats or monitors any condition.

---

## Features

- **Bluetooth** — scan, connect, GATT discovery, notification subscription,
  disconnect detection, exponential-backoff reconnect, live connection status.
- **Bluetooth Debug screen** — full GATT table with characteristic properties,
  raw hex frames, decoded values, filterable connection log, shareable export,
  and a **raw capture mode** that subscribes to every notifiable characteristic
  for investigating an unknown scale.
- **Adapter architecture** — one file per scale protocol. Ships with the Cult
  vendor adapter, a Bluetooth SIG Weight Scale / Body Composition adapter, and
  the capture adapter.
- **Measurement flow** — permission → connect → live weight → stability lock →
  body analysis → save. Success is never shown before real data arrives.
- **History** — SQLite, search, date filters, compare two readings side by
  side, delete, CSV export to Downloads via a purpose-built Kotlin module.
- **Manual entry** — type in a weigh-in from elsewhere. Stored with a `manual`
  flag, badged in the UI and labelled "Manual entry" in exports, so it can
  never be mistaken for something the scale sent.
- **Analytics** — weight, BMI, body fat, muscle and water trends over
  7/30/90/all days, weekly and monthly buckets, least-squares rate per week,
  goal progress with a projected finish.
- **Profiles** — multiple users, each with its own history. Readings keep the
  profile snapshot that applied when they were taken.
- **Themes** — refined dark default, light theme, or follow system.

---

## Tech

React Native 0.83 · TypeScript (strict, `tsc` clean) · react-native-ble-plx ·
Zustand · op-sqlite · React Navigation · react-native-svg · Reanimated ·
one Kotlin native module.

Charts are hand-drawn with `react-native-svg` rather than pulled from a chart
library, so the curves match the design system and the app carries one fewer
native dependency.

```
src/
  components/   reusable UI, incl. hand-rolled LineChart, Sparkline, RingProgress
  screens/      17 screens
  navigation/   native-stack + custom tab bar
  services/
    bluetooth/  BleService (transport) + adapters/ (one file per protocol)
    database/   op-sqlite, migrations, repositories
    analytics/  body-composition equations, trends, CSV
    export/     native file-save bridge
  store/        Zustand: settings, profile, measurements, BLE
  types/  utils/  constants/  theme/
```

BLE transport, protocol decoding, estimation, persistence and UI are strictly
separated. `BleService` handles bytes and knows no vendor; adapters decode
bytes and touch no UI; `bodyComposition.ts` is pure functions over a stored
measurement.

---

## Install

Grab `app-release.apk`, copy it to the phone, allow installs from your file
manager, tap it. Full instructions and the build-from-source route are in
[docs/BUILD.md](docs/BUILD.md).

**Permissions requested:** `BLUETOOTH_SCAN` (with `neverForLocation`) and
`BLUETOOTH_CONNECT` on Android 12+; the legacy Bluetooth permissions plus
`ACCESS_FINE_LOCATION` on Android 11 and older, where a BLE scan still counts
as location inference. The release APK declares **no `INTERNET` permission** —
it is confined to the debug variant for the Metro bundler.

---

## First measurement

1. Open the app, complete onboarding (age, sex and height are equation inputs,
   not optional decoration).
2. **Connect** → step on the scale to wake it. These scales advertise for only
   a few seconds after they sense weight.
3. Pick the device. "All devices" is the default because the Cult scale does
   not reliably advertise its service UUID.
4. **Measure** → stand still, barefoot, feet covering all four electrodes.
   Socks block the impedance reading and you will get weight only.

If the scale never appears, open **Bluetooth Debug → Raw capture connect** and
share the log — see [docs/BLE-PROTOCOL.md](docs/BLE-PROTOCOL.md) §8.

---

## Protocol

Reverse-engineered by others, cross-checked across four independent projects
before being implemented here. Service `FFF0`, notify `FFF4`, 11-byte `0xCF`
frames with an XOR checksum. Byte 2 is deliberately left undecoded because the
sources disagree about it.

Full write-up, including what is still unknown and what the sources conflict
on: **[docs/BLE-PROTOCOL.md](docs/BLE-PROTOCOL.md)**.

---

## Privacy

No servers, no analytics, no account, no network permission in release. Data
lives in `smartscale.db` in the app's private storage and is excluded from
cloud backup and device transfer. Uninstalling deletes everything. The only
data that leaves the phone is a CSV you export yourself.
