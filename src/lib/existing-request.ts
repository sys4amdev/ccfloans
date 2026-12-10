export type NameMatch = "match" | "partial" | "mismatch";

export const nameMatchLabel: Record<NameMatch, string> = {
  match: "Matches the registered name",
  partial: "Partly matches. Check the registered name",
  mismatch: "Does NOT match the registered name",
};

const normalizeName = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // accents
    .replace(/['’]/g, "") // O'Brien -> obrien
    .replace(/[^a-z0-9\s]/g, " ") // Mary-Ann -> mary ann
    .replace(/\s+/g, " ")
    .trim();

export function compareNames(typed: string, registered: string): NameMatch {
  const a = normalizeName(typed);
  const b = normalizeName(registered);
  if (!a || !b) return "mismatch";
  if (a === b) return "match";

  const wordsA = a.split(" ");
  const wordsB = b.split(" ");
  const setA = new Set(wordsA);
  const setB = new Set(wordsB);
  const aInB = wordsA.every((w) => setB.has(w));
  const bInA = wordsB.every((w) => setA.has(w));

  if (aInB && bInA) return "match"; // same words in a different order
  if (aInB || bInA) return "partial"; // one name is the other plus extra words
  return "mismatch";
}

const rank: Record<NameMatch, number> = { match: 2, partial: 1, mismatch: 0 };

/** The best result across every client record that matched. */
export function bestNameMatch(typed: string, registered: string[]): NameMatch {
  let best: NameMatch = "mismatch";
  for (const name of registered) {
    const m = compareNames(typed, name);
    if (rank[m] > rank[best]) best = m;
  }
  return best;
}

export function requestAlerts(i: {
  differentAccount: boolean;
  nameMatch: NameMatch;
  matchCount: number;
}): string[] {
  const alerts: string[] = [];
  if (i.differentAccount) {
    alerts.push(
      "DIFFERENT PAYOUT ACCOUNT REQUESTED. Do not pay into any account other than the registered one until you have confirmed it by phone on the registered number.",
    );
  }
  if (i.nameMatch === "mismatch") {
    alerts.push(
      "The name entered does not match the registered client. Check the client record before acting.",
    );
  }
  if (i.matchCount > 1) {
    alerts.push(
      "More than one client record matches these details. Check the client register.",
    );
  }
  return alerts;
}

export function requestSubject(
  name: string,
  i: { differentAccount: boolean; nameMatch: NameMatch },
): string {
  const flags: string[] = [];
  if (i.differentAccount) flags.push("DIFFERENT ACCOUNT");
  if (i.nameMatch === "mismatch") flags.push("NAME MISMATCH");
  const prefix = flags.length > 0 ? `${flags.join(" · ")} — ` : "";
  return `${prefix}Existing Client Loan Request — ${name.replace(/[\r\n]+/g, " ")}`;
}
