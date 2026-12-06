import PartnersWidget from "@/widgets/PartnersWidget";
import { pageAlternates, SITE_URL } from "@/lib/seo";
import { builtOnFirstVisit } from "@/lib/pageLife";
import { setRequestLocale } from "next-intl/server";

export const generateStaticParams = builtOnFirstVisit;

const COPY = {
  en: {
    title: "Our Partners | Retail & Marketplace Partners - IKKXA",
    description:
      "Meet IKKXA's retail and marketplace partners, including Amazon, Noon, Namshi, 6th Street, Centrepoint, Trendyol and more.",
  },
  ar: {
    title: "شركاؤنا من المتاجر والمنصات | IKKXA",
    description:
      "تعرّفي على شركاء IKKXA من المتاجر والمنصات الإلكترونية، ومنهم أمازون ونون ونمشي و6th Street وسنتربوينت وترينديول وغيرها.",
  },
};

export async function generateMetadata({ params: { lang } }) {
  const { title, description } = COPY[lang.split("-")[0]] || COPY.en;
  return {
    title,
    description,
    metadataBase: new URL(SITE_URL),
    alternates: pageAlternates(lang, "/partners"),
    openGraph: { title, description, url: `${SITE_URL}/${lang}/partners`, siteName: "IKKXA", type: "website" },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function PartnersPage({ params: { lang } }) {
  setRequestLocale(lang);
  return (
    <main className=" pt-[60px] lg:pt-20">
      <PartnersWidget locale={lang.split("-")[0]} />
    </main>
  );
}
