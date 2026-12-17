// Host-only UART fixture. Build with a C++17 compiler.
#include <cassert>
#include <cstdint>
#include <cstdio>
#include <deque>
#include <vector>

struct TestUart {
  std::deque<uint8_t> in;
  std::vector<uint8_t> out;
  int capacity=128;
  int availableForWrite() const { return capacity; }
  bool available() const { return !in.empty(); }
  uint8_t read() {auto b=in.front(); in.pop_front(); return b;}
  void write(const uint8_t *p,size_t n) {out.insert(out.end(),p,p+n);}
} Serial2;

#define BECA_CH345T 1
#include "../../ch345t.h"

static int clockEvents;
static void tick(){ ++clockEvents; }
static void service(bool sync=true){ wireMidi::poll(sync,tick,tick,tick,tick); }
int main(){
  Serial2.in={0xf0,0x7d,'B','E',0xf8,'C','A',1,21,22,0xf7};
  service();
  assert(Serial2.out==std::vector<uint8_t>({0xf0,0x7d,'B','E','C','A',2,21,22,0xf7}));
  assert(clockEvents==1);
  Serial2.out.clear();
  Serial2.in={0xf0,0x7d,'B','E','C','A',2,21,22,0xf7,0xfa,0xfb,0xfc};
  service(false);
  assert(Serial2.out.empty() && clockEvents==1);
  wireMidi::send(0x94,51,110);
  wireMidi::send(0x84,51,0);
  assert(Serial2.out==std::vector<uint8_t>({0x94,51,110,0x84,51,0}));
  Serial2.out.clear();
  Serial2.capacity=0;
  wireMidi::send(0x84,51,0);
  Serial2.capacity=128;
  for (int i=0;i<16;++i) service();
  assert(Serial2.out.size()==96);
  for(int i=0;i<16;++i) {
    assert(Serial2.out[6*i]==0xb0+i && Serial2.out[6*i+1]==64);
    assert(Serial2.out[6*i+3]==0xb0+i && Serial2.out[6*i+4]==123);
  }
  std::puts("PASS CH345T simulated RX, reply, clock filtering, channel 5 TX and queue recovery");
}
