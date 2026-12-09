export const MIN_ACCOUNT_DIGITS = 6;
export const MAX_ACCOUNT_DIGITS = 20;

/** Digits only, or null if the text is not a plausible account number. */
export function normalizeAccountNumber(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const text = input.trim();
  if (text.length === 0 || text.length > 40) return null;
  if (!/^[0-9][0-9 -]*$/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  if (digits.length < MIN_ACCOUNT_DIGITS || digits.length > MAX_ACCOUNT_DIGITS)
    return null;
  return digits;
}
