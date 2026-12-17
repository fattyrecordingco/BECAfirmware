#pragma once
#ifndef BECA_CH345T
#define BECA_CH345T 0
#endif
#if BECA_CH345T
// MOUT drives GPIO21. GPIO22 drives MIN. UART0 remains the service port.
namespace wireMidi {
static uint8_t panicChannel;
static void send(uint8_t status, uint8_t key, uint8_t value) {
  if (panicChannel) return;
  if (Serial2.availableForWrite()<3) {
    panicChannel=1;
    return;
  }
  const uint8_t bytes[] = {status, key, value};
  Serial2.write(bytes,sizeof(bytes));
}
static void poll(bool clockEnabled, void (*tick)(), void (*start)(), void (*resume)(), void (*stop)()) {
  if (panicChannel && Serial2.availableForWrite()>=6) {
    uint8_t st=0xb0 | (panicChannel-1);
    const uint8_t bytes[]={st,64,0,st,123,0};
    Serial2.write(bytes,sizeof(bytes));
    if (++panicChannel>16) panicChannel=0;
  }
  // Development SysEx challenge. Ignore unrelated input and interleaved timing bytes.
  static const uint8_t prefix[]={0xf0,0x7d,'B','E','C','A',1};
  static uint8_t n=0, nonce[2];
  for (int i=0;i<48 && Serial2.available();++i) {
    const uint8_t b=Serial2.read();
    if (b>=0xf8) {
      if (clockEnabled) {
        if (b==0xf8) tick();
        if (b==0xfa) start();
        if (b==0xfb) resume();
        if (b==0xfc) stop();
      }
      continue;
    }
    if (b==0xf0) n=1;
    else if (!n) continue;
    else if (n<sizeof(prefix)) n=(b==prefix[n])?n+1:0;
    else if (n<9 && b<128) { nonce[n-7]=b; ++n; }
    else {
      if (n==9 && b==0xf7 && Serial2.availableForWrite()>=10) {
        const uint8_t reply[]={0xf0,0x7d,'B','E','C','A',2,nonce[0],nonce[1],0xf7};
        Serial2.write(reply,sizeof(reply));
      }
      n=0;
    }
  }
}
}
#endif
