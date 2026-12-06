import { getGlobal, getStoreDetail } from "@/lib/getHome";
import { BackendUnavailableError } from "@/utils/strapiFetch";
import ContactAddress from "@/widgets/ContactAddress";
import ContactBanner from "@/widgets/ContactBanner";
import ContactForm from "@/widgets/ContactForm";
import { pageAlternates, SITE_URL } from "@/lib/seo";
import { builtOnFirstVisit, keepPageBriefly } from "@/lib/pageLife";
import { setRequestLocale } from "next-intl/server";

export const generateStaticParams = builtOnFirstVisit;

export async function generateMetadata({ params: { lang } }) {
    const isAr = lang.startsWith("ar");
    return {
      title: isAr ? "اتصل بنا | IKKXA" : "Contact Us | IKKXA",
      description: isAr
        ? "تواصلي مع فريق IKKXA بخصوص الطلبات والتوصيل والاستبدال، أو زوري أحد متاجرنا."
        : "Get in touch with the IKKXA team about orders, delivery and exchanges, or visit one of our stores.",
      metadataBase: new URL(SITE_URL),
      alternates: pageAlternates(lang, "/contact-us"),
      robots: {
        index: true,
        follow: true,
      },
    };
  }
  
  

export default async function ContactPage({params: {lang}}) {
  setRequestLocale(lang);
  const [locale, country] = lang.split('-');
  // A backend with no store list is a normal answer; a blocked call is not,
  // and a page built without its data must not stay cached.
  let blocked = false;
  const [data, dataAddress] = await Promise.all([
    getGlobal(locale, country),
    getStoreDetail(locale, country).catch((error) => {
      if (!(error instanceof BackendUnavailableError)) throw error;
      blocked = true;
    }),
  ]);
  if (!data || blocked) await keepPageBriefly();
    return (
        <main  className="min-h-screen  pt-[60px] lg:pt-20">
           {/* <ContactForm/> */}
            <ContactBanner data={data}/>
            <ContactAddress data={dataAddress}/>
           
        </main>
    )
}
