import { describe, it, expect } from "vitest";
import { dateFromTimestamp, normalizePartner } from "../src/clean";

describe("dateFromTimestamp", () => {
  it("moves a late-evening UTC time to the next Israel day (UTC+3)", () => {
    expect(dateFromTimestamp("2026-10-21T21:52:51Z")).toBe("2026-10-22");
  });

  it("uses UTC+2 after the clock change on 25 Oct", () => {
    expect(dateFromTimestamp("2026-10-26T21:30:00Z")).toBe("2026-10-26");
  });
});

describe("normalizePartner", () => {
  it("maps all Magnite spellings to one name", () => {
    expect(normalizePartner("MGNI")).toBe("Magnite");
    expect(normalizePartner("magnite inc.")).toBe("Magnite");
  });
});