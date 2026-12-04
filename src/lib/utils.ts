export { cn } from "cn";

export function formatKina(amount: string): string {
  const [whole = "", frac = ""] = amount.trim().split(".");
  const intPart = (whole.replace(/^0+(?=\d)/, "") || "0").replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ",",
  );
  return `K${intPart}.${frac.padEnd(2, "0").slice(0, 2)}`;
}

export function maskAccountNumber(n: string): string {
  const digits = n.replace(/\D/g, "");
  return digits.length <= 4 ? "••••" : `••••${digits.slice(-4)}`;
}

// Escape % _ \ so user text is matched literally in LIKE searches
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, "\\$&");
}

// Accepts 'YYYY-MM-DD' (date columns) or a Date (timestamps, shown in PNG time)
export function formatDate(d: string | Date): string {
  const isDateOnly = typeof d === "string";
  const date = isDateOnly ? new Date(`${d}T00:00:00Z`) : d;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: isDateOnly ? "UTC" : "Pacific/Port_Moresby",
  });
}

export function formatDateTime(d: Date): string {
  return d.toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Pacific/Port_Moresby",
  });
}
