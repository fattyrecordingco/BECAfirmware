# BECA diagnostics

[Player instructions](user/BECA_MANUAL.md#diagnostics) · [MIDI compatibility](MIDI_COMPATIBILITY.md)

## Standard ESP32-PICO-V3 board

The Windows, macOS and Linux desktop source shares a Diagnostics view. Full USB diagnostics require a matching standard BECA, a separate USB serial programming port with automatic boot/reset and the bundled esptool executable. The mobile browser and Apple player can edit music settings. Use the desktop for programming.

**Run diagnostics** temporarily replaces the instrument application. Save active edits, stop playback and keep power connected until BECA restarts. The app checks its installed version, release availability, local storage, audio API and MIDI port discovery. It checks the firmware hashes, reads the board profile, checks the app partition and compares the device identity against the bootloader before writing. It will refuse a different profile or newer reported firmware. The recovery image comes from the included compatible version, never from a network download.

The diagnostic image samples GPIO34 and 35, reads encoder and jack pins and inspects CPU, free heap, flash size and NVS statistics. Startup checks and saved music settings are read again after restoring the instrument. A changing ADC value confirms samples are arriving. Open inputs can fluctuate, and the values alone cannot verify electrode contact. Manually check the LEDs, encoder movement, audio output, MIDI performance, Bluetooth pairing and wireless range. The app reports an unavailable test separately from a failure.

**Fix** stops the app's own MIDI bridge and reinstalls the included instrument firmware. It leaves Wi-Fi credentials, music settings and the bootloader partition untouched. It cannot replace damaged parts or install operating system drivers. A pending recovery record contains the original board MAC and the restore image checksum. Reconnect that board and choose Fix after interrupted power. If the board cannot enter download mode, check the data cable and boot/reset circuit. If an earlier release lacks the HEALTH command, back up settings and use Setup to install compatible firmware before running diagnostics. Use the same app version to finish a pending recovery.

## CH345T board proposal

Use only the separate CH345T profile for the upcoming board. It assumes the same ESP32-PICO-V3, 4 MB flash, huge_app layout and remaining pinout as the original. Confirm these against the full schematic before programming. The standard image never initializes UART2 on these pins.

| CH345T | ESP32 | Direction |
| --- | --- | --- |
| MOUT, pin 3 | GPIO21, UART2 RX | Computer to BECA |
| MIN, pin 4 | GPIO22, UART2 TX | BECA to computer |

[WCH product listing](https://www.wch-ic.com/products/productsCenter/mcuInterface?categoryId=1) and [CH345 datasheet, pages 2–3](https://mt-system.ru/upload/iblock/e0b/cys3rcug1shgft64pa2djbhz8wdrkz3k/CH345DS1.PDF) describe the MIDI bridge and mixed MOUT behaviour. Check supply and logic levels, signal polarity, crystal, USB wiring, reset and the programming header on the full board. The partial schematic does not confirm these. Use a separate ESP32 programming interface for first install. CH345T provides no ESP32 bootloader port.

1. Build the CH345T image separately. Program the new board only after confirming the hardware and programming method. The app-only image starts at 0x10000 on a matching provisioned partition. A merged image is for a blank, confirmed board and can overwrite settings.
2. Select CH345T in Diagnostics. Close any DAW holding the endpoints. Select the corresponding MIDI input and output explicitly. Run diagnostics. This path does not invoke the serial flasher.
3. The host sends a development SysEx request with a two-byte challenge. The firmware returns the challenge with a different operation code. A simple MIDI echo cannot pass. Use the two-second timeout to check endpoints, USB enumeration, SysEx support, polarity and the RX/TX connections. A missing reply alone cannot identify the faulty wire.
4. Choose Serial MIDI to send raw MIDI on UART2 at 31,250 baud, 8N1. UART0 continues to use the BECA service protocol at 115,200. Verify notes and releases on channel 5, percussion on 10 and all CC mappings. With DAW sync enabled, verify Start, Continue, Clock and Stop. Test Panic and a cable disconnect. The MIDI probe does not replace these listening tests.

## Building and retesting

On Windows run these from the repository root with the pinned Arduino core 2.0.14. The bench build stages its image and hash in the desktop firmware resource folder. Keep the standard merged firmware and its matching manifest in that folder. Keep the new hardware build separate.

```powershell
./tools/build_firmware.ps1 -Profile bench
./tools/build_firmware.ps1 -Profile standard
./tools/build_firmware.ps1 -Profile ch345t
cargo test --release -p beca-setup -p beca-bridge
```

The standard application is in `.pio/build/esp32dev/firmware.bin`. The prototype is in `.pio/build-ch345t/ch345t/firmware.bin`. For cross-platform builds, run the bench and CH345T PlatformIO configurations in `tools/diagnostics` from the repository root, with separate build directories. Supply the bench image as `bench.bin` and its hexadecimal SHA-256 as `bench.sha256`. Package the complete app with its firmware and platform-specific esptool. A missing component blocks the diagnostic upload.

The ignored Rust test `diagnostics::tests::bench_round_trip` runs the real install, measurement and recovery sequence. It requires the explicit environment variable `BECA_BENCH_PORT` and exclusive access to an identified standard board. The host fixture `tests/audio/ch345t_test.cpp` uses simulated UART bytes and requires only a C++17 compiler. A physical CH345T pass remains outstanding.
