export const CONSENT_COOKIE = "ccf_cookie_consent";
export type ConsentChoice = "accepted" | "declined";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days
const CHANGE_EVENT = "ccf-consent-change";

/** Reads our consent cookie out of a document.cookie string. */
export function parseConsent(cookieString: string): ConsentChoice | null {
  const entry = cookieString
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE}=`));
  const value = entry?.slice(CONSENT_COOKIE.length + 1);
  return value === "accepted" || value === "declined" ? value : null;
}

export function readConsent(): ConsentChoice | null {
  if (typeof document === "undefined") return null;
  return parseConsent(document.cookie);
}

const secure = () => (window.location.protocol === "https:" ? "; Secure" : "");

export function saveConsent(choice: ConsentChoice) {
  document.cookie = `${CONSENT_COOKIE}=${choice}; Max-Age=${MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure()}`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Forgets the choice, so the banner is shown again. */
export function clearConsent() {
  document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure()}`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeConsent(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** Use this before loading any optional script, such as analytics. */
export function optionalCookiesAllowed(): boolean {
  return readConsent() === "accepted";
}

/** Pages where the banner must never appear. Handles an optional /en prefix. */
const PRIVATE_PATH =
  /^\/(?:en\/)?(?:dashboard|clients|loans|new-loan|repayments|reports|setup|sign-in|login|access-denied)(?:\/|$)/;

export function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PATH.test(pathname);
}
