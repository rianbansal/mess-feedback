// Lightweight text checks that run on every custom message, before it is saved.
// Phase 2 adds an AI moderation pass (e.g. masking mess workers' names) on top.

import { URGENT_TAGS } from "./constants";

// Words starting with these are masked. Add to this list as you see new abuse.
const PROFANITY = [
  "fuck", "shit", "bitch", "bastard", "asshole", "cunt", "dickhead",
  "chutiy", "madarchod", "maderchod", "behenchod", "bhenchod", "bsdk",
  "bhosdi", "bhosad", "gandu", "randi", "lauda", "lavda", "lodu",
];
const PROFANITY_RE = new RegExp(`\\b(?:${PROFANITY.join("|")})\\w*`, "gi");

// Personal data students might type by mistake.
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const LONG_NUMBER_RE = /\b\d{8,}\b/g; // phone / roll numbers

// Sickness, foreign objects, pests: needs attention today.
const URGENT_RE =
  /\b(sick|vomit\w*|food ?poison\w*|diarrh\w*|loose motions?|stomach (?:ache|pain|upset)|cockroach\w*|insects?|worms?|maggots?|lizard|rats?|fung\w*|mou?ld\w*|rotten|stone|glass|plastic|hair)\b/i;

export function moderateMessage(raw: string) {
  let flagged = false;
  const clean = raw
    .replace(PROFANITY_RE, (w) => {
      flagged = true;
      return "*".repeat(w.length);
    })
    .replace(EMAIL_RE, "[email removed]")
    .replace(LONG_NUMBER_RE, "[number removed]")
    .replace(/\s+/g, " ")
    .trim();
  return { clean, flagged };
}

export function isUrgent(tags: readonly string[], message: string) {
  return tags.some((t) => (URGENT_TAGS as string[]).includes(t)) || URGENT_RE.test(message);
}
