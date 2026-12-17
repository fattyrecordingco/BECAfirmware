#pragma once
#include <stdint.h>

#ifndef BECA_BROWSER_UMP
#define BECA_BROWSER_UMP 1
#endif

namespace beca {
// M2-104-UM v1.1.2 Appendix D. Keep the centre fixed, repeat low bits above it.
inline uint32_t expand7(uint8_t v, int width) {
  uint32_t out = uint32_t(v) << (width - 7);
  if (v > 64) {
    const uint32_t tail = v & 63;
    for (int shift = width-13; shift > -6; shift -= 6)
      out |= shift >= 0 ? tail << shift : tail >> -shift;
  }
  return out;
}

inline bool standaloneCC(uint8_t cc) {
  return cc != 0 && cc != 32 && cc != 6 && cc != 38 && !(cc >= 98 && cc <= 101);
}

// Group 0, no note attribute. Zero velocity Note On is a release in MIDI 1.
inline void voicePacket(uint8_t status, uint8_t key, uint8_t value, uint32_t &a, uint32_t &b) {
  const bool cc = (status & 0xf0) == 0xb0;
  if ((status & 0xf0) == 0x90 && !value) status -= 0x10;
  a = 0x40000000u | (uint32_t(status)<<16) | (uint32_t(key)<<8);
  b = cc ? expand7(value,32) : expand7(value,16)<<16;
}
}
