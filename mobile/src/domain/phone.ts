/**
 * PRD v2.0 §6.1 — Normalize Kenyan/African phone numbers (`07…` -> `+2547…`, `01…` -> `+2541…`).
 */
export function normalizePhone(raw: string): string {
  const stripped = raw.replace(/[\s\-()]/g, "");
  if (stripped.startsWith("07") || stripped.startsWith("01")) {
    return `+254${stripped.slice(1)}`;
  }
  if (stripped.startsWith("254") && !stripped.startsWith("+")) {
    return `+${stripped}`;
  }
  if (!stripped.startsWith("+") && /^\d{9}$/.test(stripped)) {
    return `+254${stripped}`;
  }
  return stripped;
}

export function validatePhone(raw: string): string | null {
  const normalized = normalizePhone(raw);
  const digits = normalized.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    return "Enter a valid phone number (at least 10 digits, e.g. +254712345678).";
  }
  return null;
}
