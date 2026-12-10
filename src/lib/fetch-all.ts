/**
 * Supabase's API returns at most 1000 rows per request. For dashboard queries
 * that can grow past that (many messes × days × meals), fetch page by page.
 * The query passed in MUST have a stable .order(), or pages can overlap.
 */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pageSize = 1000,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) {
      console.error("[fetchAll]", error.message);
      break;
    }
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}
