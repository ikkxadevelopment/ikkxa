// Server-only helpers for pages that are cached whole (built on the first
// visit, then kept and refreshed in the background).
import { unstable_cache } from "next/cache";

const BRIEF = 15; // seconds

const brief = unstable_cache(async () => 1, ["short-lived-page"], { revalidate: BRIEF });

// A page cached whole is kept as long as its shortest-lived piece of data.
// Call this when something the page needs could not be loaded (backend
// blocked and no stored copy): the incomplete page is then kept for seconds
// instead of minutes, and the next visitor triggers a fresh attempt. On pages
// that are built on every visit it changes nothing.
export async function keepPageBriefly() {
  try {
    await brief();
  } catch {
    // No cache layer on this platform: nothing is kept anyway.
  }
}

// Export from a page file as `generateStaticParams` to have that page cached
// whole. Nothing is built at deploy time — a deploy never waits on, or fails
// because of, the backend; each address is built on its first visit.
// Undefined (page built on every visit, as before) where there is no store to
// keep pages in: see WHOLE_PAGE_CACHE in next.config.js.
export const builtOnFirstVisit = process.env.WHOLE_PAGE_CACHE ? () => [] : undefined;
