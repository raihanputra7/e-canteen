/**
 * Convert a static Indonesian QRIS string (EMVCo TLV) into a dynamic QRIS string
 * with an embedded transaction amount and recalculated CRC-16/CCITT-FALSE (tag 63).
 */

function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

interface TlvTag {
  tag: string;
  value: string;
}

function parseTlv(payload: string): TlvTag[] {
  const tags: TlvTag[] = [];
  let i = 0;
  while (i + 4 <= payload.length) {
    const tag = payload.slice(i, i + 2);
    const lenStr = payload.slice(i + 2, i + 4);
    const len = Number.parseInt(lenStr, 10);
    if (!Number.isFinite(len) || len < 0 || i + 4 + len > payload.length) {
      throw new Error("Format string QRIS tidak valid.");
    }
    const value = payload.slice(i + 4, i + 4 + len);
    tags.push({ tag, value });
    i += 4 + len;
  }
  return tags;
}

function encodeTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

export function buildDynamicQris(staticQris: string, amount: number): string {
  const clean = staticQris.trim();
  if (!clean || clean.length < 20) {
    throw new Error("String QRIS statis belum dikonfigurasi dengan benar.");
  }

  const intAmount = Math.max(1, Math.round(amount));
  const tags = parseTlv(clean).filter((t) => t.tag !== "63");

  // Update Point of Initiation Method (tag 01): "11" (static) -> "12" (dynamic)
  let hasTag01 = false;
  let hasTag54 = false;
  const updated: TlvTag[] = [];

  for (const t of tags) {
    if (t.tag === "01") {
      hasTag01 = true;
      updated.push({ tag: "01", value: "12" });
    } else if (t.tag === "54") {
      hasTag54 = true;
      updated.push({ tag: "54", value: String(intAmount) });
    } else {
      updated.push(t);
    }
  }

  if (!hasTag01) {
    updated.splice(1, 0, { tag: "01", value: "12" });
  }

  if (!hasTag54) {
    // Insert tag 54 right after tag 53 (Currency) if present, else before 58 (Country)
    const idx53 = updated.findIndex((t) => t.tag === "53");
    const idx58 = updated.findIndex((t) => t.tag === "58");
    const insertAt =
      idx53 >= 0 ? idx53 + 1 : idx58 >= 0 ? idx58 : updated.length;
    updated.splice(insertAt, 0, { tag: "54", value: String(intAmount) });
  }

  const bodyWithoutCrc =
    updated.map((t) => encodeTlv(t.tag, t.value)).join("") + "6304";
  const crc = crc16Ccitt(bodyWithoutCrc);
  return `${bodyWithoutCrc}${crc}`;
}
