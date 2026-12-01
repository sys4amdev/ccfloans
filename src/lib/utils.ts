export { cn } from "cn";

export function formatKina(amount: string): string {
  const [whole = "", frac = ""] = amount.trim().split(".");
  const intPart = (whole.replace(/^0+(?=\d)/, "") || "0").replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ",",
  );
  return `K${intPart}.${frac.padEnd(2, "0").slice(0, 2)}`;
}
