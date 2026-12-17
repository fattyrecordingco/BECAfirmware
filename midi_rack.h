#pragma once
#include <stdint.h>

#ifndef BECA_MIDI_RACK
#define BECA_MIDI_RACK 1
#endif

namespace beca {
// Separate NVS record keeps existing runtime settings readable.
constexpr int kLaneCount = 5;
constexpr uint8_t kSamplerChannel = 5;
template<int N> struct RackSettings {
  uint8_t pads = 8, base = 36;
  uint8_t enabled[N] = {1,1,1,1,0};
  uint16_t gate[N] = {};
  uint8_t swing[N] = {}, velocity[N];
  RackSettings() { for (auto &v : velocity) v = 100; }
  uint8_t cc[4] = {1, 11, 74, 71}, channel[4] = {8,9,11,12};
  uint8_t source[4] = {0,1,2,3}, ccOn[4] = {1,1,1,1};
  uint8_t layerCC = 0;
  bool valid() const {
    if ((pads != 8 && pads != 12 && pads != 16) || base > 112 || layerCC > 1) return false;
    for (int i=0; i<N; ++i)
      if (enabled[i]>1 || gate[i]>2000 || swing[i]>60 || velocity[i]<1 || velocity[i]>150) return false;
    for (int i=0; i<4; ++i)
      if (cc[i]>119 || channel[i]<1 || channel[i]>16 || source[i]>3 || ccOn[i]>1) return false;
    return true;
  }
  uint8_t sampleNote(float energy) const {
    return base + (energy >= 1 ? pads-1 : energy > 0 ? int(energy*pads) : 0);
  }
};

using MidiRack = RackSettings<kLaneCount>;
using LegacyMidiRack = RackSettings<7>;
static_assert(sizeof(LegacyMidiRack) == 56, "rack1 storage layout");

// Keep the selected pad count and its timing. Any enabled bank keeps Sampler on.
inline MidiRack migrateRack(const LegacyMidiRack &old) {
  MidiRack next;
  next.pads = old.pads;
  next.base = old.base;
  next.layerCC = old.layerCC;
  for (int i=0; i<4; ++i) {
    next.cc[i] = old.cc[i];
    next.channel[i] = old.channel[i];
    next.source[i] = old.source[i];
    next.ccOn[i] = old.ccOn[i];
  }
  for (int i=0; i<kLaneCount; ++i) {
    const int src = i==4 ? 4+(old.pads-8)/4 : i;
    next.enabled[i] = old.enabled[src];
    next.gate[i] = old.gate[src];
    next.swing[i] = old.swing[src];
    next.velocity[i] = old.velocity[src];
  }
  next.enabled[4] = old.enabled[4] || old.enabled[5] || old.enabled[6];
  return next;
}

struct RackHit {
  uint32_t due;
  uint16_t gate;
  uint8_t ch, note, velocity;
  bool serial;
};
}
