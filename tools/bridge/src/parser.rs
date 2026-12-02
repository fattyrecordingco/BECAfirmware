use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MidiPacket {
    pub status: u8,
    pub data1: u8,
    pub data2: u8,
}

impl MidiPacket {
    pub fn as_bytes(&self) -> [u8; 3] {
        [self.status, self.data1, self.data2]
    }
}

pub fn parse_beca_midi_line(line: &str) -> Option<MidiPacket> {
    parse_midi_line(line, "@M ")
}

pub(crate) fn parse_midi_line(line: &str, prefix: &str) -> Option<MidiPacket> {
    let mut parts = line.trim().strip_prefix(prefix)?.split_ascii_whitespace();
    let status = u8::from_str_radix(parts.next()?, 16).ok()?;
    let data1 = u8::from_str_radix(parts.next()?, 16).ok()?;
    let data2 = u8::from_str_radix(parts.next()?, 16).ok()?;
    if parts.next().is_some() {
        return None;
    }
    if !(0x80..=0xEF).contains(&status) || data1 > 127 || data2 > 127 {
        return None;
    }

    Some(MidiPacket {
        status,
        data1,
        data2,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_valid_packet() {
        let parsed = parse_beca_midi_line("@M 90 3C 64").expect("should parse");
        assert_eq!(parsed.status, 0x90);
        assert_eq!(parsed.data1, 0x3C);
        assert_eq!(parsed.data2, 0x64);
    }

    #[test]
    fn ignores_malformed_packets() {
        assert_eq!(parse_beca_midi_line("garbage"), None);
        assert_eq!(parse_beca_midi_line("@M ZZ 3C 64"), None);
        assert_eq!(parse_beca_midi_line("@M 90 3C"), None);
    }
}
