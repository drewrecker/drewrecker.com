/**
 * Pure request validation for the contact endpoint, kept free of imports so
 * `node --test` can load it directly (see validate.test.ts).
 */

export const MAX = { name: 100, email: 200, message: 5000 } as const;

/**
 * ponytail: spam control is a honeypot plus a minimum fill time. The fill time
 * is measured entirely in the visitor's browser, so their clock never has to
 * agree with the server's. Both are stateless, which is what lets this stay a
 * static site with one function.
 * Ceiling: a targeted script that waits and skips the honeypot gets through.
 * Upgrade path is a real rate limiter keyed on IP (Upstash Redis via the
 * Vercel Marketplace) or Vercel BotID, neither of which is worth it until
 * abuse actually shows up.
 */
export const MIN_FILL_MS = 3_000;

export type Verdict =
  /** Honeypot: reply as if sent, send nothing. */
  | { kind: "drop" }
  | { kind: "invalid"; error: string }
  | { kind: "ok"; name: string; email: string; message: string };

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

// Deliberately permissive: the goal is catching typos, not enforcing RFC 5322.
const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

export function validate(body: unknown): Verdict {
  // Valid JSON is not necessarily an object: `null` or `"x"` must not throw.
  if (typeof body !== "object" || body === null) {
    return { kind: "invalid", error: "Malformed request." };
  }
  const b = body as Record<string, unknown>;

  if (str(b.extra) !== "") return { kind: "drop" };

  const name = str(b.name).slice(0, MAX.name);
  const email = str(b.email).slice(0, MAX.email);
  const message = str(b.message).slice(0, MAX.message);

  if (!name || !email || !message) {
    return { kind: "invalid", error: "Name, email, and message are all required." };
  }
  if (!looksLikeEmail(email)) {
    return { kind: "invalid", error: "That email address doesn't look right." };
  }
  // Autofill makes real people this fast, so say so rather than faking success.
  // NaN (missing or garbage) compares false and passes.
  if (Number(b.elapsedMs) < MIN_FILL_MS) {
    return {
      kind: "invalid",
      error: "That was quick! Please wait a moment, then press Send again.",
    };
  }
  return { kind: "ok", name, email, message };
}

export function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c]!,
  );
}
