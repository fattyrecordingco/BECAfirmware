# BECA 0.4.0

Upgrade the desktop app first, then connect a standard BECA over USB and install the included firmware 1.3.0 from Setup. Back up settings before a full firmware installation. Diagnostics on compatible boards preserves the settings partition.

| Device | Download |
| --- | --- |
| Windows x64 | [Setup EXE](https://github.com/fattyrecordingco/BECAfirmware/releases/download/apps-v0.4.0/BECA_0.4.0_x64-setup.exe) or MSI |
| Apple Silicon Mac | [Arm DMG](https://github.com/fattyrecordingco/BECAfirmware/releases/download/apps-v0.4.0/BECA_0.4.0_aarch64.dmg) |
| Intel Mac | [Intel DMG](https://github.com/fattyrecordingco/BECAfirmware/releases/download/apps-v0.4.0/BECA_0.4.0_x64.dmg) |
| Linux x64 | [AppImage](https://github.com/fattyrecordingco/BECAfirmware/releases/download/apps-v0.4.0/BECA_0.4.0_amd64.AppImage) or [Debian](https://github.com/fattyrecordingco/BECAfirmware/releases/download/apps-v0.4.0/BECA_0.4.0_amd64.deb) |
| Android, iPhone and iPad | [Open BECA 1.9.0](https://fattyrecordingco.github.io/BECAfirmware/) and add it to the Home Screen |
| iOS development | BECA-Apple-1.9.0.zip includes an unsigned IPA and instructions for signing it yourself |

## Changes

- Play external samples on MIDI channel 5. Choose 8, 12 or 16 pads. Move old sampler tracks on 6 or 7 to 5.
- Map four CC controls, set length, swing and velocity per instrument, and edit low and high octaves.
- Follow the plant graph in Performance and use the sidebar for Control, Setup and Diagnostics.
- Run a USB diagnostic and restore the included firmware on a compatible standard board. Keep USB connected. The future CH345T profile is for MIDI testing only.

## Updating

Desktop 0.3.1 opens these downloads. Choose your platform and install once. Earlier desktop versions need a manual download. Starting with 0.4.0, **Update** downloads a signed future desktop release and restarts BECA. Finish playing first. The web app offers **Update** when its new offline files are ready.

Compare downloads against SHA256SUMS. The updater signatures are separate from operating system trust. Treat Windows builds as unsigned and Mac builds as unnotarized. The Apple IPA needs your own provisioning. Android uses Chrome installation. Physical validation of new boards, mobile hardware and individual DAWs remains open.

[Manual](https://github.com/fattyrecordingco/BECAfirmware/blob/apps-v0.4.0/docs/user/BECA_MANUAL.md) · [Diagnostics](https://github.com/fattyrecordingco/BECAfirmware/blob/apps-v0.4.0/docs/DIAGNOSTICS.md)

## Verification on 17 December 2026

[Release packages and SHA256SUMS](https://github.com/fattyrecordingco/BECAfirmware/releases/tag/apps-v0.4.0) · [Tagged release workflow](https://github.com/fattyrecordingco/BECAfirmware/actions/runs/50098100877)

| Target | Verified |
| --- | --- |
| Standard ESP32-PICO-V3 | Arduino core 2.0.14. A USB-connected board ran the bench application and recovered the local 1.3.0 build with matching music settings. The published firmware checksum matches the Windows installer. |
| Windows x64 | Installed the published NSIS installer and launched BECA. Extracted the MSI and compared the bridge, flasher, both serial tools, firmware and diagnostics against the installed files. |
| [Mac and Linux packages](https://github.com/fattyrecordingco/BECAfirmware/actions/runs/50107774013) | Launched the public Intel and Apple Silicon disk image builds on the corresponding Mac hosts. Tested the Debian installation and extracted AppImage on Ubuntu. Checked the bundled esptool. |
| [Android](https://github.com/fattyrecordingco/BECAfirmware/actions/runs/50100759613) | Launched the installable site in Android emulator Chrome, switched sections, pressed Panic and reloaded offline. |
| [Apple](https://github.com/fattyrecordingco/BECAfirmware/actions/runs/50111894493) | Built the unsigned device IPA and checked matching web resources. Confirmed instrument controls with screen text recognition on iPhone 16 Pro and 11-inch iPad Pro simulators. |
| [Apple browser checks](https://github.com/fattyrecordingco/BECAfirmware/actions/runs/50111446173) | 90 passed, nine platform-specific skips. The simulated Wi-Fi device timestamps notes at its poll and tests a separate expired batch. |
| [Phone app](https://github.com/fattyrecordingco/BECAfirmware/actions/runs/50111429332) | Browser checks and Pages deployment passed. A local Chrome upgrade from the 1.8.0 tag stayed on the old version until Update was selected and launched 1.9.0 offline. |

### Update checks

The 0.3.1 release selector picked 0.4.0 from the public GitHub feed. All 29 public assets matched the published digests. The desktop verifier accepted the six updater payloads and rejected a one-byte modification in each. The complete transition from 0.4.0 to a future release remains untested.

The first simulator test checked only process lifetime and could pass on a loading screen. A subsequent Intel simulation showed a blank instrument area. Both [Intel](https://github.com/fattyrecordingco/BECAfirmware/actions/runs/50111429117) and [Apple Silicon](https://github.com/fattyrecordingco/BECAfirmware/actions/runs/50111894493) displayed the controls on repeat checks. Two early Wi-Fi audio tests on Apple Silicon missed a simulated note. The revised tests retain the real playback deadlines and explicitly verify stale-event rejection. These changes affected the test harness only.

### Remaining hardware checks

Validate on the physical CH345T board when available. It uses a separate build and was never flashed to the standard board. The USB test had no electrodes attached. Laptop Bluetooth stayed off. Mobile simulations do not establish physical BLE, CoreMIDI, USB OTG, audio latency, live Wi-Fi performance or DAW interoperability. OS signing and distribution requirements still apply.
