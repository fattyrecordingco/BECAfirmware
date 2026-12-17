# BECA instrument interface

See the [visual guide](BECA.pptx) and [implementation handoff](HANDOFF.md) for shared modules and proposed board interactions.

BECA is played and listened to. Its interface should let a musician select a sound, choose how the plant plays, perform, and understand the response without working through a dashboard.

## Reference principles

Study the original product documentation and interfaces rather than copying skins or assets:

- [FabFilter Twin 3 interface overview](https://prod.fabfilter.com/help/twin/using/overview): identifiable oscillator, filter, envelope, modulation and effects sections; sound controls next to the feedback they explain.
- [Arturia Pigments](https://www.arturia.com/products/software-instruments/pigments/overview): consistent colour for sources and modulation, animated feedback tied to sound, and a focused playing surface.

[Ableton Live’s Rack views](https://www.ableton.com/en/manual/instrument-drum-and-effect-racks/) inform the independent module switches and view rail. [Pigments Play](https://support.arturia.com/hc/en-us/articles/28954670323996-Pigments-Play-General-Questions) informs the compact playing surface. The rectangular graph keeps timestamps and range controls beside the measured signal. Use leaves only for pitch feedback or branding. References guide grouping and interaction; they do not justify fake controls or unsupported synthesis features.

## Layout contract

1. **Play:** mode selector, preset, master, play/test, mute/panic, and input connection. One clear primary action for the current connection state.
2. **Feedback:** plant trace, current MIDI notes/velocity, and audio/output status. Compact, stable, readable while playing.
3. **Mode:** Notes, Arp, Chords, Drums, Sampler or CC. Keep the pad count and first note in Sampler. Show CC routing in CC or when layering controllers. Show timing and velocity for the selected multichannel part. Only show controls actually used by the selected mode. Hide rather than grey out irrelevant modules. Apply the same visibility immediately after a gesture and after an incoming device state change.
4. **Sound:** oscillators, envelope, filter, effects and voice settings in signal order. Group related controls; avoid a card for every parameter.
5. **Settings:** network/MAC/hotspot, connection help, routing where supported, and diagnostics/console. Keep secondary tasks out of the playing surface.

A shared parameter stays accessible in every mode that uses it. Hiding a module must preserve its saved values and must not change the device. Output routing and instrument mode are separate decisions.

## Visual contract

- Use a restrained instrument surface with compact borders and radii, a consistent spacing scale, monochrome surfaces and green accents only. Do not introduce cyan, amber, orange or other accent colours. Setup can use the light BECA utility surface.
- Size controls for fingers and keyboard focus. Labels and live values must fit at 360 px; tablet landscape must use the space without giant empty cards.
- Keep scopes and MIDI display mounted across mode and tab changes. Data updates must not move surrounding controls.
- Preserve the plant trace, note feedback and existing useful signal data. Additional diagnostic numbers belong in expandable detail.
- Never simulate feedback with decorative random animations. Use real sensor/MIDI/audio data.
- No external font downloads, new UI frameworks, stock imagery, or dependency changes merely to achieve a visual style.

## Interaction contract

- Every visible control has a working, labelled behavior. Use native buttons/ranges/selects or accessible equivalents with keyboard and touch support.
- Provide clear active mode/preset states, real units, safe ranges, and recoverable changes. Panic is always easy to reach.
- Preserve parameter coalescing, state-diff rendering, watchdog-safe firmware behavior, and bounded transport polling.
- Browser playback must receive actual ordered MIDI events. Panic on lost events, backgrounding, interruption and disconnect; never synthesize musical events from a scope snapshot.
- Distinguish hardware testing from simulated browser verification. An attractive screenshot does not prove audio, BLE or network behavior.

## Navigation and modules

- Keep the desktop rail clear of the Control frame. At smaller widths use the compact top navigation. Keep phone Panic and the section dock clear of status messages and safe areas.
- Render recent samples at their real age. Keep up to 60 readings for 24 seconds, break paths on long gaps, and leave the unobserved part of the window blank. Zoom only changes the display. The MIDI row shows the current observed pitches.
- Store hidden sound modules separately from device and preset values. All restores the workspace. Mode eligibility takes precedence. Selecting a module only changes the layout.
- Keep essential actions and errors visible. Use labelled buttons to open optional setup and gesture help with keyboard and touch dismissal.

## Acceptance review

Check each mode on a small phone, iPad/tablet portrait and landscape, and desktop. Check long labels, modal/help navigation, mode changes during playback, no clipping or horizontal page overflow, accessible contrast/focus, held notes and release, drums, panic, reconnect, and retained settings. Capture screenshots of the finished views and run relevant interaction and audio tests.

For the device player, rebuild in this order: phone assets, `python3 tools/build_device_player.py`, `python3 make_index_header.py`, then firmware with ESP32 core 2.0.14. Prepare the Apple resource bundle after phone changes. Rebuild the desktop executable and installers after desktop changes.
