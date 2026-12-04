// src/lib/csv.ts

import type { Column } from "./report-config";

/**
 * Stops spreadsheets from running text as a formula. Applied to every free-text cell
 * (client names, reference numbers). Cells that start with = + - @ tab or CR get a leading '.
 */
export function escapeCsvText(value: string): string {
  const t = value.replace(/^ +/, "");
  return /^[=+\-@\t\r]/.test(t) ? `'${value}` : value;
}

const quote = (v: string) =>
  /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;

/** An ISO timestamp as 'YYYY-MM-DD HH:mm' in PNG time (UTC+10, no daylight saving). */
export function pngDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 10 * 3_600_000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}

export function toCsv(
  columns: Column[],
  rows: string[][],
  totalRow: string[] | null,
): string {
  const cell = (kind: Column["kind"], v: string) => {
    if (v === "") return "";
    if (kind === "datetime") return quote(pngDateTime(v));
    if (kind === "text") return quote(escapeCsvText(v));
    return quote(v);
  };
  const line = (r: string[]) =>
    r.map((v, i) => cell(columns[i]?.kind ?? "text", v)).join(",");

  const lines = [
    columns.map((c) => quote(c.label)).join(","),
    ...rows.map(line),
  ];
  if (totalRow) lines.push(line(totalRow));
  // The BOM makes Excel read names with accents correctly
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
