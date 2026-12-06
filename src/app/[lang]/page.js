import WidgetBlocks from "@/components/WidgetBlocks";
import { getHomeProducts } from "@/lib/getHome";
import { getMetaData } from "@/lib/getMetaData";
import { fitsLocale, SITE_URL } from "@/lib/seo";
import { builtOnFirstVisit, keepPageBriefly } from "@/lib/pageLife";
import { setRequestLocale } from "next-intl/server";

export const generateStaticParams = builtOnFirstVisit;

const HOME_COPY = {
  SA: {
    en: {
      title: "Premium Abayas, Jalabiyas & Partywear Online | Shop Now - IKKXA",
      h1: "Abayas, Jalabiyas & Occasion Wear in Saudi Arabia",
      description:
        "Shop abayas, jalabiyas, party wear and kids' fashion at IKKXA, with fast delivery across Saudi Arabia, easy exchanges and Tabby instalments.",
    },
    ar: {
      title: "عبايات وجلابيات وفساتين سهرة أونلاين في السعودية | IKKXA",
      h1: "عبايات وجلابيات وفساتين مناسبات في السعودية",
      description:
        "تسوقي العبايات والجلابيات وفساتين السهرة وأزياء الأطفال من IKKXA مع توصيل سريع في جميع أنحاء السعودية واستبدال سهل والتقسيط مع تابي.",
    },
  },
  AE: {
    en: {
      title: "Abayas, Jalabiyas & Partywear Online in the UAE | IKKXA",
      h1: "Abayas, Jalabiyas & Occasion Wear in the UAE",
      description:
        "Shop abayas, jalabiyas, party wear and kids' fashion at IKKXA, with fast delivery across Dubai, Abu Dhabi and the UAE, easy exchanges and Tabby instalments.",
    },
    ar: {
      title: "عبايات وجلابيات وفساتين سهرة أونلاين في الإمارات | IKKXA",
      h1: "عبايات وجلابيات وفساتين مناسبات في الإمارات",
      description:
        "تسوقي العبايات والجلابيات وفساتين السهرة وأزياء الأطفال من IKKXA مع توصيل سريع في دبي وأبوظبي وجميع أنحاء الإمارات واستبدال سهل والتقسيط مع تابي.",
    },
  },
};

const homeCopy = (lang) => {
  const [locale, country] = lang.split("-");
  return (HOME_COPY[country] || HOME_COPY.SA)[locale] || HOME_COPY.SA.en;
};

export async function generateMetadata({ params: { lang } }) {
  const seoData = await getMetaData(lang);
  const msg = seoData?.message || {};
  const copy = homeCopy(lang);
  const locale = lang.split("-")[0];
  // Use the SEO tool's text only when it is in the page's language: the
  // Arabic homepages have no record of their own (or an English one), and an
  // Arabic page must not carry an English title.
  const title = fitsLocale(msg.tittle, locale, 10) ? msg.tittle : copy.title;
  // The SEO tool's description currently repeats the title; only use it when
  // it actually says something more.
  const description =
    fitsLocale(msg.desc, locale, 50) && msg.desc.trim() !== title.trim() ? msg.desc : copy.description;
  const image = msg.image || undefined;

  return {
    title,
    description,
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: msg.canonical_url || `${SITE_URL}/${lang}`,
      languages: {
        "en-SA": `/en-SA`,
        "ar-SA": `/ar-SA`,
        "en-AE": `/en-AE`,
        "ar-AE": `/ar-AE`,
        "x-default": `/en-SA`,
      },
    },
    openGraph: {
      type: "website",
      url: `${SITE_URL}/${lang}`,
      siteName: "IKKXA",
      images: image ? [image] : [],
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [{ url: image, alt: title }] : [],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function Home({ params: { lang } }) {
  // const categories  =  await getCategories()
  setRequestLocale(lang);
  const [locale, country] = lang.split("-");
  const products = await getHomeProducts(locale, country);
  // An empty homepage (backend blocked, no stored copy) must not stay cached.
  if (!products) await keepPageBriefly();

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "IKKXA",
      url: SITE_URL,
      logo: `${SITE_URL}/images/logo.png`,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "IKKXA",
      url: `${SITE_URL}/${lang}`,
      inLanguage: locale,
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/${lang}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];

  return (
    <main className="min-h-screen pt-[58px] lg:pt-[70px]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      {/* The banner slider is the visual headline; this is its text equivalent. */}
      <h1 className="sr-only">{homeCopy(lang).h1}</h1>
      {/* <OfferCategoriesSlider/> */}
      {/* <OfferCategoriesSlider/>
      <BannerSlider/>
      <CategoriesSlider data={""}/> */}
      {/* <ProductsSlider data={products?.components["flash_products-4"]} flashSale={true} /> */}
      {/* <OfferBanner/>
      <ProductsSlider />
      <BudgetWidget/> */}
      <WidgetBlocks widgets={products?.results?.components} />
      {/* <OfferBanner/> */}
    </main>
  );
}
