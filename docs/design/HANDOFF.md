# BECA instrument design handoff

For a visual walkthrough, open [BECA.pptx](BECA.pptx). For a change to the running app, start with [Instrument UI](INSTRUMENT_UI.md), [UI copy](UI_COPY.md), [the manual](../user/BECA_MANUAL.md) and [MIDI compatibility](../MIDI_COMPATIBILITY.md).

## Current instrument

A player connects one device, picks an output, chooses an instrument and adjusts its response. Put the measured plant trace and MIDI feedback beside performance controls. Leave master, test, mute and panic within reach. Move troubleshooting and assignments into Setup. Offer short inline help at the control it explains.

**Three decisions have separate owners.** The player chooses a mode. The device decides which layers are on. The editor remembers which part is open. Opening a part or hiding a module must never write a parameter. A filled light means enabled. A solid green tile means selected for editing. Pair both with text and accessible state. An incoming hit briefly lights the pad, with no change to cell size.

| Element | Implementation | What a contributor must preserve |
| --- | --- | --- |
| Mode strip, parts, settings, pads and CC | `apps/beca-phone/midi-rack.js` | Reuse `createRack(host, send, strip)`. A single module owns each editable field. Keep writes in event handlers. |
| Desktop | `apps/beca-setup/ui/src/performance.js`, `control-loader.js`, `module-picker.js` | Desktop navigation stays outside the rack. Module visibility is a local preference. |
| Measurement | `apps/beca-setup/ui/src/plant-scope.js` | Zoom changes time history only. Preserve flat input, sample timestamps and bounded buffers. |
| Phone, Apple and embedded pages | `apps/beca-phone/app.js`, `apps/beca-apple/prepare.mjs`, `tools/build_device_player.py`, `index.html` | Touch first. Keep controls reachable in landscape. Rebuild generated assets from source. |
| Device and transport | `midi_rack.h`, `BECAfinalsv02.ino`, `tools/bridge/src` | Preserve exact source channel, pitch, velocity and release. Keep transport recovery separate from rendering. |

### Visual rules

Use the semantic variables in `apps/beca-setup/ui/src/appearance.css` and `apps/beca-phone/app.css`. Check both themes whenever a token changes.

| Role | Dark | Light | Use |
| --- | --- | --- | --- |
| Background | #101719 | #ffffff | Canvas |
| Panel | #182124 | #f5f7f7 | Instrument module |
| Panel ghost | #141d20 | #ffffff | Editable field |
| Text | #eef4f3 | #152529 | Names and values |
| Border / line | #3b4c50 | #788b8f | Dividers |
| Accent | #67e3bc | #006943 | Selection, focus and measured feedback |
| On accent | #10271f | #ffffff | Text and icons on selection |

Use system sans with tabular values and monospace for note and channel numbers. The shared rack uses 12–13 px labels, 16 px fields, 6 px gaps, 12 px module padding, 7 px field and 10 px panel corners. Controls are at least 44 px tall. The 2 px focus outline has a 2 px offset. Respect reduced motion. Provide names for icon controls and touch alternatives for every drag.

Layout follows the module's **available width**. At 530 px and below, the five channel tiles wrap three then two. At 700 px and below, pads use four columns and controllers use two. Above that, use eight pad columns for 8 and 16, six columns for 12. Keep pad order row-major. Use the same control and selection model in each size.

### Stable control layout

The rack has a fixed outer frame. Its internal settings area scrolls independently. Keep the toolbar, live values and following modules in the same position while switching modes or updating a signal. Test the height and following element offset before and after each mode and pad count. Use a labelled range slider with an adjacent compact spinbutton for continuously adjustable parameters. Store the committed value once. A drag preview must never generate a queue of device writes. Use the subdued circled information icon for contextual guidance.

### Sampler as the reference module

Channel 5 stays fixed. The native Pads selector changes count, and First note changes the starting pitch. The highest pitch equals first note plus count minus one. At 112 and 16, the last note is 127. In Multichannel select 05 Sampler to edit the range from another mode. Only Sampler mode exposes playable pads. Manual auditions work while automatic triggers are off. Mute still applies.

The firmware reads five-lane `rack2` first. Migration reads a valid seven-lane `rack1`, keeps the selected count's timing, combines the enable flags with OR and preserves the first four parts and CC settings. The older record stays intact. A size or pitch change cancels pending sampler hits and schedules releases on channel 5. Channels 6 and 7 remain available for CC assignment. Existing DAW tracks using either for samples need re-routing to 5. Older seven-lane devices show an update prompt in the new rack.

Coalesce edits by parameter. Keep changes optimistic only until acknowledged or timed out. Diff snapshots, bound repaint frequency and never send a write in response to a render. The rack consumes the existing feed. Keep the existing 125 ms CC state notification limit. Use exact MIDI events for sound, even when multiple events land between display updates.

## Proposed board and decks

These ideas are for later design work. The current build controls one device. The example below describes a possible workspace file. No runtime reads it.

**Board** would edit a patch. Add two named device instances, inspect each independently and choose an output port followed by a compatible input. Show a cable and a text route list. Offer click, touch and keyboard point-to-point connection alongside drag. Selecting a module opens the same controls used in Performance. Pinning a control to a deck creates a reference to that control. A user can always return to Performance.

**Deck** would use the same patch for a show. A player might pin Fern's pad count and Moss's CC level next to a shared Panic button. Position and size belong to each layout. Provide a locked play view, an explicit edit view, undo, reset layout and reading order. Phones can show a stack of pinned controls and a route list. Avoid shrinking an entire desktop graph to phone width.

### Example patch for discussion

```json
{
  "schema": "proposal-1",
  "devices": [{"id":"fern","binding":null},{"id":"moss","binding":null}],
  "routes": [
    {"from":"fern.sampler.notes","to":"host.trackA.notes","channel":5},
    {"from":"moss.ccA.control","to":"host.trackB.control","channel":8}
  ],
  "layout": {"fern":[0,0],"moss":[0,2]},
  "deck": [{"ref":"fern.sampler.pads","kind":"select"},{"ref":"moss.ccA.enabled","kind":"switch"}]
}
```

- **Binding.** Keep stable local IDs apart from device names, network addresses, MIDI channels and COM ports. Pair explicitly. Open unknown devices offline. Verify identity and capabilities on reconnect. Never send saved edits to a substitute automatically.
- **Ports.** Treat normalized energy, MIDI notes, controller values and clock as separate types. A future mapping from Fern's energy to Moss's velocity needs a visible range, curve, rate cap and override. Reject incompatible links, feedback cycles, competing clock sources and ambiguous writers.
- **Ownership.** Track active notes by device, route, destination, channel and key. Warn about collisions when two sources share a destination. Release affected notes and pedals before removing an edge or changing output. Provide per-device and global panic. On queue loss, silence affected routes, resync state and require explicit rearming.
- **Storage.** Keep board positions, aliases and pinned references in a versioned local workspace. Keep musical values on the device unless the user explicitly recalls a snapshot. Import only validated, bounded data. Exclude credentials, executable code and machine-specific bindings from exports.
- **Prototyping order.** First test two simulated devices and independent disconnects. Next test read-only inspection on two physical devices. Then add verified writes, routing and recovery. Build pinning and locked decks once reconnect, undo and independent panic are reliable.

## Start a contribution

Give a human or AI contributor a concrete interaction, the supported modes and a failure case. For example, “Add a compact sampler control using the shared rack. Describe the affected parameter, units, valid range and owner. Preserve channel 5, manual audition and the five-part layout. Show keyboard and narrow-phone evidence and verify releases on resize. Keep proposed board features out of the running product.”

1. Follow root and app AGENTS files. Trace the parameter from input through validation, storage and acknowledgement to the rendered value.
2. Run `npm test` and relevant `npm run test:ui` checks from each app. Include 360 px, phone and tablet portrait and landscape, desktop, WebKit, keyboard and reduced motion. Test light and dark.
3. Rebuild shared phone and Apple assets with `node apps/beca-apple/prepare.mjs`, then run `python3 tools/build_device_player.py`, `python3 make_index_header.py`, `python3 tools/build_device_player.py --check` and `python3 tools/check_ui_copy.py`. Regenerate the manual with `python3 tools/release/render_manual.py`.
4. Build firmware on ESP32 Arduino 2.0.14. For a connected bench device with serial MIDI enabled and the bridge closed, run `python3 tools/verify_midi_rack.py PORT`. This changes settings temporarily and sends notes. Check both note streams, Panic and restored state. Record physical coverage separately from simulations.
