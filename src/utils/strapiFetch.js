import getBaseUrl from "@/hooks/getBaseUrl";
import qs from "qs";

// On Cloudflare Workers every visitor's SSR request reaches the backend
// (Hostinger shared hosting) from the same few Cloudflare IPs, and its firewall
// bans them for a few minutes after ~20 uncached hits ("403 Blocked" → empty
// home page / 404 product pages). Cache public GETs at the Cloudflare edge so
// the backend sees ~1 request per URL per minute instead of one per visitor.
//
// On Vercel/Node the same job is done by Next's Data Cache: callers pass
// `next: { revalidate, tags }` (see lib/getHome), which stores each 200
// response and, once it is older than `revalidate`, keeps serving it while a
// fresh copy is fetched in the background. A blocked refresh therefore leaves
// the previous copy in place instead of failing the page. Blocked requests
// with no stored copy are retried here, on every platform.
//
// This uses the Cache API rather than fetch's `cf.cacheTtl`: the backend sends
// `Set-Cookie: ikkxa_session=...` on every API response, and Cloudflare never
// caches a response that sets a cookie. The cached copy is stored without it.
//
// Even through Cloudflare's proxy the firewall still blocks some Worker
// requests, so blocked requests are retried and, if still blocked, answered
// from a 24h copy of the last good response instead of 404 / an empty page.
const edgeCache =
    typeof navigator !== "undefined" &&
    navigator.userAgent === "Cloudflare-Workers" &&
    typeof caches !== "undefined"
        ? caches.default
        : null;
const EDGE_CACHE_TTL = 60;
// Last good copy, served when the backend refuses the Worker.
const STALE_CACHE_TTL = 60 * 60 * 24;
const RETRY_DELAYS_MS = [300, 800];

// The firewall's blocks are intermittent ("403 Blocked", 429, Cloudflare
// 52x), so these are worth retrying. Real API errors (404/422 "Product not
// found") are not, and must never be answered from the stale copy.
const isBlocked = (status) => status === 403 || status === 429 || status >= 500;

// A 500 with a JSON body is the backend application failing on that record
// (for example a product whose data is incomplete): it fails the same way
// every time and takes seconds to do so. It is still reported as "backend
// unavailable" — never as "not found" — but asking again only adds load.
const isAppError = (res) =>
    res.status === 500 && (res.headers.get("content-type") || "").includes("application/json");

const shouldRetry = (res) => isBlocked(res.status) && !isAppError(res);

const attempt = async (url, init) => {
    try {
        return await fetch(url, init);
    } catch (error) {
        // Next's own control-flow errors (they carry a `digest`) must
        // propagate; anything else is a network error / connection reset:
        // treat it like a 503.
        if (typeof error?.digest === "string") throw error;
        return new Response(null, { status: 503 });
    }
};

const retry = async (url, init) => {
    let res;
    for (const delay of RETRY_DELAYS_MS) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        // React memoises identical GETs for the length of a server render,
        // so repeating the same call would hand back the same blocked
        // response without touching the network. Passing a signal opts a
        // call out of that, so every retry is a real request. (Next's
        // Data Cache key ignores the signal, so caching is unaffected.)
        res = await attempt(url, { ...init, signal: new AbortController().signal });
        if (!shouldRetry(res)) break;
    }
    return res;
};

// Retries already under way, by address. While the backend is blocking,
// several renders usually want the same address at once (every page needs the
// menu and footer, and a page that is cached whole is rendered twice when it
// is first built). They share one round of retries instead of each adding its
// own to the burst that caused the block. Every caller still makes its own
// first request: that is what registers the data with Next's cache.
const retriesUnderWay = new Map();
const NO_BODY = new Set([101, 204, 205, 304]);

const fetchWithRetry = async (url, init) => {
    const first = await attempt(url, init);
    if (!shouldRetry(first)) return first;
    // Not on Cloudflare Workers: a promise there must not be shared between
    // two visitors' requests.
    if (edgeCache) return retry(url, init);

    let underWay = retriesUnderWay.get(url);
    if (!underWay) {
        underWay = retry(url, init)
            .then(async (res) => ({
                status: res.status,
                type: res.headers.get("content-type"),
                body: await res.arrayBuffer(),
            }))
            .finally(() => retriesUnderWay.delete(url));
        retriesUnderWay.set(url, underWay);
    }
    const { status, type, body } = await underWay;
    return new Response(NO_BODY.has(status) ? null : body, {
        status,
        headers: type ? { "content-type": type } : undefined,
    });
};

const fetchEdgeCached = async (url, requestHeaders) => {
    const key = new Request(url);
    const staleKey = new Request(`${url}${url.includes("?") ? "&" : "?"}__stale=1`);
    const hit = await edgeCache.match(key);
    if (hit) return hit;

    const res = await fetchWithRetry(url, { method: "GET", headers: requestHeaders });
    if (!res.ok) {
        if (isBlocked(res.status)) {
            const stale = await edgeCache.match(staleKey);
            if (stale) return stale;
        }
        return res;
    }

    // Buffer the body once instead of tee-ing the stream (clone() + put()
    // stalls when the same URL is fetched concurrently, e.g. by
    // generateMetadata and the page).
    const body = await res.text();
    const contentType = res.headers.get("Content-Type") || "application/json";
    const cacheFor = (ttl) => ({ "Content-Type": contentType, "Cache-Control": `public, max-age=${ttl}` });
    await Promise.all([
        edgeCache.put(key, new Response(body, { headers: cacheFor(EDGE_CACHE_TTL) })),
        edgeCache.put(staleKey, new Response(body, { headers: cacheFor(STALE_CACHE_TTL) })),
    ]);
    return new Response(body, { headers: cacheFor(EDGE_CACHE_TTL) });
};

// The web-api throttles per IP (Laravel `throttle:api`, 60 req/min). Server
// renders reach it from a few shared Cloudflare/Vercel IPs, so busy minutes hit
// 429. When STOREFRONT_API_KEY is set (server-only secret, never NEXT_PUBLIC),
// it is sent so the backend can exempt the storefront's own servers from that
// limit. Harmless until the backend checks it.
// Read on every call, not at module load: on Cloudflare (OpenNext) Worker
// secrets are only copied into process.env once a request is being handled.
const getStorefrontKey = () =>
    typeof window === "undefined" ? process.env.STOREFRONT_API_KEY : undefined;

export class BackendUnavailableError extends Error {
    constructor(status, url) {
        super(`Backend unavailable (${status}) for ${url}`);
        this.name = "BackendUnavailableError";
        this.status = status;
    }
}

// `throwOnBlocked`: for pages that would otherwise call notFound() on a missing
// response (product, CMS, collection). A rate-limited/blocked backend must
// surface as a temporary server error, not a 404 — Google drops pages that
// answer 404.
const strapiFetch = async (slug, urlParamsObject, options, country) => {
    const baseUrl = getBaseUrl(country);
    const queryString = qs.stringify(urlParamsObject);
    const url = `${baseUrl}${slug}${queryString ? `?${queryString}` : ""}`;
    const { throwOnBlocked, ...fetchOptions } = options || {};
    const storefrontKey = getStorefrontKey();
    // `Accept: application/json` makes the backend answer its own errors in
    // JSON. Without it a failing record comes back as an HTML error page,
    // which cannot be told apart from the hosting's "busy" pages (isAppError).
    const headers = {
        Accept: "application/json",
        ...(fetchOptions.headers || {}),
        ...(storefrontKey ? { "X-Storefront-Key": storefrontKey } : {}),
    };

    // Never edge-cache per-user responses.
    const isPublicGet =
        (!fetchOptions.method || fetchOptions.method.toUpperCase() === "GET") &&
        !fetchOptions.headers?.Authorization;

    const init = { ...fetchOptions, headers };
    // `cache: "no-store"` asks for the backend's answer right now (used to
    // tell "backend down" from "not found"), so it skips the edge cache too.
    const res = !isPublicGet
        ? await fetch(url, init)
        : edgeCache && fetchOptions.cache !== "no-store"
            ? await fetchEdgeCached(url, headers)
            : await fetchWithRetry(url, init);

    if (!res.ok) {
        if (throwOnBlocked && isBlocked(res.status)) {
            console.error(`[strapiFetch] ${res.status} from backend: ${url}`);
            throw new BackendUnavailableError(res.status, url);
        }
        return undefined;
    }

    return res.json();
};

export default strapiFetch;
