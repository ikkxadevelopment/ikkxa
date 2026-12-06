// Page metadata (title, description, canonical, H1, intro) from the backend SEO
// tool. Server-only: kept out of lib/getHome because that module is also
// bundled for the browser (client components import its cart and checkout
// helpers), and next/cache and React's cache() exist only on the server.
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { META_DATA } from "@/constants/apiRoutes";
import strapiFetch, { BackendUnavailableError } from "@/utils/strapiFetch";

const SEO_TTL = 300; // seconds, same as the rest of the catalogue data

// The SEO tool answers 400 "No data found" for every address without a record
// (all UAE pages and most Arabic ones today). Next's Data Cache only stores
// 200s, so those lookups would reach the backend on every page view. Cache the
// answer itself instead, "no record" included. A blocked backend throws, and a
// throw is never stored, so a temporary block cannot wipe a page's title.
const fetchMetaData = async (url) =>
  (await strapiFetch(`${META_DATA}${url}`, null, { method: "GET", throwOnBlocked: true })) ?? null;

const cachedMetaData = unstable_cache(fetchMetaData, ["seo-meta-data"], {
  revalidate: SEO_TTL,
  tags: ["catalogue", "seo"],
});

// `url` is the page path without the leading slash, e.g. "en-SA/categories/abayas".
// React cache(): generateMetadata and the page ask for the same record in one
// request; answer both from one lookup.
export const getMetaData = cache(async (url) => {
  try {
    return (await cachedMetaData(url)) ?? undefined;
  } catch (error) {
    // Backend unavailable: pages fall back to their generated title/description.
    if (error instanceof BackendUnavailableError) return undefined;
    // Next's own control-flow errors must propagate.
    if (typeof error?.digest === "string") throw error;
    // No usable cache layer on this platform: ask the backend directly.
    try {
      return (await fetchMetaData(url)) ?? undefined;
    } catch {
      return undefined;
    }
  }
});
