import { Inter, Noto_Kufi_Arabic } from "next/font/google";
import "../globals.css";
import Header from "@/components/Header";
import GlobalProviders from "@/components/GlobalProviders";
import Footer from "@/components/Footer";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from 'next-intl/server';
import { Toaster } from "@/components/ui/toaster";
import { getFooter, getGlobal, getMenuData } from "@/lib/getHome";
import { GoogleTagManager } from '@next/third-parties/google'
import { Analytics } from '@vercel/analytics/next';
import MetaPixel from "@/components/MetaPixel";
import { SITE_DEFAULTS, SITE_URL } from "@/lib/seo";
import { keepPageBriefly } from "@/lib/pageLife";

const inter = Inter({
  subsets: ["latin"],
  weight: ['300', '400', '500', '600', '700']
});

const fontArab = Noto_Kufi_Arabic({
  subsets: ['arabic'],
  variable: '--ff-primary',
  weight: ['300', '400', '500', '600', '700']
});



// Site-wide defaults: a page that sets no title or description of its own gets
// these instead of none. There is deliberately no title template — pages
// already end their titles with "IKKXA". og:title is left to each page, so a
// page without one is shared under its own <title>, not the generic one.
export async function generateMetadata({ params: { lang } }) {
  const copy = SITE_DEFAULTS[lang?.split("-")[0]] || SITE_DEFAULTS.en;
  return {
    metadataBase: new URL(SITE_URL),
    title: copy.title,
    description: copy.description,
    openGraph: { siteName: "IKKXA", type: "website" },
  };
}

export default async function RootLayout({
  children,
  modal,
  params: { session, lang, ...params },
}) {
  // Tells next-intl the language from the address. Without it next-intl reads
  // a request header, which forces every page to be rebuilt on every visit.
  setRequestLocale(lang);
  const [locale, country] = lang.split('-');
  // Independent of each other: fetch together, not one after another.
  const [messages, data, footerData, menuData] = await Promise.all([
    getMessages(),
    getGlobal(locale, country),
    getFooter(locale, country),
    getMenuData(locale, country),
  ]);
  // A page built without its header or footer data must not stay cached.
  if (!data || !footerData || !menuData) await keepPageBriefly();
  const direction = locale === "ar" ? "rtl" : "ltr";


  return (
    <html lang={locale} dir={direction}>
      <head>
        <meta property="fb:pixel_id" content={"851173184222165"} />
        {/* Tabby scripts are loaded on demand by the Tabby widgets
            (lib/loadScript), not here: as beforeInteractive scripts they
            blocked every page, including ones with no Tabby widget. */}
        {/* TikTok Pixel — a plain inline <script> so it ships in the
            server-rendered <head> of every page. The stub (the `ttq` queue)
            is set up at once; the TikTok library itself is fetched after the
            page has loaded (or after 5 s at the latest), so it does not
            compete with the page's own content for the network and CPU. */}
        <script
          id="tiktok-pixel"
          dangerouslySetInnerHTML={{
            __html: `!function (w, d, t) {
  w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(
var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script")
;n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};

  var started=false, start=function(){ if(started) return; started=true; ttq.load('DBS24D3C77UDMGNCQV2G'); ttq.page(); };
  if (d.readyState === 'complete') setTimeout(start, 0);
  else w.addEventListener('load', function(){ setTimeout(start, 0); });
  setTimeout(start, 5000);
}(window, document, 'ttq');`,
          }}
        />
      </head>
      <body className={locale === "ar" ? fontArab.className : inter.className}>
        {/* Must live inside <body>: as a direct child of <html> the browser's
            parser relocates it, so the hydrated DOM no longer matches the
            server HTML — React #418, which drops the whole root to client
            rendering (#423). */}
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-TR3CTMHB"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          ></iframe>
        </noscript>
        <GoogleTagManager gtmId="GTM-TR3CTMHB" />
        <NextIntlClientProvider messages={messages}>
          <GlobalProviders session={session} >
            <Header data={data} menu={menuData?.data} />
            {children}
            {modal}
            <Footer data={data} menu={footerData?.data} />
            <Toaster />
          </GlobalProviders>
        </NextIntlClientProvider>
        <Analytics />
        <MetaPixel />

      </body>
    </html>
  );
}
