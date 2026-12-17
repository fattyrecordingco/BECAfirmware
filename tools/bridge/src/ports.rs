use anyhow::Result;
use midir::MidiOutput;
use serde::{Deserialize, Serialize};
use serialport::{available_ports, SerialPortType};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SerialPortSummary {
    pub port_name: String,
    pub description: String,
    pub manufacturer: String,
    pub vid: Option<u16>,
    pub pid: Option<u16>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MidiOutPort {
    pub id: usize,
    pub name: String,
}

#[cfg(unix)]
pub const APP_MIDI_PORT: &str = "BECA (virtual MIDI)";

pub fn list_serial_ports() -> Vec<SerialPortSummary> {
    let mut ports = vec![];
    for p in available_ports().unwrap_or_default() {
        match p.port_type {
            SerialPortType::UsbPort(usb) => {
                ports.push(SerialPortSummary {
                    port_name: p.port_name,
                    description: usb.product.unwrap_or_default(),
                    manufacturer: usb.manufacturer.unwrap_or_default(),
                    vid: Some(usb.vid),
                    pid: Some(usb.pid),
                });
            }
            _ => {
                ports.push(SerialPortSummary {
                    port_name: p.port_name,
                    description: String::new(),
                    manufacturer: String::new(),
                    vid: None,
                    pid: None,
                });
            }
        }
    }
    ports
}

pub fn list_midi_outputs() -> Result<Vec<MidiOutPort>> {
    let midi_out = MidiOutput::new("BECA")?;
    let ports = midi_out
        .ports()
        .into_iter()
        .enumerate()
        .map(|(idx, port)| MidiOutPort {
            id: idx,
            name: midi_out
                .port_name(&port)
                .unwrap_or_else(|_| format!("MIDI Port {idx}")),
        })
        .collect::<Vec<_>>();
    #[cfg(unix)]
    let ports = {
        let mut ports = ports;
        ports.insert(
            0,
            MidiOutPort {
                id: usize::MAX,
                name: APP_MIDI_PORT.into(),
            },
        );
        ports
    };
    Ok(ports)
}

/// Selected endpoints only. No notes, controller changes or firmware traffic.
pub fn check_ch345(input: &str, output: &str) -> Result<()> {
    use anyhow::{anyhow, ensure};
    use midir::{Ignore, MidiInput};
    use std::time::{Duration, SystemTime, UNIX_EPOCH};
    let mut rx = MidiInput::new("BECA MIDI check")?;
    rx.ignore(Ignore::None);
    let tx = MidiOutput::new("BECA MIDI check")?;
    let inputs: Vec<_> = rx
        .ports()
        .into_iter()
        .filter(|p| rx.port_name(p).ok().as_deref() == Some(input))
        .collect();
    let outputs: Vec<_> = tx
        .ports()
        .into_iter()
        .filter(|p| tx.port_name(p).ok().as_deref() == Some(output))
        .collect();
    ensure!(
        inputs.len() == 1 && outputs.len() == 1,
        "Choose one distinct MIDI input and output."
    );
    let n = SystemTime::now().duration_since(UNIX_EPOCH)?.subsec_nanos();
    let packet = [
        0xf0,
        0x7d,
        b'B',
        b'E',
        b'C',
        b'A',
        1,
        (n & 127) as u8,
        ((n >> 7) & 127) as u8,
        0xf7,
    ];
    let mut reply = packet;
    reply[6] = 2;
    let (done, wait) = std::sync::mpsc::sync_channel(1);
    let _listener = rx
        .connect(
            &inputs[0],
            "BECA MIDI return",
            move |_, bytes, _| {
                if bytes == reply {
                    let _ = done.try_send(());
                }
            },
            (),
        )
        .map_err(|_| anyhow!("MIDI input is busy. Close other MIDI apps and retry."))?;
    let mut sender = tx
        .connect(&outputs[0], "BECA MIDI probe")
        .map_err(|_| anyhow!("MIDI output is busy. Close other MIDI apps and retry."))?;
    sender.send(&packet)?;
    wait.recv_timeout(Duration::from_secs(2)).map_err(|_| {
        anyhow!("No matching reply. Check the MIDI ports, board firmware and GPIO21/22.")
    })?;
    Ok(())
}
