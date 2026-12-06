// import createNextIntlPlugin from 'next-intl/plugin';
// // const withNextIntl = require('next-intl/plugin')();
// const withNextIntl = createNextIntlPlugin();
// const createNextIntlPlugin = require('next-intl/plugin');
 
// const withNextIntl = createNextIntlPlugin();
const withNextIntl = require('next-intl/plugin')('./src/i18n/request.js');

// Only active when ANALYZE=true (local perf audits); a no-op for normal and
// Cloudflare builds. Run: `ANALYZE=true npx next build`.
const withBundleAnalyzer = require('@next/bundle-analyzer')({
    enabled: process.env.ANALYZE === 'true',
    openAnalyzer: false,
});
// Backend hosts. The dev build (ikkxa-dev Worker, dev.ikkxa.com, `development`
// branch) must talk to the test backend; production (ikkxa-production, `main`)
// uses the live per-country hosts. Cloudflare Workers Builds sets
// WORKERS_CI_BRANCH; CF_PAGES=1 covers the old Pages-based dev project.
const isDevPages =
    process.env.WORKERS_CI_BRANCH === 'development' || process.env.CF_PAGES === '1';
const TEST_API = 'https://test.ikkxa.com/web-api/';
/** @type {import('next').NextConfig} */
const nextConfig = {
    // Don't advertise the framework in every response (audit: X-Powered-By).
    poweredByHeader: false,
    // Baseline browser security headers on every page/route response.
    // frame-ancestors is the only CSP directive enforced: it blocks
    // clickjacking without risking the many third-party scripts (GTM, Meta,
    // TikTok, Tabby, Moyasar) a full script-src policy would have to list.
    async headers() {
        return [
            {
                source: '/:path*',
                headers: [
                    { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
                    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                    // geolocation kept for our own origin only, in case an address picker needs it.
                    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
                ],
            },
        ];
    },
    // NEXT_PUBLIC_* vars are inlined at build time by webpack.
    // They must be present here (or in a tracked .env file) because
    // Cloudflare Pages wrangler.toml [vars] are runtime-only and are
    // NOT available to `next build` for static inlining.
    env: {
        // This `env` block is applied AFTER .env files in Next's DefinePlugin,
        // so a bare value here silently overrides `.env` / `.env.development`.
        // `process.env.X ||` keeps that override from happening: an explicitly
        // set var (local .env, or a build var) wins, otherwise we fall back to
        // the isDevPages defaults below.
        NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL || (isDevPages ? TEST_API : 'https://www.ikkxa.com/web-api/'),
        NEXT_PUBLIC_BASE_URL_IMG: process.env.NEXT_PUBLIC_BASE_URL_IMG || (isDevPages ? 'https://test.ikkxa.com/public/' : 'https://www.ikkxa.com/public/'),
        // Country-dynamic API hosts — selected per request from the
        // NEXT_LOCALE cookie (SA → ksa, AE → uae). See src/utils/fetcher.js
        // and src/app/api/auth/[...nextauth]/route.js (getBaseUrlFromLocale).
        NEXT_PUBLIC_API_BASE_URL_AE: process.env.NEXT_PUBLIC_API_BASE_URL_AE || (isDevPages ? TEST_API : 'https://uae.ikkxa.com/web-api/'),
        NEXT_PUBLIC_API_BASE_URL_SA: process.env.NEXT_PUBLIC_API_BASE_URL_SA || (isDevPages ? TEST_API : 'https://ksa.ikkxa.com/web-api/'),
        // Pages that are cached whole (src/lib/pageLife.js) need somewhere to
        // be kept. Vercel and a Node server (`next start`) have that. The
        // Cloudflare build does not (open-next.config.ts sets no
        // incrementalCache): there such a page would still be built on every
        // visit, and twice over, because Next renders a page two times when
        // it builds it for the cache. So on Cloudflare these pages stay
        // "built per visit", as before. OpenNext marks its inner `next build`
        // with NEXT_PRIVATE_STANDALONE. If an incrementalCache is configured
        // for Cloudflare one day, remove this condition.
        WHOLE_PAGE_CACHE: process.env.NEXT_PRIVATE_STANDALONE === 'true' ? '' : '1',
        // NEXT_PUBLIC_MOYASAR_PUBLIC_API_KEY and NEXT_PUBLIC_MOYASAR_SECRET_API_KEY
        // use pk_live_/sk_live_ prefixes that trigger GitHub push-protection.
        // They are set as encrypted Secrets in the Cloudflare Pages dashboard
        // (Settings → Variables and Secrets) so they are injected at both
        // build time and runtime without being committed to the repo.
        //
        // NEXT_PUBLIC_API_KEY is similarly managed as a Dashboard Secret.
        // If any of these are absent at build time the values will be undefined
        // but the application will still load; payment/API features will degrade.
    },
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'test.ikkxa.com',
                port: '',
            },{
                protocol: 'https',
                hostname: 'ksa.ikkxa.com',
                port: '',
            },{
                protocol: 'https',
                hostname: 'uae.ikkxa.com',
                port: '',
            },{
                protocol: 'https',
                hostname: 'www.ikkxa.com',
                port: '',
            },
            
        ],
        formats: ['image/webp'],
        // Trim the very large breakpoints — no storefront image needs 2K/4K
        // srcset candidates. Fewer variants = fewer optimizer transforms and
        // smaller srcset payloads (DEV-12).
        deviceSizes: [640, 750, 828, 1080, 1200, 1920],
        imageSizes: [32, 64, 128, 256, 384],
        // Cache optimized images at the edge for 24h instead of the 60s default.
        minimumCacheTTL: 60 * 60 * 24,
    },
};

// export default nextConfig;
// export default withNextIntl(nextConfig);
module.exports = withBundleAnalyzer(withNextIntl(nextConfig));

// const withNextIntl = require('next-intl/plugin')('./src/i18n/request.js');

// /** @type {import('next').NextConfig} */
// const nextConfig = {
//   i18n: {
//     locales: ['en', 'ar'], // Support both languages in each domain
//     defaultLocale: 'en',   // Default locale for the primary domain
//     domains: [
//       {
//         domain: 'example.com',  // English domain
//         defaultLocale: 'en',
//       },
//       {
//         domain: 'example.ae',   // Arabic domain
//         defaultLocale: 'ar',
//       },
//     ],
//   },
//   images: {
//     remotePatterns: [
//       {
//         protocol: 'https',
//         hostname: 'test.ikkxa.com',
//         port: '',
//       },
//       {
//         protocol: 'https',
//         hostname: 'www.ikkxa.com',
//         port: '',
//       },
//     ],
//     formats: ['image/webp'],
//   },
// };

// module.exports = withNextIntl(nextConfig);

