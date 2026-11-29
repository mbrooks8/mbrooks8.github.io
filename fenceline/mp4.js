// A small MP4 writer for H.264 video: the pictures the browser encoded (WebCodecs), packed into one file
// with its real length written in, so every phone and player shows the whole video (replay-video.js).
// No screens in here, so the tests can run it in Node.

const ascii = s => [...s].map(c => c.charCodeAt(0));
const u32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = n => [(n >>> 8) & 255, n & 255];

/** One box: size, four-letter type, then its parts (byte arrays or Uint8Arrays). */
function box(type, ...parts) {
  const size = 8 + parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(size);
  out.set([...u32(size), ...ascii(type)]);
  let at = 8;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const full = (type, version, flags, ...parts) => box(type, [version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255], ...parts);
const MATRIX = [...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x40000000)];

/** The NAL units of an Annex B stream (00 00 01 / 00 00 00 01 start codes). */
export function splitAnnexB(bytes) {
  const out = [];
  let start = -1;
  for (let i = 0; i + 2 < bytes.length; i++) {
    if (bytes[i] === 0 && bytes[i + 1] === 0 && bytes[i + 2] === 1) {
      if (start >= 0) out.push(bytes.subarray(start, i > 0 && bytes[i - 1] === 0 ? i - 1 : i));
      start = i + 3; i += 2;
    }
  }
  if (start >= 0) out.push(bytes.subarray(start));
  return out.filter(n => n.length);
}

/** Annex B to MP4's form: each NAL unit with a 4-byte length (parameter sets left out, they live in avcC). */
export function annexBToLengths(bytes) {
  const nals = splitAnnexB(bytes).filter(n => (n[0] & 31) !== 7 && (n[0] & 31) !== 8);
  const out = new Uint8Array(nals.reduce((n, x) => n + 4 + x.length, 0));
  let at = 0;
  for (const n of nals) { out.set(u32(n.length), at); out.set(n, at + 4); at += 4 + n.length; }
  return out;
}

/** The avcC record from a stream's SPS and PPS (for encoders that only give Annex B). Null if they're missing. */
export function avcCFromAnnexB(bytes) {
  const nals = splitAnnexB(bytes);
  const sps = nals.find(n => (n[0] & 31) === 7), pps = nals.find(n => (n[0] & 31) === 8);
  if (!sps || !pps) return null;
  return new Uint8Array([1, sps[1], sps[2], sps[3], 0xFF, 0xE1, ...u16(sps.length), ...sps, 1, ...u16(pps.length), ...pps]);
}

/**
 * Packs H.264 samples into an MP4 file. [samples] = [{data: Uint8Array (4-byte lengths), time: µs, key: bool}],
 * in order; [avcC] = the decoder config record. [frameUs] is the last picture's length. Returns the file's bytes.
 */
export function muxMp4({ width, height, avcC, samples, frameUs = 33333 }) {
  if (!samples.length) throw new Error('no pictures');
  const SCALE = 90000;
  const ticks = us => Math.round(us * SCALE / 1e6);
  const t0 = samples[0].time;
  const durs = samples.map((s, i) => Math.max(1, i + 1 < samples.length ? ticks(samples[i + 1].time - t0) - ticks(s.time - t0) : ticks(frameUs)));
  const total = durs.reduce((a, b) => a + b, 0);
  const ms = Math.round(total * 1000 / SCALE);

  // Time to sample: runs of equal lengths.
  const stts = [];
  for (const d of durs) { const last = stts[stts.length - 1]; if (last && last[1] === d) last[0]++; else stts.push([1, d]); }
  const keys = samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean);
  const dataSize = samples.reduce((n, s) => n + s.data.length, 0);

  const avc1 = box('avc1', [0, 0, 0, 0, 0, 0, ...u16(1), ...u16(0), ...u16(0), ...u32(0), ...u32(0), ...u32(0),
    ...u16(width), ...u16(height), ...u32(0x480000), ...u32(0x480000), ...u32(0), ...u16(1),
    ...new Array(32).fill(0), ...u16(0x18), ...u16(0xFFFF)], box('avcC', avcC));
  const moov = offset => box('moov',
    full('mvhd', 0, 0, [...u32(0), ...u32(0), ...u32(1000), ...u32(ms), ...u32(0x10000), ...u16(0x100), ...new Array(10).fill(0), ...MATRIX, ...new Array(24).fill(0), ...u32(2)]),
    box('trak',
      full('tkhd', 0, 3, [...u32(0), ...u32(0), ...u32(1), ...u32(0), ...u32(ms), ...new Array(8).fill(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...MATRIX, ...u32(width << 16), ...u32(height << 16)]),
      box('mdia',
        full('mdhd', 0, 0, [...u32(0), ...u32(0), ...u32(SCALE), ...u32(total), ...u16(0x55C4), ...u16(0)]),
        full('hdlr', 0, 0, [...u32(0), ...ascii('vide'), ...new Array(12).fill(0), ...ascii('Fenceline'), 0]),
        box('minf',
          full('vmhd', 0, 1, new Array(8).fill(0)),
          box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl',
            full('stsd', 0, 0, u32(1), avc1),
            full('stts', 0, 0, u32(stts.length), stts.flatMap(([n, d]) => [...u32(n), ...u32(d)])),
            full('stss', 0, 0, u32(keys.length), keys.flatMap(u32)),
            full('stsc', 0, 0, u32(1), [...u32(1), ...u32(samples.length), ...u32(1)]),
            full('stsz', 0, 0, u32(0), u32(samples.length), samples.flatMap(s => u32(s.data.length))),
            full('stco', 0, 0, u32(1), u32(offset)))))));

  const ftyp = box('ftyp', ascii('isom'), u32(512), ascii('isomiso2avc1mp41'));
  // The index goes first (plays while it loads); its size doesn't depend on the offset, so measure once.
  const head = ftyp.length + moov(0).length + 8;
  const parts = [ftyp, moov(head), new Uint8Array([...u32(8 + dataSize), ...ascii('mdat')]), ...samples.map(s => s.data)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Reads an MP4's boxes back (for tests): [{type, start, size, kids?}]. */
export function readBoxes(bytes, from = 0, to = bytes.length) {
  const out = [];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = from; at + 8 <= to;) {
    const size = dv.getUint32(at), type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (size < 8 || at + size > to) break;
    const b = { type, start: at, size };
    if (['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf'].includes(type)) b.kids = readBoxes(bytes, at + 8, at + size);
    out.push(b);
    at += size;
  }
  return out;
}
