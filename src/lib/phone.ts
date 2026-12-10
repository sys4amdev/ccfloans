/**
 * A comparison key for a PNG phone number: its last 7 digits.
 * Accepts the same formats as the application form: optional +675, 675 or 00675
 * in front, then 7 or 8 digits, with spaces, dashes or brackets allowed.
 */
export function phoneKey(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const text = input.trim();
  if (text.length === 0 || text.length > 30) return null;
  if (!/^[0-9+][0-9 ()\-]*$/.test(text)) return null;

  let digits = text.replace(/\D/g, "");
  if (digits.startsWith("00675")) digits = digits.slice(5);
  else if (digits.startsWith("675") && digits.length > 8)
    digits = digits.slice(3);

  if (digits.length < 7 || digits.length > 8) return null;
  return digits.slice(-7);
}
