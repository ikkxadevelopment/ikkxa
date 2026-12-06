import Link from "next/link";
import { getTranslations } from "next-intl/server";
import Image from "@/components/Image/image";

// Server component. The post is fetched by the page (blogs/[slug]/page.js) and
// passed in, so its heading and text are in the server HTML for search engines
// instead of arriving after a browser-side fetch.
export default async function DetailWidget({ lang, title, author, publishedAt, bannerImg, bodyHtml }) {
  const t = await getTranslations("Index");

  return (
    <section className={`overflow-hidden bg-slate-50 pt-14  pb-12 2xl:pt-[120px] 2xl:pb-[100px]`} id="DetailWidget">
      <div className="container">
        <div className="2xl:px-24 mt-8 mb-8 max-w-[1000px] mx-auto ">
          <p className=" text-primary text-sm font-semibold  leading-none mb-2"><Link href={`/${lang}`} className="uppercase">{t('Home')}</Link> / <Link href={`/${lang}/blogs`} className="uppercase">{t('Blogs')}</Link></p>

          <div className="">
            <h1 className="  text-3xl lg:text-5xl xl:text-6xl font-semibold  lg:leading-normal xl:leading-tight bg-gradient-to-r from-[#242E49]  to-[#242E49] bg-clip-text text-transparent font-condensed mb-1 lg:mb-2">{title}</h1>
            <div className="grid gap-2 grid-cols-1 md:grid-cols-2 text-neutral-500 text-base">
              <div>{publishedAt && `Published by ${author ?? "Author"}`}</div>
              <div className="md:text-right">{publishedAt && `Published on ${new Date(publishedAt).toLocaleDateString('en-GB', { timeZone: "UTC" })}`}</div>
            </div>
          </div>
        </div>
        <div className="aspect-[1454/548] bg-slate-200 relative">
          {bannerImg && <Image src={bannerImg} className="object-cover" fill priority alt={title} />}
        </div>

        <div className="2xl:px-24 py-6 lg:py-14 max-w-[1000px] mx-auto">
          <div className="prose max-w-none" dangerouslySetInnerHTML={{ __html: bodyHtml || "" }}></div>
        </div>
      </div>
    </section>
  );
}
