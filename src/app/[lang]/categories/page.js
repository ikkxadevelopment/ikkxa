
import CategoriesWidget from "@/components/CategoriesWidget";
import { getAllCategories } from "@/lib/getHome";
import { getMetaData } from "@/lib/getMetaData";
import { fitsLocale, pageAlternates, SITE_URL } from "@/lib/seo";
import { builtOnFirstVisit, keepPageBriefly } from "@/lib/pageLife";
import { setRequestLocale } from "next-intl/server";

export const generateStaticParams = builtOnFirstVisit;

const COPY = {
  en: {
    title: "All Categories | Abayas, Jalabiyas & More - IKKXA",
    description:
      "Browse every IKKXA category: abayas, jalabiyas, party wear, kids' fashion and more, with fast delivery across Saudi Arabia and the UAE.",
  },
  ar: {
    title: "جميع الفئات | عبايات وجلابيات وأكثر - IKKXA",
    description:
      "تصفحي جميع فئات IKKXA: عبايات وجلابيات وفساتين سهرة وأزياء الأطفال وغيرها، مع توصيل سريع في السعودية والإمارات.",
  },
};

export async function generateMetadata({params: {lang}}) {
  const locale = lang.split("-")[0];
  const copy = COPY[locale] || COPY.en;
  // The SEO tool's text, when it has a record for this address in this language.
  const msg = (await getMetaData(`${lang}/categories`))?.message || {};
  const title = fitsLocale(msg.tittle, locale, 10) ? msg.tittle : copy.title;
  const description = fitsLocale(msg.desc, locale, 50) ? msg.desc : copy.description;
  const alternates = pageAlternates(lang, "/categories");

    return {
      title,
      description,
      metadataBase: new URL(SITE_URL),
      alternates: { ...alternates, canonical: msg.canonical_url || alternates.canonical },
      openGraph: { title, description, url: `${SITE_URL}/${lang}/categories`, siteName: "IKKXA", type: "website" },
      robots: {
        index: true,
        follow: true,
      },
    };
  }
  

export default async function ProductsPage({params: {lang}}) {
    setRequestLocale(lang);
    const [locale, country] = lang.split('-');
    const data = await getAllCategories(locale, country);
    if (!data) await keepPageBriefly();
    return (
        <main className="py-16 lg:pt-[70px]">
           <CategoriesWidget data={data}/>
        </main>
    );
}