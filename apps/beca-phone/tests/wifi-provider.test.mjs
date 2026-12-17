import test from "node:test";
import assert from "node:assert/strict";
import { WifiBecaSerial } from "../wifi-provider.js";

test("Wi-Fi preserves short note gates and chord note ordering", () => {
  const serial = new WifiBecaSerial();
  const lines = [];
  serial.addEventListener("line", ({ detail }) => lines.push(detail));
  serial.sequence = 10;
  serial.boot = 7;
  serial.acceptBatch({ boot: 7, next: 14, events: [[11, 144, 60, 100], [12, 144, 64, 90], [13, 128, 60, 0], [14, 128, 64, 0]] });
  assert.deepEqual(lines.map((line) => [line.status, line.data1, line.data2]), [[144, 60, 100], [144, 64, 90], [128, 60, 0], [128, 64, 0]]);
});

test("overflow and firmware reboot clear held voices before later notes", () => {
  const serial = new WifiBecaSerial();
  const lines = [];
  serial.addEventListener("line", ({ detail }) => lines.push(detail));
  serial.boot = 4;
  serial.sequence = 500;
  serial.acceptBatch({ boot: 5, lost: true, next: 0, events: [] });
  assert.equal(lines[0].tag, "WIFI_STREAM_RESET");
  assert.equal(serial.sequence, 0);
  serial.acceptBatch({ boot: 5, next: 2, events: [[2, 144, 60, 100]] });
  assert.equal(lines[1].tag, "WIFI_STREAM_RESET");
  assert.equal(lines[2].type, "midi");
});

test("invalid and unbounded batches cannot reach the synth", () => {
  const serial = new WifiBecaSerial();
  assert.throws(() => serial.acceptBatch({ next: 1, events: [[1, 144, 200, 100]] }), /Invalid/);
  assert.throws(() => serial.acceptBatch({ next: 65, events: Array(65).fill([1, 144, 60, 100]) }), /Invalid/);
});

test("requested snapshots always produce replies even without a state change", () => {
  const serial = new WifiBecaSerial();
  let replies = 0;
  serial.addEventListener("line", () => replies++);
  serial.reply("STATE", { mode: 1 });
  serial.reply("STATE", { mode: 1 });
  assert.equal(replies, 2);
});

test("a stalled response body times out and aborts the request", async () => {
  let signal;
  const serial = new WifiBecaSerial({ origin: "http://beca.test", fetch: async (_, options) => {
    signal = options.signal;
    return { ok: true, json: () => new Promise(() => {}) };
  } });
  await assert.rejects(serial.json("/api/midi"), /timed out/);
  assert.equal(signal.aborted, true);
});

test("batched notes preserve device gate duration through the jitter buffer", async () => {
  const serial = new WifiBecaSerial();
  const notes = [];
  serial.addEventListener("line", ({ detail }) => {
    if (detail.type === "midi") notes.push({ status: detail.status, time: performance.now() });
  });
  serial.acceptBatch({ boot: 7, now: 100, next: 2, events: [[1, 144, 60, 100, 50], [2, 128, 60, 0, 90]] });
  assert.equal(notes.length, 0);
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(notes.map((note) => note.status), [144, 128]);
  const duration = notes[1].time - notes[0].time;
  assert.ok(duration >= 20 && duration <= 70, `Expected original 40ms gate, observed ${duration}ms`);
});

test("device millis rollover keeps a valid note gate", async () => {
  const serial = new WifiBecaSerial();
  const notes = [];
  serial.addEventListener("line", ({ detail }) => { if (detail.type === "midi") notes.push(detail.status); });
  serial.acceptBatch({ boot: 7, now: 10, next: 2, events: [[1, 144, 60, 100, 0xffffffe2], [2, 128, 60, 0, 5]] });
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(notes, [144, 128]);
});

test("expired backlog is discarded and pending notes clear on stream reset", async () => {
  const serial = new WifiBecaSerial();
  const lines = [];
  serial.addEventListener("line", ({ detail }) => lines.push(detail));
  serial.acceptBatch({ boot: 7, now: 1000, next: 2, events: [[1, 144, 60, 100, 500], [2, 128, 60, 0, 550]] });
  assert.equal(lines[0].tag, "WIFI_STREAM_RESET");
  assert.equal(serial.pendingMidi.size, 0);
  serial.acceptBatch({ boot: 7, now: 1010, next: 3, events: [[3, 144, 64, 100, 1010]] });
  assert.equal(serial.pendingMidi.size, 1);
  serial.resetStream("background");
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(serial.pendingMidi.size, 0);
  assert.ok(lines.every((line) => line.type !== "midi"));
});

test("cold Wi-Fi handshake gets four seconds while controls and MIDI keep 1200ms deadlines", async (t) => {
  const budgets = [];
  t.mock.method(globalThis, "setTimeout", (_callback, delay) => { budgets.push(delay); return budgets.length; });
  t.mock.method(globalThis, "clearTimeout", () => {});
  const serial = new WifiBecaSerial({ origin: "http://beca.test", fetch: async () => ({ ok: true, json: async () => ({ browser_midi: true }) }) });
  serial.poll = () => {};
  await serial.connect();
  await serial.json("/api/state");
  await serial.json("/api/midi");
  assert.deepEqual(budgets, [4000, 1200, 1200]);
  await serial.disconnect();
});

test("disconnect aborts a pending cold handshake and prevents a late connection", async (t) => {
  t.mock.method(globalThis, "setTimeout", () => 1);
  t.mock.method(globalThis, "clearTimeout", () => {});
  let signal, requested;
  const started = new Promise(resolve => { requested = resolve; });
  const serial = new WifiBecaSerial({ origin: "http://beca.test", fetch: async (_, options) => {
    signal = options.signal;
    requested();
    return new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("request aborted")), { once: true }));
  } });
  let connections = 0;
  serial.addEventListener("connect", () => connections++);
  const connecting = serial.connect();
  const rejected = assert.rejects(connecting, /aborted/);
  await started;
  await serial.disconnect();
  await rejected;
  assert.equal(signal.aborted, true);
  assert.equal(serial.connected, false);
  assert.equal(connections, 0);
});

test("UMP stream preserves channels and rejects damaged packets",async()=>{
  const {unpackVoice}=await import("../wifi-provider.js");
  for (let channel=0;channel<16;channel++) for (let value=0;value<128;value++) {
    for (const cmd of [0x80,0x90,0xb0]) {
      const first=0x40000000 | ((cmd+channel)<<16) | (74<<8);
      const packed=(value<<25)>>>0;
      assert.deepEqual(unpackVoice([3,first,packed,9]),[3,cmd+channel,74,cmd===144&&!value ? 1 : value,9]);
    }
  }
  assert.throws(()=>unpackVoice([1,0x4090ff00,5,20]));
  assert.throws(()=>unpackVoice([1,0x50900000,5,20]));
  const calls=[];
  const serial=new WifiBecaSerial({origin:"http://device",fetch:async(url)=>{
    calls.push(url.pathname+url.search);
    if(url.pathname==="/api/info") return Response.json({browser_midi:true,browser_ump:2});
    if(url.searchParams.has("stream")) return Response.json({stream:["F0010101800002000000000000000000","F0060200000000000000000000000000"]});
    return Response.json({boot:1,now:0,next:0,events:[]});
  }});
  await serial.connect();
  assert.ok(calls.includes("/api/midi?ump=2"));
  await serial.send("SET gate7 148");
  assert.ok(calls.includes("/api/set"));
  await serial.disconnect();
});
