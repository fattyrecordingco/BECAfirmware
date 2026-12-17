"""Exercise BECA serial MIDI in isolation and restore the original settings."""
import collections
import sys
import time
from verify_wifi_midi import Control, require

device = Control(sys.argv[1])
frames = []
read = device.lines

def capture():
    for line in read():
        if line.startswith(("@L ", "@M ")):
            frames.append((time.monotonic(), line))
        yield line

device.lines = capture
command = device.command
saved = command("STATE")
require(len(saved.get("lanes",[]))==5 and not saved["usb_layers"], "Use new firmware and close the USB bridge first")
require(saved["outputmode"] == 1, "Select Serial MIDI for this test")
changes = {}

def set_value(key, value):
    command(f"SET {key} {value}")

def change(key, value, old=None):
    changes.setdefault(key, saved[key] if old is None else old)
    set_value(key, value)

def listen(seconds, layered=False):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        device.port.write(b"@C SERIAL_HOST 4\n" if layered else b"@C SERIAL_HOST\n")
        device.idle(min(.45,end-time.monotonic()))

def packets(kind):
    for stamp, line in frames:
        if line.startswith(kind) and "RESET" not in line:
            status, key, value = (int(s,16) for s in line.split()[1:])
            require(key < 128 and value < 128, line)
            yield stamp, status & 240, 1 + (status & 15), key, value

try:
    set_value("mute",1)
    for k,v in dict(multi=0,mode=4,clock=1,daw_sync=0,rest=0,padbase=36).items():
        change(k,v)
    for i, lane in enumerate(saved["lanes"],1):
        for j,(k,v) in enumerate([("lane",1),("gate",60+10*i),("delay",20 if i==3 else 0),("level",100)]):
            change(k+str(i),v,lane[j])
    for i, cc in enumerate(saved["ccs"],1):
        for j,(k,v) in enumerate([("ccon",1),("ccch", [8,9,11,16][i-1]),("ccnum",19+i),("ccsrc",i-1)]):
            change(k+str(i),v,cc[j])
    for bad in ["ccnum4 120","ccch3 17","delay2 61","gate1 2001","lane6 1","gate7 110","pads 11","padbase 113"]:
        try:
            command("SET "+bad)
        except RuntimeError as err:
            require("Invalid MIDI" in str(err),str(err))
        else:
            raise RuntimeError("Accepted "+bad)
    set_value("mute",0)
    ch=5
    for n in (8,12,16):
        change("pads",n)
        frames.clear()
        for i in range(n):
            set_value("pad",i)
            device.idle(.02)
        device.idle(.3)
        on = [(c,k) for _,s,c,k,v in packets("@M") if s==144 and v]
        off = [(c,k) for _,s,c,k,v in packets("@M") if s==128]
        require(on==[(ch,36+i) for i in range(n)] and sorted(off)==on,str((on,off)))
        print("PASS pads and releases",ch,n)
    # A range change must release the old high pad before the long gate expires.
    set_value("gate5",2000)
    frames.clear()
    set_value("pad",15)
    device.idle(.05)
    change("pads",8)
    device.idle(.25)
    require([(s,c,k) for _,s,c,k,v in packets("@M") if s in (128,144)] ==
            [(144,5,51),(128,5,51)], "Sampler resize left a note held")
    require(command("STATE")["lanes"][4][1]==2000,"Resize changed gate")
    print("PASS resize released pad 16 and kept timing")
    set_value("gate5",110)
    change("pads",16)
    reply=command("UMP F0000101000000150000000000000000")
    require(reply["stream"]==["F0010101800002000000000000000000","F0034245434100000000000000000000","F0060200000000000000000000000000"],"UMP discovery")
    require(command("UMP F0050100000000000000000000000000")["stream"]==[reply["stream"][-1]],"Configuration reply")
    cursor=command("UMP START")["next"]
    set_value("pad",15)
    device.idle(.2)
    batch=command(f"UMP {cursor}")
    require(batch["ump"]==2 and [e[1] for e in batch["events"]]==[0x40943300,0x40843300],str(batch))
    require(batch["events"][0][2]>>25==110,"Sampler velocity mismatch")
    print("PASS UMP discovery, configuration and channel 5 pad 16")
    frames.clear()
    change("mode",5)
    listen(.75)
    ccs = [(c,k) for _,s,c,k,v in packets("@M") if s==176 and k<120]
    require(set(ccs)=={(8,20),(9,21),(11,22),(16,23)} and len(ccs)<=64,str(ccs))
    require(not any(s==144 for _,s,*_ in packets("@M")),"CC mode generated notes")
    print("PASS remapped CCs",len(ccs))
    cursor=command("UMP START")["next"]
    set_value("sendcc",3)
    # The SET acknowledgement separates earlier sensor traffic from Learn.
    frames.clear()
    listen(.2)
    require([(c,k) for _,s,c,k,v in packets("@M") if s==176]==[(16,23)],"Learn isolation")
    batch=command(f"UMP {cursor}")
    require(batch["events"] and batch["events"][-1][1]==0x40bf1700,"UMP CC number or channel")
    print("PASS isolated CC Learn and UMP CC")
    change("clock",0)
    change("bpm",180)
    change("note_length",5,saved["note_length_idx"])
    change("layercc",1)
    change("drumsel",255)
    for layered in [False, True]:
        set_value("mute",1)
        if layered:
            change("multi",0)
            command("MIDI_LAYERS 1")
        else:
            change("multi",1)
        frames.clear()
        set_value("mute",0)
        listen(3.2,layered)
        set_value("mute",1)
        listen(.2,layered)
        stream = "@L" if layered else "@M"
        hits = collections.Counter()
        lengths = collections.defaultdict(list)
        held = {}
        for t,s,c,k,v in packets(stream):
            if s==144 and v:
                require((c,k) not in held,"Duplicate Note On")
                held[c,k]=t
                hits[c]+=1
            if s==128 and (c,k) in held:
                lengths[c].append(round(1000*(t-held.pop((c,k)))))
            if s==176 and k==123:
                held={key:t0 for key,t0 in held.items() if key[0]!=c}
        if layered and any(line=="@L RESET" for _,line in frames[-20:]):
            held.clear()
        require(not held and set(hits)==set(range(1,6)),str((hits,held)))
        for ch in hits:
            require(any(abs(ms-(60+10*ch))<48 for ms in lengths[ch]),str((ch,lengths[ch])))
        require({c for _,s,c,k,v in packets(stream) if s==176 and k<120}=={8,9,11,16},"Missing layer CC")
        print("PASS",stream,dict(hits),"gate ms",{c:ls[0] for c,ls in lengths.items()})
    require(not device.errors,str(device.errors))
finally:
    set_value("mute",1)
    command("MIDI_LAYERS 0")
    for key,value in reversed(list(changes.items())):
        set_value(key,value)
    set_value("mute",saved["io_muted"])
    after=command("STATE")
    device.port.close()
    for key in ["pads","padbase","mode","lanes","multi","layercc","note_length_idx","clock","daw_sync","io_muted","bpm"]:
        require(saved[key]==after[key],"Restore failed for "+key)
    require([a[:4] for a in saved["ccs"]]==[b[:4] for b in after["ccs"]],"Restore CCs")
    print("PASS original settings restored")
