# BECA MIDI compatibility

This review covers the local ESP32-PICO-V3 build and matching desktop and mobile clients. [Playing instructions and channel map](user/BECA_MANUAL.md#sampler-and-cc)

## Transport support

| Path | Data exchanged | Receiver |
|---|---|---|
| USB serial at 115200 baud | BECA frames carrying MIDI 1.0 channel messages | Desktop bridge or compatible BECA client |
| BLE-MIDI | MIDI 1.0 with the existing BLE stack | Paired BLE-MIDI host |
| AppleMIDI / RTP-MIDI | MIDI 1.0 | Network session |
| BECA browser player and serial diagnostic commands | Selected MIDI 2.0 Universal MIDI Packets (UMP) over BECA framing, plus MIDI 1.0 events | Matching BECA client |

The [MIDI Association's minimum requirements](https://midi.org/details-about-midi-2-0-midi-ci-profiles-and-property-exchange-updated-june-2023) distinguish UMP, MIDI-CI and protocol support. This implementation is partial. There is no native USB MIDI 2.0 device descriptor, operating-system UMP endpoint, MIDI-CI negotiation, Profile Configuration or Property Exchange. It has no certification or interoperability claim. The CH340 presents a serial port. A system MIDI 2.0 route would require a compatible host bridge or a native MIDI 2.0 transport and host verification.

A MIDI 1.0 channel message contains a four-bit channel address. BECA labels the default routes in its controls. DAWs choose how they display ports and channels, including whether to show names. Name receiving tracks using the channel map, especially after remapping CC. The BECA endpoint name applies to the private packet path. See [MIDI device naming](https://midi.org/midi-2-0-device-design-property-names-and-mapping).

## Packet review

- Follow [M2-104-UM v1.1.2](https://amei-music.github.io/midi2.0-docs/amei-pdf/M2-104-UM_v1-1-2_UMP_and_MIDI_2-0_Protocol_Specification.pdf) for message type 4, Group 0, Note On, Note Off and standalone Control Change. Preserve channel and note number. Zero-velocity MIDI 1.0 Note On becomes Note Off. Expand source velocity to 16 bits and controller values to 32 using Appendix D. This preserves the source's seven bits of precision.
- CC 0–119 are assignable. CC 120–127 are [channel mode messages](https://midi.org/midi-1-0-control-change-messages). Batches containing bank select, data entry or RPN/NRPN selectors (0, 32, 6, 38, 98–101) retain source bytes. BECA does not construct registered or assignable parameter transactions from unrelated CC routes.
- Endpoint Discovery requests for endpoint information, name and current stream configuration have replies. The fixed configuration is protocol 2 with zero function blocks and no JR timestamps. Device identity and product instance identification are outside this subset. The envelope's event timestamp is device time in milliseconds.
- On devices advertising `browser_ump:2`, request `/api/midi?stream=F0000101000000150000000000000000`. Use `/api/midi?ump=2` to get the current cursor and add `&after=N` on subsequent polls. With `ump:2`, each event contains sequence, high word, low word and timestamp. Otherwise read sequence, status, data1, data2 and timestamp. JSON words are unsigned integers. Use `@C UMP F0000101000000150000000000000000`, `@C UMP START` and `@C UMP N` for the serial equivalents.
- HTTP allows 40 MIDI requests per second and batches up to 64 events. Serial diagnostic reads take eight. Check the boot identifier and lost flag. Release voices on discontinuity. Scope snapshots are display data only. Continuous CC sends changes at most every 50 ms per route, with a manual Send override. The UI diffs state and the SSE path samples changes to live CC values at 125 ms intervals.

## Build and verification

ESP32 Arduino core 2.0.14 remains the target. Leave the existing BLE libraries in place. `BECA_MIDI_RACK=0` disables the new modes and editing API, `BECA_USB_MIDI_LAYERS=0` disables the USB layer lease and `BECA_BROWSER_UMP=0` disables UMP support. These features default on. The rack stores settings separately in `rack1`. Multichannel activation is session-only.

Close other serial clients and select Serial MIDI before running the live test. Disconnect external sound destinations or turn their level down. Replace COM6 with the board port.

```powershell
python3 tools/verify_midi_rack.py COM6
cargo test -p beca-bridge
cargo run -p beca-bridge --example verify_live -- COM6 "LoopBe Internal MIDI" --midi-only
```

The first test exercises the board's pads, CC, UMP and simultaneous channels. The third needs a working loopback MIDI port. It checks the Windows bridge's output and cleanup. For a live browser check, open the board's `/play/` on a reachable network. If the board is isolated, use the USB bridge. For BLE, verify the advertised name and connection with a BLE-MIDI host. Test plant response with electrodes attached. Software fixtures alone cannot verify these physical paths.

### Local checks on 17 December 2026

- Built and flashed the ESP32-PICO-V3 over COM6 on Arduino core 2.0.14. Flash verification passed. Static RAM was 33.5% and app flash usage was 46.9%.
- On the board, verified 36 pad triggers and releases, CC reassignment, isolated Learn, UMP discovery and configuration, channel 5 sampler and CC packets, and five concurrent parts. Reducing the pad count from 16 to 8 released pad 16 during a 2000 ms gate and preserved the gate setting. Gate targets of 70–110 ms produced first observed durations of 70–110 ms on the two serial streams. Host receipt times include USB buffering.
- Windows LoopBe received 158 packets with zero held notes after Panic. All three sampler sizes reached channel 5. No sampler note reached 6 or 7. During MIDI streaming, 70 state and seven parameter replies parsed successfully. Original music settings were checked after testing.
- Desktop Playwright passed 104 tests. The 27 mobile interaction, layout and accessibility checks passed across nine browser and viewport combinations. These used simulated device state. Both native audio test configurations, 20 Rust bridge tests, 50 phone tests and 14 desktop unit tests passed.
- A USB sensor check returned raw values of 0–362 with normalized energy between 0.7525 and 0.8365 over 40 samples. No plant source was confirmed. Controlled software inputs exercised the pad ranges. Live plant response, BLE pairing, Wi-Fi playback on the actual board, native Apple builds and an individual DAW session remain unverified.
