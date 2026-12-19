export const round = (v: number, decimals = 1) => {
  const f = Math.pow(10, decimals);
  return Math.round(v * f) / f;
};

export const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

export const formatNumber = (
  v: number | null | undefined,
  decimals = 1,
  fallback = '--',
) => (v === null || v === undefined || !Number.isFinite(v) ? fallback : v.toFixed(decimals));

/** Uint8Array -> "CF 48 00 A4 1B". */
export const toHex = (bytes: Uint8Array | number[], sep = ' ') =>
  Array.from(bytes)
    .map(b => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(sep);

/** "CF48 00a4" -> Uint8Array. Ignores separators. */
export const fromHex = (hex: string): Uint8Array => {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.substr(i * 2, 2), 16);
  }
  return out;
};

/** base64 -> bytes, without needing Buffer or a polyfill. */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export const base64ToBytes = (b64: string): Uint8Array => {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const len = Math.floor((clean.length * 3) / 4);
  const out = new Uint8Array(len);
  let acc = 0;
  let bits = 0;
  let o = 0;
  for (let i = 0; i < clean.length; i++) {
    const idx = B64.indexOf(clean[i]);
    if (idx < 0) continue;
    acc = (acc << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (acc >> bits) & 0xff;
    }
  }
  return out.subarray(0, o);
};

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += B64[b0 >> 2];
    out += B64[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? '=' : B64[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? '=' : B64[b2 & 63];
  }
  return out;
};

export const xorChecksum = (bytes: Uint8Array, from = 0, to = bytes.length) => {
  let x = 0;
  for (let i = from; i < to; i++) x ^= bytes[i];
  return x & 0xff;
};

export const readUInt16LE = (b: Uint8Array, offset: number) =>
  (b[offset] | (b[offset + 1] << 8)) >>> 0;

export const readUInt16BE = (b: Uint8Array, offset: number) =>
  ((b[offset] << 8) | b[offset + 1]) >>> 0;

/** Short UUIDs (fff0) are expanded to the Bluetooth base UUID. */
export const normaliseUuid = (uuid: string): string => {
  const u = uuid.toLowerCase().replace(/[{}]/g, '');
  if (u.length === 4) return `0000${u}-0000-1000-8000-00805f9b34fb`;
  if (u.length === 8) return `${u}-0000-1000-8000-00805f9b34fb`;
  return u;
};

export const sameUuid = (a: string, b: string) =>
  normaliseUuid(a) === normaliseUuid(b);

/** fff0 for display when it is a standard 16-bit UUID. */
export const shortUuid = (uuid: string) => {
  const u = normaliseUuid(uuid);
  return u.endsWith('-0000-1000-8000-00805f9b34fb')
    ? u.slice(4, 8).toUpperCase()
    : u.toUpperCase();
};
