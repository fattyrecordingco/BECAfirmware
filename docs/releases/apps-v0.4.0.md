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
