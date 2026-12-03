// src/tests/csv.test.ts

import { describe, expect, it } from "vitest";
import { escapeCsvText, pngDateTime, toCsv } from "../lib/csv";
import type { Column } from "../lib/report-config";

describe("escapeCsvText (formula injection)", () => {
  it("neutralises text that a spreadsheet would run", () => {
    expect(escapeCsvText("=1+1")).toBe("'=1+1");
    expect(escapeCsvText("+675 7123 4567")).toBe("'+675 7123 4567");
    expect(escapeCsvText("-5")).toBe("'-5");
    expect(escapeCsvText("@SUM(A1:A9)")).toBe("'@SUM(A1:A9)");
    expect(escapeCsvText('=HYPERLINK("http://x")')).toBe(
      '\'=HYPERLINK("http://x")',
    );
  });
  it("catches leading tabs, carriage returns and spaces", () => {
    expect(escapeCsvText("\t=1+1")).toBe("'\t=1+1");
    expect(escapeCsvText("\r=1+1")).toBe("'\r=1+1");
    expect(escapeCsvText("   =cmd")).toBe("'   =cmd");
  });
  it("leaves normal text alone", () => {
    expect(escapeCsvText("Mary Tau")).toBe("Mary Tau");
    expect(escapeCsvText("REF-001")).toBe("REF-001");
    expect(escapeCsvText("a=b")).toBe("a=b");
    expect(escapeCsvText("")).toBe("");
  });
});

describe("pngDateTime", () => {
  it("converts to PNG time", () => {
    expect(pngDateTime("2026-12-03T04:05:00.000Z")).toBe("2026-12-03 14:05");
    expect(pngDateTime("2026-12-02T14:00:00.000Z")).toBe("2026-12-03 00:00");
    expect(pngDateTime("2026-12-02T13:59:00.000Z")).toBe("2026-12-02 23:59");
  });
  it("returns empty for a bad value", () => {
    expect(pngDateTime("not a date")).toBe("");
  });
});

describe("toCsv", () => {
  const columns: Column[] = [
    { label: "Date", kind: "date" },
    { label: "Client", kind: "text" },
    { label: "Amount", kind: "money" },
  ];

  it("builds a safe, correctly quoted file", () => {
    const csv = toCsv(
      columns,
      [
        ["2026-12-03", '=HYPERLINK("http://x")', "500.00"],
        ["2026-12-04", "Tau, Mary", "1350.00"],
      ],
      ["Total", "", "1850.00"],
    );
    expect(csv).toBe(
      "\uFEFFDate,Client,Amount\r\n" +
        '2026-12-03,"\'=HYPERLINK(""http://x"")",500.00\r\n' +
        '2026-12-04,"Tau, Mary",1350.00\r\n' +
        "Total,,1850.00\r\n",
    );
  });

  it("does not alter money, dates or ids", () => {
    const csv = toCsv(
      [
        { label: "Loan ID", kind: "loan" },
        { label: "Balance", kind: "money" },
      ],
      [["3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b", "-5.00"]],
      null,
    );
    expect(csv).toContain("3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b,-5.00");
  });

  it("converts timestamps to PNG time", () => {
    const csv = toCsv(
      [{ label: "When", kind: "datetime" }],
      [["2026-12-02T14:00:00.000Z"]],
      null,
    );
    expect(csv).toContain("2026-12-03 00:00");
  });

  it("quotes cells with new lines", () => {
    const csv = toCsv(
      [{ label: "Client", kind: "text" }],
      [["Line1\nLine2"]],
      null,
    );
    expect(csv).toContain('"Line1\nLine2"');
  });

  it("starts with a byte order mark and ends with a line break", () => {
    const csv = toCsv(columns, [], null);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});
