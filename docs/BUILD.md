# Building and installing SmartScale

## 1. Install the APK (no build required)

The release APK is at:

```
android/app/build/outputs/apk/release/app-release.apk
```

Debug build, for development:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

**Onto the phone:**

1. Copy the APK across — USB, Google Drive, or email it to yourself.
2. Tap it in the phone's Files app.
3. Android will say the source isn't allowed. Tap **Settings** → enable
   **Allow from this source** → back → **Install**.
4. Play Protect may warn that the developer is unknown. That is expected for a
   self-signed app; choose **Install anyway**.

**Over USB with adb** (adb lives at `E:\android-dev\sdk\platform-tools\adb.exe`):

```powershell
adb install -r "android\app\build\outputs\apk\release\app-release.apk"
```

Use `adb install -r -d ...` if you are downgrading a version code.

> Debug and release are signed with different keys, so Android will not install
> one over the other. Uninstall first when switching between them.

---

## 2. Requirements to build from source

| Tool | Version used here | Location on this machine |
| --- | --- | --- |
| JDK | **Temurin 17** | `E:\android-dev\jdk17\jdk-17.0.21.1+2` |
| Android SDK | platform 36, build-tools 36.0.0 | `E:\android-dev\sdk` |
| NDK | 27.1.12297006 | `E:\android-dev\sdk\ndk\27.1.12297006` |
| CMake | 3.22.1 | installed via sdkmanager |
| Node | 20+ | system |

`android/local.properties` already points Gradle at the SDK:

```properties
sdk.dir=E\:\\android-dev\\sdk
```

It is machine-specific and git-ignored; recreate it on another machine.

### Build with JDK 17, not 21

React Native 0.83's Gradle plugin asks for a **Java 17 toolchain**. If Gradle
runs on JDK 21 it tries to download JDK 17 through the Foojay resolver, which
crashes on Gradle 9 with:

```
Class org.gradle.jvm.toolchain.JvmVendorSpec does not have member field 'IBM_SEMERU'
```

Two defences are in place:

- `JAVA_HOME` points at JDK 17, so the running JVM already satisfies the request.
- Gradle is told where the local JDKs are and that it must not auto-download.

Because those paths differ on every machine they are **not** committed. Put
them in your own `~/.gradle/gradle.properties` (on Windows,
`C:\Users\<you>\.gradle\gradle.properties`), which Gradle merges with the
project's:

```properties
org.gradle.java.installations.paths=E:\\android-dev\\jdk17\\jdk-17.0.21.1+2
org.gradle.java.installations.auto-download=false
```

The project's `android/gradle.properties` carries a comment pointing here.
`android/local.properties` (`sdk.dir=...`) is machine-local for the same
reason and is likewise gitignored -- create it after cloning.

### Why some dependencies are pinned below their latest version

`react-native-screens` and `@react-navigation/native-stack` are pinned to
releases contemporary with React Native 0.83. Newer `react-native-screens`
(4.2x+) ships a codegen spec that RN 0.83's codegen rejects outright:

```
Error: The first argument of method showColumn must be of type React.ElementRef<>
Execution failed for task ':react-native-screens:generateCodegenSchemaFromJavaScript'
```

RN 0.83 was chosen because it is closest to the last release of
`react-native-ble-plx`, which is the dependency the whole app rests on. If you
upgrade React Native, re-pin these two together with it.

---

## 3. Build

```powershell
cd "e:\Abi laboratory\cult wight scale\SmartScale"
npm install

$env:JAVA_HOME = 'E:\android-dev\jdk17\jdk-17.0.21.1+2'
$env:ANDROID_HOME = 'E:\android-dev\sdk'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

cd android
.\gradlew.bat assembleDebug      # debug APK
.\gradlew.bat assembleRelease    # release APK
```

On macOS or Linux use `./gradlew assembleRelease`.

The first build downloads Gradle, the Android Gradle Plugin and every
dependency, and compiles native code for four ABIs. Expect 10–25 minutes.
Later builds are far quicker.

Useful variants:

```powershell
.\gradlew.bat clean assembleRelease                        # from scratch
.\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a   # smaller, modern phones only
.\gradlew.bat installRelease                               # build and push to a connected device
```

Running against Metro during development:

```powershell
npm start            # terminal 1
npm run android      # terminal 2
```

---

## 4. Release signing

### What already exists

A 4096-bit RSA key valid for 30 years was generated for this project:

```
android/app/smartscale-release.keystore     the private key
android/keystore.properties                 its passwords
```

Both are listed in `android/.gitignore` and **must never be committed**. The
Gradle config reads `keystore.properties` at configure time; nothing sensitive
appears in any tracked file.

> **Back both files up now**, to a password manager or an encrypted archive.
> If you lose them you can never publish an update that installs over the
> current APK — Android will refuse it as a different app signature. There is
> no recovery path.

`keystore.properties` looks like this:

```properties
storeFile=app/smartscale-release.keystore
storePassword=<secret>
keyAlias=smartscale
keyPassword=<secret>
```

If the file is missing, `assembleRelease` still succeeds but falls back to the
debug key and prints a loud warning. Fine for sideloading onto your own phone;
not fine for distribution.

### Creating a new keystore

```powershell
cd "e:\Abi laboratory\cult wight scale\SmartScale\android\app"
& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v `
  -storetype PKCS12 `
  -keystore smartscale-release.keystore `
  -alias smartscale `
  -keyalg RSA -keysize 4096 -validity 10950
```

It prompts for a password and a distinguished name. Then write
`android/keystore.properties` with the four values above.

### Verify what you built

```powershell
$bt = "E:\android-dev\sdk\build-tools\36.0.0"
& "$bt\apksigner.bat" verify --print-certs "android\app\build\outputs\apk\release\app-release.apk"
& "$bt\aapt2.exe" dump badging "android\app\build\outputs\apk\release\app-release.apk" | Select-String "package|application-label|uses-permission"
```

Expect `package: name='com.smartscale.health' versionCode='2' versionName='1.0.1'`
and no `android.permission.INTERNET`.

---

## 5. App identity

| Setting | Value | Where |
| --- | --- | --- |
| App name | SmartScale | `android/app/src/main/res/values/strings.xml` |
| Application ID | `com.smartscale.health` | `android/app/build.gradle` |
| Version name | `1.0.1` | `android/app/build.gradle` |
| Version code | `1` | `android/app/build.gradle` |
| Min SDK | 24 (Android 7.0) | `android/build.gradle` |
| Target SDK | 36 | `android/build.gradle` |

Bump **both** `versionCode` (integer, must increase) and `versionName` before
shipping an update. Mirror `versionName` in `src/constants/app.ts` so the About
screen stays truthful.

Launcher icons are generated into `android/app/src/main/res/mipmap-*`, with an
adaptive icon in `mipmap-anydpi-v26` and a monochrome layer for themed icons.

---

## 6. Permissions, and why each one

| Permission | When | Why |
| --- | --- | --- |
| `BLUETOOTH_SCAN` | Android 12+ | Discover the scale. Declared `neverForLocation`, so no location data is derived |
| `BLUETOOTH_CONNECT` | Android 12+ | Connect and exchange GATT data |
| `BLUETOOTH`, `BLUETOOTH_ADMIN` | ≤ Android 11 | Legacy equivalents, capped with `maxSdkVersion="30"` |
| `ACCESS_FINE_LOCATION` | ≤ Android 11 | Android required it for BLE scanning on those releases |
| `INTERNET` | **debug only** | Metro bundler. Absent from the release APK |

No storage permission is requested. CSV export writes through MediaStore on
Android 10+, and to the app's own external files directory below that.

---

## 7. Troubleshooting

**`SDK location not found`**
`android/local.properties` is missing or wrong. Recreate it with
`sdk.dir=E\:\\android-dev\\sdk` (escape the colon and the backslashes).

**`Unsupported class file major version` / Gradle demands a different JDK**
`JAVA_HOME` is pointing at the wrong JDK. Check with `java -version`; it must
be 17 or 21.

**`NDK not configured` or a CMake failure**
Install the exact NDK the project pins:

```powershell
& "E:\android-dev\sdk\cmdline-tools\latest\bin\sdkmanager.bat" "ndk;27.1.12297006" "cmake;3.22.1"
```

**`Could not get unknown property 'hasReleaseKeystore'`**
`android/app/build.gradle` was edited and the signing block above
`android { }` was lost. Restore it from version control.

**Build fails only on the second run, or stale generated code**

```powershell
cd android
.\gradlew.bat clean
Remove-Item -Recurse -Force .gradle, app\build, app\.cxx -ErrorAction SilentlyContinue
cd ..
npx react-native start --reset-cache
```

**Out of memory during the Kotlin or Hermes step**
Raise the heap in `android/gradle.properties`:

```properties
org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m
```

**`INSTALL_FAILED_UPDATE_INCOMPATIBLE`**
An existing install is signed with a different key (usually debug vs release).
`adb uninstall com.smartscale.health`, then install again.

**App installs but shows a blank screen in release**
Nearly always a JS bundling problem. Check that the bundle was built:

```powershell
& "E:\android-dev\sdk\build-tools\36.0.0\aapt2.exe" dump resources `
  "android\app\build\outputs\apk\release\app-release.apk" | Select-String "index.android.bundle"
```

**The scale never appears in the scanner**
Not a build problem. These scales only advertise for a few seconds after they
sense weight — step on it, then scan. If it still never appears, use
**Bluetooth Debug → Raw capture connect** and read
[BLE-PROTOCOL.md](BLE-PROTOCOL.md) §8.

**Gradle hangs on "Starting Daemon" forever**
Add `--no-daemon`, or kill stale daemons with
`.\gradlew.bat --stop`.
