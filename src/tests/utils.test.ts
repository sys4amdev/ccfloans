import { describe, expect, it } from "vitest";
import { formatKina } from "@/lib/utils";

describe("formatKina", () => {
  it("formats amounts", () => {
    expect(formatKina("1000")).toBe("K1,000.00");
    expect(formatKina("500.5")).toBe("K500.50");
    expect(formatKina("0500")).toBe("K500.00");
    expect(formatKina("1350.00")).toBe("K1,350.00");
    expect(formatKina("999999.99")).toBe("K999,999.99");
  });
});
