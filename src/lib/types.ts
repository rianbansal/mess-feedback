import type { CategoryKey, Status } from "./constants";
import type { Meal } from "./meals";

/** A feedback row as the dashboard sees it (no identity columns exist). */
export type FeedbackRow = {
  id: string;
  mess_id: string;
  meal_date: string;
  meal: Meal;
  overall_rating: number;
  tags: string[];
  message: string | null;
  message_flagged: boolean;
  is_urgent: boolean;
  status: Status;
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
} & Record<CategoryKey, number | null>;

/** What the student form needs to pre-fill a feedback they already sent. */
export type ExistingFeedback = {
  overall_rating: number;
  tags: string[];
  message: string | null;
  editableUntil: string; // ISO timestamp
  canEdit: boolean;
} & Record<CategoryKey, number | null>;

export type MealStatRow = {
  mess_id: string;
  meal_date: string;
  meal: Meal;
  responses: number;
  rating_sum: number;
  low_count: number;
  urgent_count: number;
} & Record<`${CategoryKey}_sum` | `${CategoryKey}_n`, number>;
