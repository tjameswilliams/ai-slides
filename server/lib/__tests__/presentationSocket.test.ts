import { describe, test, expect } from "bun:test";
import { getLanIp } from "../presentationSocket";

describe("getLanIp", () => {
  test("returns string or null", () => {
    const ip = getLanIp();
    expect(ip === null || typeof ip === "string").toBe(true);
  });

  test("if string, matches IPv4 pattern", () => {
    const ip = getLanIp();
    if (ip !== null) {
      const ipv4Pattern = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
      expect(ipv4Pattern.test(ip)).toBe(true);
    }
  });

  test("if string, each octet is 0-255", () => {
    const ip = getLanIp();
    if (ip !== null) {
      const octets = ip.split(".").map(Number);
      expect(octets).toHaveLength(4);
      for (const octet of octets) {
        expect(octet).toBeGreaterThanOrEqual(0);
        expect(octet).toBeLessThanOrEqual(255);
      }
    }
  });

  test("if string, is not a loopback address", () => {
    const ip = getLanIp();
    if (ip !== null) {
      expect(ip.startsWith("127.")).toBe(false);
    }
  });
});
