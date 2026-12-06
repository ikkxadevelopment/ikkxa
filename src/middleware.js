
import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

const middleware = async (req, ev) => {
  // NOTE: previously called getToken() here, but the result was never used
  // (isProtectedRoute was set but never gated anything) and getToken() uses
  // NextAuth's default JWE decode which crashes on Cloudflare Workers
  // (`crypto.createCipheriv is not implemented yet`). Removed for safety.

  // Non-production hosts (dev/test/pos/preview/localhost) must never be indexed
  // (DEV-06). robots.txt blocks crawling; this header stops indexing even if a
  // page is already linked or was crawled before robots was tightened.
  const PROD_HOSTS = ['www.ikkxa.com', 'ikkxa.com'];
  const host = (req.headers.get('host') || '').split(':')[0].toLowerCase();
  const isNonProdHost = !PROD_HOSTS.includes(host);
  const applyNoindex = (res) => {
    if (isNonProdHost && res) {
      res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    }
    return res;
  };

  // Cookies carry the Secure flag whenever the visitor is on HTTPS (always, in
  // production). Not on plain-http local development, where some browsers
  // refuse to store a Secure cookie and the app needs NEXT_LOCALE to work.
  const isHttps = (req.headers.get('x-forwarded-proto') || req.nextUrl.protocol || '').startsWith('https');
  const countryCookie = {
    path: '/',
    maxAge: 60 * 60 * 24 * 365, // 1 year
    sameSite: 'lax',
    secure: isHttps,
  };
  // Same for the NEXT_LOCALE cookie that next-intl sets.
  const intlMiddleware = createMiddleware({ ...routing, localeCookie: { secure: isHttps } });

  // Extract current locale & country from the URL (e.g., /en-SA)
  const pathname = req.nextUrl.pathname;
  const localeCountryMatch = pathname.match(/^\/(en|ar)-([A-Z]{2})/);
  const urlLocale = localeCountryMatch?.[1] || 'en';
  const urlCountry = localeCountryMatch?.[2];

  // 1. Check cookie (manual override)
  const cookieCountry = req.cookies.get("country")?.value;

  // 2. Check geo (if no cookie) and limit to AE or SA only
  const geoCountryRaw = req.geo?.country || 'SA';
  const geoCountry = ['AE', 'SA'].includes(geoCountryRaw) ? geoCountryRaw : 'SA';

  const finalCountry = urlCountry || cookieCountry || geoCountry;
  const expectedPrefix = `/${urlLocale}-${finalCountry}`;

  // Allow request to proceed if URL already has correct locale-country
  if (pathname.startsWith(expectedPrefix)) {
    const response = intlMiddleware(req, ev);

    // Set cookie if not present but URL includes country
    if (!cookieCountry && urlCountry) {
      response.cookies.set("country", urlCountry, countryCookie);
    }

    return applyNoindex(response);
  }

  // Only redirect if URL doesn't have locale-country
  const cleanedPath = pathname.replace(/^\/(en|ar)(-[A-Z]{2})?/, '');
  const redirectUrl = new URL(`${expectedPrefix}${cleanedPath}`, req.url);
  const response = NextResponse.redirect(redirectUrl);

  // Set cookie for first time
  if (!cookieCountry && urlCountry) {
    response.cookies.set("country", urlCountry, countryCookie);
  }

  return applyNoindex(response);
};

export default middleware;

export const config = {
  matcher: [
    '/',
    '/(en-SA|en-AE|ar-SA|ar-AE)/:path*',
    '/((?!api|_next|_vercel|.*\\..*).*)'
  ]
};

/*-------------------last one start--------------*/
// import { getToken } from "next-auth/jwt";
// import createMiddleware from "next-intl/middleware";
// import { routing } from "@/i18n/routing";
// import { NextResponse } from "next/server";

// const middleware = async (req, ev) => {
//   const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

//   const protectedPaths = ['/profile', '/orders'];
//   const isProtectedRoute = protectedPaths.some((path) =>
//     req.nextUrl.pathname.includes(path)
//   );

//   // Check geo location
//   const countryCode = req.geo?.country || 'SA'; // Default to Saudi Arabia if geo is unavailable


//   const currentLocale = req.nextUrl.pathname.startsWith('/ar') ? 'ar' : 'en';
//   const newPathname = /${currentLocale}-${countryCode};

//   if (!req.nextUrl.pathname.startsWith(newPathname)) {
//     return NextResponse.redirect(new URL(newPathname, req.url));
//   }

//   return createMiddleware(routing)(req, ev);
// };

// export default middleware;

// export const config = {
//   matcher: [
//     '/',
//     '/(en-SA|en-AR|ar-SA|ar-AE)/:path*',
//     '/((?!api|_next|_vercel|.\\..).*)'
//   ]
// };
/*--------------Last one end---------------------*/
