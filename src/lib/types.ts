import type { CategoryKey, Status } from "./constants";
import type { Meal } from "./meals";

/** Students have no `users` row, so only staff and admins have a role. */
export type Role = "staff" | "admin";

/** A row of the `users` table (staff and admins only). */
export type AppUser = {
  id: string;
  email: string;
  role: Role;
  full_name: string | null;
  mess_ids: string[];
  is_active: boolean;
};

/** A review as the dashboard sees it. No author columns: nobody can read them. */
export type ReviewRow = {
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

/** What the student form needs to pre-fill a review they already sent. */
export type ExistingReview = {
  overall_rating: number;
  tags: string[];
  message: string | null;
  editableUntil: string; // ISO timestamp
  canEdit: boolean;
  messName: string;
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

export type Mess = { id: string; name: string; location: string | null; is_active: boolean };
