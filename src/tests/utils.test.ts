import { describe, expect, it } from "vitest";
import {
  formatKina,
  maskAccountNumber,
  escapeLike,
  formatDate,
} from "@/lib/utils";

describe("formatKina", () => {
  it("formats amounts", () => {
    expect(formatKina("1000")).toBe("K1,000.00");
    expect(formatKina("500.5")).toBe("K500.50");
    expect(formatKina("0500")).toBe("K500.00");
    expect(formatKina("1350.00")).toBe("K1,350.00");
    expect(formatKina("999999.99")).toBe("K999,999.99");
  });
});

describe("maskAccountNumber", () => {
  it("shows only the last 4 digits", () => {
    expect(maskAccountNumber("1000123456")).toBe("••••3456");
    expect(maskAccountNumber("1000-1234-56")).toBe("••••3456");
    expect(maskAccountNumber("123")).toBe("••••");
  });
});

describe("escapeLike", () => {
  it("escapes wildcard characters", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  });
});

describe("formatDate", () => {
  it("formats date-only strings without shifting the day", () => {
    expect(formatDate("2026-12-15")).toBe("15 Dec 2026");
  });
  it("formats timestamps in PNG time", () => {
    expect(formatDate(new Date("2026-12-14T20:00:00Z"))).toBe("15 Dec 2026");
  });
});
