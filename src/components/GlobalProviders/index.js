"use client";
import { RecoilRoot } from "recoil";
import { SessionProvider } from "next-auth/react";
import fetcher, { fetcherWithToken } from "@/utils/fetcher";
import { SWRConfig, useSWRConfig } from "swr";
import { Suspense, useCallback, useEffect, useRef } from "react";
import { useLocale } from "next-intl";

const CACHE_KEY = "app-cache";

/**
 * Restores the persisted SWR cache, and writes it back on unload.
 *
 * This runs in an effect, inside SWRConfig, rather than from the `provider`
 * itself: SWR reads `provider` *while rendering*, so seeding from localStorage
 * there makes the client's hydration render produce data the server HTML never
 * had — a text mismatch (React #425 → #418) that drops the whole root to client
 * rendering (#423) on every visit after the first, throwing away the server
 * HTML entirely.
 *
 * Seeding one tick later keeps the benefit (cached content paints without
 * waiting on the network) and lets hydration match. The cache map itself is
 * created once and never swapped — handing SWRConfig a *different* provider
 * after mount instead builds a second, empty cache that the already-mounted
 * hooks never revalidate into, which leaves the page permanently blank.
 */
function SwrPersistence({ mapRef }) {
  const { mutate } = useSWRConfig();

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let entries = [];
    try {
      entries = JSON.parse(localStorage.getItem(CACHE_KEY) || "[]");
    } catch {
      entries = []; // corrupt or unavailable (private mode) — start empty
    }

    for (const [key, value] of entries) {
      if (typeof key !== "string" || map.has(key)) continue;
      map.set(key, value);
      // `$len$`/`$ctx$`/`$req$` are useSWRInfinite's internal bookkeeping: read
      // imperatively, no subscribers, so the map write above is enough. Data
      // keys need mutate() to tell the mounted hooks the cache changed.
      const isInternal = key.startsWith("$") && !key.startsWith("$inf$");
      if (!isInternal && value && value.data !== undefined) {
        mutate(key, value.data, { revalidate: false });
      }
    }

    const persist = () => {
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(Array.from(map.entries())));
      } catch {
        // quota exceeded or storage blocked — the cache is an optimisation only
      }
    };
    window.addEventListener("beforeunload", persist);
    return () => window.removeEventListener("beforeunload", persist);
  }, [mapRef, mutate]);

  return null;
}

const GlobalProviders = ({ children, session }) => {
  const lang = useLocale();
  const [locale, country] = lang.split('-');

  // One map for the lifetime of the app, so the cache identity never changes.
  const mapRef = useRef(null);
  if (!mapRef.current) mapRef.current = new Map();
  const provider = useCallback(() => mapRef.current, []);

  return (
    <SWRConfig
      value={{
        revalidateOnFocus: true, // Refreshes the data when the window is refocused
        dedupingInterval: 10000, // Prevents re-fetching the same data within 10 seconds
        // revalidateOnFocus: false,
        revalidateOnReconnect: false,
        fetcher: (resource, init) => fetcherWithToken(resource, init, session, country),
        provider,
      }}
    >
      <SwrPersistence mapRef={mapRef} />
      <SessionProvider session={session} >
      {/* suspense={true} */}
        {/* <Suspense fallback={<div>Loading session...</div>}> */}
          <RecoilRoot>{children}</RecoilRoot>
        {/* </Suspense> */}
      </SessionProvider>
    </SWRConfig>
  );
};

export default GlobalProviders;
