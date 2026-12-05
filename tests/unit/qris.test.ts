import { describe, expect, it } from "vitest";
import { buildDynamicQris } from "@/lib/qris";

describe("Dynamic QRIS builder", () => {
  const tlv = (tag: string, val: string) =>
    `${tag}${String(val.length).padStart(2, "0")}${val}`;
  const SAMPLE_STATIC_QRIS = [
    tlv("00", "01"),
    tlv("01", "11"),
    tlv("26", tlv("00", "ID.CO.BRI.WWW") + tlv("01", "936000020000000001")),
    tlv("52", "5499"),
    tlv("53", "360"),
    tlv("58", "ID"),
    tlv("59", "ECANTEEN UNP"),
    tlv("60", "TANGERANG"),
    tlv("61", "15417"),
    "6304ABCD",
  ].join("");

  it("converts static QRIS (01=11) to dynamic (01=12) with embedded amount and valid CRC", () => {
    const dynamic150 = buildDynamicQris(SAMPLE_STATIC_QRIS, 150);
    expect(dynamic150).toContain("010212");
    expect(dynamic150).not.toContain("010211");
    expect(dynamic150).toContain("5403150");
    expect(dynamic150).toMatch(/6304[0-9A-F]{4}$/);

    const dynamic50 = buildDynamicQris(SAMPLE_STATIC_QRIS, 50);
    expect(dynamic50).toContain("540250");
    expect(dynamic50.slice(-4)).not.toBe(dynamic150.slice(-4));
  });

  it("throws on empty or malformed static QRIS", () => {
    expect(() => buildDynamicQris("", 100)).toThrow();
    expect(() => buildDynamicQris("invalid", 100)).toThrow();
  });
});
