// Shared lists used by the student form, the server and the dashboard.
// If you change ISSUE_TAGS, also update the check constraint in
// supabase/migrations/0001_init.sql.

export const ISSUE_TAGS = [
  "Too salty",
  "Too spicy",
  "Cold food",
  "Undercooked",
  "Ran out of food",
  "Foreign object found",
  "Unclean utensils",
  "Long queue",
] as const;
export type IssueTag = (typeof ISSUE_TAGS)[number];

/** Tags that always make a feedback "urgent". */
export const URGENT_TAGS: IssueTag[] = ["Foreign object found", "Unclean utensils"];

export const CATEGORIES = [
  { key: "taste", label: "Taste" },
  { key: "quantity", label: "Quantity" },
  { key: "hygiene", label: "Hygiene" },
  { key: "temperature", label: "Temperature" },
  { key: "service", label: "Service" },
] as const;
export type CategoryKey = (typeof CATEGORIES)[number]["key"];

export const STATUSES = [
  { key: "new", label: "New" },
  { key: "acknowledged", label: "Acknowledged" },
  { key: "in_progress", label: "In progress" },
  { key: "resolved", label: "Resolved" },
] as const;
export type Status = (typeof STATUSES)[number]["key"];

export const RATING_WORDS = ["", "Terrible", "Bad", "Okay", "Good", "Great"];

export const MESSAGE_MAX = 500;

/** Students can edit their feedback for this long after first submitting. */
export const EDIT_WINDOW_MS = 2 * 60 * 60 * 1000;
