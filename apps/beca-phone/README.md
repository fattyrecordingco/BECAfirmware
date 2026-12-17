# BECA Phone Control

[Open the PWA](https://fattyrecordingco.github.io/BECAfirmware/) · [Android installation](../../docs/install/ANDROID.md) · [Apple installation](../../docs/install/APPLE.md) · [Separate web ZIP](https://github.com/fattyrecordingco/BECAfirmware/releases/download/apps-v0.3.0/BECA-Android-Web-1.7.0.zip)

BECA Phone Control is an installable web instrument and controller for phones, tablets and desktops. Version 1.7.0 uses BECA's C++ synthesizer through WebAssembly and AudioWorklet, including all 13 presets and eight drum voices, with higher-precision web delay and band-limited saw/square oscillators. USB control uses the existing `@C` protocol at 115200 baud. The firmware's BLE-MIDI behavior is unchanged.

## Record a take

Use **Listen** to toggle phone audio and **Test** to preview the preset. Under **Record**, choose **Audio**, **MIDI**, or **Both**. Audio and Both turn on the phone's synth. Tap **Stop** to save the take, then open **Recordings**. Play back a WAV, download it or the MIDI file separately, or use **ZIP** to download both together. The native Apple app saves to **Files › On My iPhone/iPad › BECA › Recordings**. The web app uses your browser's downloads.

WAVs are stereo 24-bit PCM at 44.1 kHz, sampled from the phone synth after its volume control and effects. The hardware AUX jack, microphone and other apps are outside this audio path. MIDI files retain incoming note, velocity, channel and control change messages in order with the app's playback timing. A held note is released at the end of the file. **Test sound** also works as a recording source without a connected BECA.

The library stores takes on the current app or browser address. It saves chunks during a take so the committed portion can be recovered after an interruption. Keep the app visible while recording. Each take can run for up to 30 minutes, and stereo WAV uses about 16 MB per minute. Download important takes to keep copies outside browser storage.

The standalone apps use the existing BECA MIDI connection. The copy served by BECA at `/play/` gets the new interface when you install firmware that bundles these web assets.

## Updating the installed web app

Open BECA online on Android or iPhone/iPad. The app checks for updates on open, when it returns to the foreground and when it comes back online. If an update is ready during a session, tap **Update** in the top bar when you finish playing. BECA saves an active take before restarting. The new release can also activate after you close all open copies of BECA and reopen it. The Home Screen icon and local recordings stay in place.

These updates apply to the [published web app](https://fattyrecordingco.github.io/BECAfirmware/). A separately signed Apple development app is updated by installing a newer build. The page served by a BECA unit uses the web assets in its installed firmware.

## Direct Apple app transport (1.7.0)

The [BECA Apple app project](../beca-apple/README.md) bundles this controller and synth and adds native Wi-Fi settings plus CoreMIDI notes, without a computer during use. Listening selects **BLE MIDI** on that transport; browser USB and tablet-link transports retain **Serial MIDI**. The separate Apple 1.7.0 release candidate has compiled; its unsigned IPA requires each user’s own development signing. Installation and physical validation of that new candidate remain pending. An earlier physical build 5 has user-confirmed setup-AP connection, knobs, themes, Test sound and Panic. Safari can separately play the Wi-Fi browser instrument at `/play/`; it does not gain native BLE or USB access. Follow the [Apple installation guide](../../docs/install/APPLE.md).

Audio interruption clears voices and effect tails; hiding/stopping the app while its synth is still loading cannot restart sound later. A processor failure can recreate the AudioWorklet on the next Listen tap. Poll groups skip busy ticks; the command queue has a 128-entry cap. Safari engine tests now include iPhone, iPad and desktop Mac layouts. Native and browser transports share the existing 80 ms control coalescing, parameter differences and bounded graph history. The service worker preserves unrelated caches when updating the BECA app.

## Connection refinements (1.5.1)

Connection help now distinguishes missing power, unavailable browser APIs and an interrupted connection. Audio and computer-link support are detected from browser capabilities. Controls wait for the initial device settings before sending changes; serial text decoding preserves names split across USB packets. The app no longer needs `structuredClone` or `Array.at` on older browsers. Existing command coalescing, bounded telemetry and state-diff rendering remain in place.

On 3 October 2026, the connected CH340 BECA passed the laptop serial check: all 13 presets, 40 bounded plant samples, and replies within 16 ms. Additional muted tests exercised every preset at three master levels and restored the original settings. This verifies the board and laptop connection, not physical OnePlus or iPad compatibility. Firmware remains targeted at ESP32 core **2.0.14**; this update changes no firmware or BLE libraries.

## Controller and plant arpeggiator (1.5)

- The section dock stays below the instrument on phones and moves to the side on wide screens. Play returns to the top. Panic stays in the header.
- **Sampler** sends notes on channel 5. Choose 8, 12 or 16 under **Pads**. In Multichannel, select **05 Sampler** to change the range without leaving the current mode.
- **Instrument buttons** include Notes, Arpeggiator, Chords, Drums, Sampler and CC with the matching firmware. Drum kit controls, part selection and channel-10 playback are available only in Drums; melodic notes are ignored in that mode. Switching modes clears the phone's voices and effect tails. Test sound previews the selected mode.
- **Sound playground:** switch the touch surface between tone/bite, delay/reverb, attack/release and oscillator mix/detune. Numeric controls use knobs: drag vertically, Shift-drag for precision, or use keyboard arrows. Selectors retain native phone/tablet menus and screen-reader support.
- **Plant arpeggiator:** live `@M` note-ons clock the phone's arpeggiator and original note-offs release the mapped pitches. Smoothed plant energy selects a scale degree and octave; a triad or seventh is built from that degree. Signal slope selects rising/falling order, with skips at turns or steep changes. Hysteresis reduces chord chatter. Choose Plant contour, Rising or Falling, chord size, one to three octaves (bounded by low/high octave settings), and signal response. The note monitor displays the notes actually played by the phone, and the arp readout lists its chord and contour.

These arp changes affect **phone/tablet audio** without reflashing BECA. AUX and external MIDI retain the existing firmware pattern. BECA still supplies the clock, tempo, swing and gate; without live input, Test sound gives a short preview. No simulated plant data is drawn on the monitor. Arp-specific settings are local to the current page; other connected controls are sent to BECA.

The web delay now stores floating-point samples instead of inheriting the firmware's 8-bit buffer, preserving quiet echoes and reducing quantization grit. Saw/square discontinuities are smoothed with PolyBLEP to reduce aliasing. This does not remove intentional oscillator harmonics, drive or resonant coloration. Regression checks verify quiet echoes and silence after release for every melodic preset. Both DSP changes are behind `BECA_WEB_AUDIO`; the ESP32 memory footprint and audio path remain unchanged.

## Listen on a phone or tablet

Open the published app over HTTPS (or localhost), or the device-hosted `http://DEVICE_IP/play/` page. Tap **Listen**, select a preset, and use **Test sound**. Synth controls, instrument mode, root/scale/octave and arp settings work without hardware for previews. The plant graph stays empty until real data arrives. Clock, plant sensitivity and device controls require BECA. The layout supports phone and tablet portrait and landscape.

For live input on Android, connect USB and tap Listen. Listening selects **Serial MIDI** on BECA; **Serial MIDI + Aux** can also be selected when AUX is ready. The synth consumes live `@M` messages, including note-offs and channel-10 drums; it never synthesizes from the slower display snapshots or duplicates telemetry notes. Presets and parameters synchronize from BECA, and edits also update the connected board. Select the output route you want on BECA after stopping phone playback.

Audio follows the device's system output: built-in speaker, wired headphones or a Bluetooth audio device. Bluetooth adds device-dependent delay. Audio must be enabled with a user tap. Background playback is not guaranteed by mobile browsers; hiding the page stops local audio; tap Listen when returning. If the OS suspends audio, tap Stop and then Listen after returning. **Panic** clears voices and effect tails; unplugging USB or losing the tablet link stops local playback.

## iPad and browser-to-browser tablet link

iPad/iPhone Safari and Chrome cannot directly access this board's USB serial bridge. A USB-C cable or installing the page to the Home Screen does not grant that browser capability. The app disables Connect USB and explains the supported route instead of asking for cable/OTG changes. See [Google's USB/Serial browser support notice](https://support.google.com/chrome/answer/12576972). With the firmware 1.2.0, open `http://DEVICE_IP/play/` for direct Wi-Fi browser sound and plant input. Older firmware can use the computer link. Direct Safari settings/AUX and native BLE-MIDI are available separately; the BECA Apple project adds a direct native synth path after installation and validation. No direct iPad BLE-MIDI support is claimed; direct hardware access uses the separate native Apple project and still requires physical hardware/protocol verification for each intended device.

1. Open the HTTPS app on the computer and tablet on the same local network. Connect BECA by USB in desktop Chrome/Edge.
2. Expand **Link an iPad or tablet through a computer** on both devices.
3. Create a computer code, copy it to the tablet's input, and choose **Join from tablet**.
4. Copy the tablet's reply back into the computer's input and choose **Finish on computer**.
5. Tap **Listen** on the tablet. The graph, note monitor, presets and settings receive live data through the computer.

The encrypted WebRTC data channel carries control messages and events, not audio. Audio is synthesized on the tablet. Pairing is manual, supports one tablet, and uses local ICE candidates without a signaling server, STUN or TURN service. Keep the host page open and computer awake. Guest Wi-Fi, client isolation, browser privacy policies and firewall rules may prevent connection; same-network physical iPad validation is still required. Link codes grant control of BECA; share them only with the intended device. Close Link revokes the active session.

While a tablet is linked, the host pauses its duplicate polling and the tablet supplies the normal heartbeat/state requests. Remote commands are allowlisted and limited to 24 requests per second, then passed through the existing serialized USB writer. Congestion closes the link instead of building an unbounded data-channel backlog. Loss of relay data for seven seconds disconnects the tablet. Do not operate both devices' controls continuously at once.

## Shared sound engine and builds

The audio build compiles the repository's `synth_engine.cpp`, `drum_engine.cpp` and `dsp_blocks.cpp`. `BECA_WEB_AUDIO` isolates the web adapter and single-threaded render entry point; ordinary Arduino builds still use I²S, FreeRTOS and watchdog-safe yielding. The firmware target and installed baseline remain Arduino ESP32 **2.0.14**. No BLE library changes are required.

`beca-synth.wasm` is a checked-in deployment asset. `audio-build.json` fingerprints the sources and WASM binary; ordinary builds reject a stale artifact. Ordinary `npm run build` needs no Emscripten installation. When the shared sound source changes, install/activate **Emscripten 4.0.23**, set `EMSDK` (and `EMSDK_PYTHON` if needed), and run:

```text
npm run build:audio
npm test
npm run build
npm run test:ui
```

The build script also detects a workspace `.beca-cache/emsdk` installation. The engine requests 44.1 kHz audio, retains 16-bit output and the eight-voice limit, and uses fixed WASM memory and 128-frame render blocks. The 48 kHz fallback is tested, but the fixed delay buffer has less maximum delay at that rate. There is no audio recording/export feature in this version. Reuse of the original DSP is not a claim of bit-identical analog speaker output.

Raw Sensor Sine uses the firmware's `raw` and `connected` plant fields, retaining the ADC-value-to-frequency mapping. Its browser update cadence is limited by plant telemetry/snapshots; it is not sample-accurate to the onboard sensor loop. Test sound supplies 440 Hz temporarily for that preset.

The plant graph retains at most 60 state-diff samples over 24 seconds. Parameters sent to the worklet are deduplicated. Sliders coalesce serial changes for 80 ms; the two-parameter expression pad sends at most four pairs per second plus the final release. The browser note stream is separate from SSE snapshots; the BLE stack is unchanged. New audio/link assets are included in the offline cache.

Automated checks cover all presets, drum mapping, release, reset silence, raw sensor frequency/disconnection, actual browser AudioWorklet output, USB note playback, controls, offline reload, responsive layouts and a real two-browser WebRTC link. Chrome tests exercise audio, offline reload and the tablet link. WebKit tests exercise layout, controls and audio on Linux; Windows Playwright WebKit has no Web Audio implementation, so audio checks skip when that capability is missing. Playwright WebKit fails offline navigation internally on both Windows and Linux, so its offline-reload check is skipped. Offline use on physical Safari, USB devices and real iPad/Bluetooth speaker behavior still require physical verification.

## Open the app

The published app is hosted at:

<https://fattyrecordingco.github.io/BECAfirmware/>

The GitHub Pages workflow publishes this folder as the site root. For local development, run `npm install`, then `npm run dev` and open the printed localhost URL.

## Requirements

Compatibility depends on browser capabilities, USB host power and the cable, not just the phone model or OS number:

| Device/browser | Local synth | Live plant input |
| --- | --- | --- |
| Android Chromium with WebUSB and Web Audio | Yes | USB with OTG power and permission, or computer link |
| Desktop Chromium with Web Serial | Yes | USB; can host the tablet link |
| iPhone/iPad browser with Web Audio | Yes | Direct device `/play/` Wi-Fi page on new firmware, or computer link; no direct USB serial access |
| Other browsers with Web Audio and WebRTC | Yes | Computer link |
| Browser without WebAssembly or Web Audio | Unavailable | Update the browser; supported controller functions may still work |

The published app uses HTTPS; the device-hosted `/play/` page uses a same-origin HTTP audio fallback. Both require a user tap. Layout tests use emulated phone/tablet viewports; they are not physical certification of every phone or OS. A web update cannot provide USB APIs or power that the operating system withholds.

For direct Android USB:

- An Android phone or tablet.
- Current Chrome or Edge on Android with WebUSB enabled.
- A USB-C OTG/data cable. Charge-only cables cannot work.
- BECA firmware with the serial control protocol used by this repository.
- The published HTTPS app or a localhost development server.

iPhone and iPad browsers do not expose BECA's USB serial bridge to web apps. Use the device-hosted Wi-Fi instrument, local previews or the optional tablet link described above. Desktop Chromium browsers use native Web Serial; Android uses the app's WebUSB drivers for CH340/CH341, CP210x, FTDI, and Espressif USB Serial/JTAG.

## Connect and use AUX

1. Disconnect Arduino Serial Monitor, the desktop BECA app, or any other program using the device's serial port.
2. Connect BECA to the Android device with a USB-C data/OTG cable. Use an adapter if the BECA end is USB-A or Micro-USB.
3. Open the app in Chrome and press **Connect USB**.
4. In Chrome's USB prompt, select **USB-Serial**, **CH340/CH341**, **CP210x**, **FTDI**, or **Espressif USB Serial/JTAG**, then approve access. The app cannot grant this permission silently: Android requires a tap and explicit approval for security.
5. Wait for **BECA connected**. The app verifies `@C PING`, then loads parameters, state, synth state, plant state, and notes.
6. Choose **Aux audio** to hear the onboard synth, or **Serial MIDI + Aux** to keep serial MIDI output active as well.
7. Connect headphones, speakers, or an audio input to BECA's AUX output and adjust **Master volume** gradually.

BECA deliberately blocks AUX switching during its startup cooldown. The app displays the remaining wait and enables AUX when the firmware reports it ready.

## Install on the home screen

In Android Chrome, open the app and use **Install app** from the browser menu or the install button shown in the app. After the first successful load, the application shell works offline. Browser security can still require a fresh tap and device approval before every USB session.

## Features

- 115200-baud Android WebUSB drivers for CH340/CH341, CP210x, FTDI, and Espressif USB Serial/JTAG bridges, desktop Web Serial fallback, permission diagnostics, and cable-removal handling. Driver behavior has automated coverage; physical serial checks used the connected CH340 board on a laptop.
- The same light cream, white, and BECA green design system, desktop wordmark, typography, borders, controls, and flower app icon as BECA Setup/Control.
- AUX, Serial + AUX, Serial, BLE, and firmware-advertised Wi-Fi MIDI routing.
- Master level, mute, test chord, presets, oscillators, ADSR, filter, reverb, delay, drive, detune, and voice controls.
- Plant sensitivity, musical mode, scale, root, tempo, swing, octave range, rests, clock, time signature, and note length.
- Live plant energy, connection state, AUX readiness, and note display.
- Advanced serial console with bounded history and safe single-line commands.
- Installable offline PWA with responsive phone and landscape layouts.
- A live 24-second plant-energy graph with current, rolling average, low, high, and trend readouts.
- A desktop-style 12-leaf MIDI display that highlights played pitch classes and doubles as an accessible root-note selector.
- A touch and keyboard accessible 2D sound pad: horizontal movement shapes filter cutoff and vertical movement shapes resonance.
- State-diff sampling keeps the graph to 60 bounded points; pad changes are paired and limited to four updates per second plus the final release before serialized USB writes.
- The fixed-size live deck replaces the introductory banner and remains visible across Controller, Synth, Performance, and Console. Dynamic MIDI labels are clipped within reserved space so note activity cannot move the controls or cause page jitter.

## Transport behavior

The app keeps a `PING` heartbeat below the firmware's three-second serial-host window. Visible pages request state and plant/notes at 2 Hz and synth state at 0.5 Hz. Hidden pages pause polling. Slider changes are coalesced for 80 ms, then all writes pass through one queue capped to about 16 writes per second. Incoming updates only replace controls that are not actively being touched.

The initial handshake sends:

```text
@C PING
@C TELEMETRY 1
@C PARAMS
@C STATE
@C SYNTH
@C PLANT
@C NOTES
```

The app uses `@C SET <key> <value>` for controls. It requests `TELEMETRY 0` during an orderly disconnect. The console accepts either `STATE` or the complete `@C STATE` form and removes embedded newlines.

## Troubleshooting

**OnePlus 6 / OxygenOS 11: BECA has no power over USB-C:** search phone Settings for **OTG**, enable OTG storage/connection and reconnect immediately. Recheck it after inactivity; OnePlus documents automatic OTG shutoff in its [OxygenOS-era manual](https://service.oneplus.com/content/dam/support/user-manuals/common/OnePlus_Nord_CE_5G_User_Manual_EN.pdf), although menu names vary by model. The web app cannot turn USB power on. Try a known data cable. If C-to-C still gives no lights, try a phone USB-C OTG-to-USB-A adapter followed by a USB-A-to-C data cable to BECA. This requires no board modification. If that works, investigate the C-to-C cable and board CC termination: USB-C uses CC pins to establish attachment and power roles ([TI reference](https://www.ti.com/product/TUSB322I)). That result alone does not prove a board defect. If BECA powers up but resets, try a powered USB data hub suitable for the phone. Check power before browser permissions.

**No USB permission or device picker appears:** first read the connection diagnostics at the top of the app. **Browser** must say `WebUSB ready` or `Web Serial fallback`, and **Secure app** must say `HTTPS ready`. Open the page directly in current Chrome or Edge, not an email/social app. Unlock the phone, enable OTG/USB host mode if the phone has that setting, connect BECA directly without a hub, press **Connect USB**, and choose USB-Serial/CH340/CP210x/FTDI/Espressif. Some phones disable OTG automatically after a few minutes, so disconnect and re-enable it before retrying.

**The chooser opens but is empty:** verify BECA is powered from the phone and that Android shows a USB attachment notification. The v1.2 chooser includes the same four adapter families as the desktop detector. If Android itself shows no USB attachment at all, the failure is below the web app: check the phone's OTG/host support, connector orientation/adapter, and whether BECA needs separate power.

**The Connect button is unavailable:** use current Chrome or Edge on Android and open the HTTPS GitHub Pages address directly, not inside an email/social-media in-app browser. WebUSB is unavailable in iPhone/iPad browsers and many embedded browsers.

**The adapter appears but will not open:** close USB terminal apps and the desktop BECA app, disconnect/reconnect BECA, and approve Chrome as the app allowed to use the USB device. Select BECA's CH340/CH341, CP210x, FTDI, or Espressif adapter, not an unrelated USB device. The app closes adapters that do not answer the BECA handshake.

**AUX is disabled:** wait for the startup countdown. If the firmware returns `aux not ready`, refresh state and retry after the displayed time.

**No sound on the phone/tablet:** tap **Listen**, check the device's media volume/output and BECA's mute state, then press **Test sound**. For live notes, select Serial MIDI or Serial MIDI + Aux. Test sound plays locally, including without BECA. For an onboard AUX test, select AUX and send `SYNTH_TEST` from the connected console.

**Plant activity is absent:** open Console and run `PINS` and `PLANT`. Check electrode and jack connections. Plant jack detection may be disabled in some firmware builds, so raw readings are the useful diagnostic.

**An old app version remains:** close all installed app windows, revisit the HTTPS page while online, then reopen it. The service worker replaces old application-shell caches during activation.

## Development and verification

```bash
cd apps/beca-phone
npm install
npm test
npm run build
npm run test:ui
```

`npm test` checks framing, parsing, command sanitization, serialized writes, CH340/CP210x/FTDI/Espressif initialization and permissions, manifest metadata, and the offline asset list. Playwright serves the built deployment artifact and runs Android, small-phone, and desktop layouts against a mock BECA serial device, covering the real WebUSB permission path, diagnostics, handshake, live state, AUX commands, navigation, overflow, offline reload, and serious WCAG A/AA findings.

Physical verification should also confirm the actual AUX signal and USB behavior on the target phone. Automated tests cannot hear the DAC output or grant a phone's USB permission dialog.

## Firmware compatibility

Direct Wi-Fi playback requires firmware 1.2.0 with `BECA_BROWSER_PLAYER=1` and the generated device assets. Android USB and local previews retain the existing transports. After shared UI edits, rebuild the phone assets, regenerate `device_player.h` with `python3 tools/build_device_player.py`, regenerate the legacy controller header with `python3 make_index_header.py` when `index.html` changes, and rebuild firmware. BLE-MIDI behavior and the core baseline remain stable. The repository remains pinned to ESP32 Arduino core 2.0.14, BLE-MIDI 2.2, MIDI Library 5.0.2, NimBLE-Arduino 1.4.3, FastLED 3.10.3, and AppleMIDI 3.5.0.

## Wi-Fi MAC and phone hotspot settings

The device controller, recovery setup, desktop Setup/Control, and phone/Apple controller display BECA’s **Wi-Fi MAC** (`sta_mac`). Copy this station address when registering BECA manually with a home router or managed network. The setup access point (`ap_mac`) and Bluetooth addresses are different. Firmware that does not report the station MAC displays an unavailable message.

Open **Settings · Wi-Fi & phone hotspot** in the phone controller. On Android, connect BECA by USB, enable a **2.4 GHz** hotspot in the phone’s system settings, enter its exact name and password, then choose **Save Wi-Fi & restart BECA**. The same form accepts home Wi-Fi credentials. BECA tests credentials before saving; allow up to 25 seconds. The protected-network form accepts SSIDs up to 32 UTF-8 bytes and passwords of 8–63 characters, without tabs/newlines or outer spaces. Use the recovery page for open networks. Credentials are not saved in browser storage or shown in the serial console.

On iPhone/iPad, or without Android USB, join BECA’s setup Wi-Fi and open `http://192.168.4.1/setup` (or `/setup` at its current local IP). Configure the hotspot using this page. Enable **Maximise Compatibility** where available on iPhone; Apple documents that this uses 2.4 GHz: https://support.apple.com/en-ca/guide/security/secfd166f620/web . If the same phone cannot host its hotspot while connected to BECA’s setup network, use a second phone/tablet for provisioning while the first hosts the hotspot. The app cannot turn on the system hotspot itself.

After saving, reconnect USB or update the native Apple app’s address using BECA’s new IP from the router/hotspot client list. Keep the hotspot and BECA powered. If Wi-Fi control fails, check the band, password, Local Network permission and hotspot client isolation; Android USB control remains available. Enterprise authentication and captive portals still require a compatible personal network.

Network identity is fetched on connection/settings opening or manual refresh, with a 3-second minimum interval and no continuous network polling. Identity labels only change when their value changes. Provisioning pauses phone live polling and control writes, allows one save at a time, and has a 3-second retry cooldown. Existing SSE rate limits and state-diff updates remain in place.

## Direct Wi-Fi instrument and layout

See the repository [browser Wi-Fi instrument instructions](../../README.md#browser-instrument-over-wi-fi-firmware-120) for firmware installation, `/play/`, latency/recovery limits, and deterministic embedded-asset builds. The phone/Apple UI now groups play, sound and feedback controls and places setup/help in Settings. Mode-specific modules are hidden when unused; their saved values are retained. UI work follows [the design rules](../../docs/design/INSTRUMENT_UI.md) and [copy rules](../../docs/design/UI_COPY.md).

## Instrument layout and direct Wi-Fi sound

Notes, Arpeggiator, Chords and Drums share the play surface, plant trace, MIDI feedback, master level and Panic. Pitched controls disappear in Drums; drum kit and parts appear only in Drums. Browser arp settings appear only for the browser’s local arpeggiator. Oscillators, Filter, Envelope and Effects are grouped in Synth. Network identity, hotspot setup, device output, LED settings and connection help live in Settings.

To play on an iPhone or iPad browser without a computer, power BECA and join its setup Wi-Fi or the same home network/hotspot. Open `http://<BECA-IP>/play/`, tap **Connect Wi-Fi**, then **Listen**. The page runs the BECA sound engine locally and receives ordered device MIDI. Device arp notes retain their original pitches. On local HTTP, the audio engine uses the browser’s ScriptProcessor fallback because AudioWorklet requires a secure context. Open the device page from **Settings → Wi-Fi instrument** in the published HTTPS app.

Wi-Fi MIDI polling is bounded and does not overlap. Existing snapshots update state/plant/notes at 2 Hz and synth at 0.5 Hz, with unchanged payloads skipped during rendering. Stream loss and disconnect panic held notes. Keep the browser visible while playing. This requires firmware containing the `/play/` assets and ordered browser MIDI endpoint; older firmware must be updated. Phone hotspot client isolation can prevent a connection.

## Appearance

Open **Settings → Appearance** and choose **Light** or **Dark**. Light uses a white background with dark text, green active controls and green sound controls. Knobs, graphs, menus, warnings and the logo use the same palette. The browser remembers the choice on this device when local storage is available; the native Apple shell keeps it within its current web session. Appearance does not send commands to BECA or change audio settings.

Setting acknowledgements accept the Wi-Fi API's successful state response as well as serial `ok:1`; only explicit `ok:0` is a rejection. Consecutive queued changes to the same continuous control keep the latest value, while preset/actions remain ordered. State/synth polling waits during edits and briefly after writes so old snapshots cannot pull a knob back. Plant and note feedback continue at the existing bounded rates. BECA interface colours are monochrome and green only.
