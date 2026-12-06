import { cache } from "react";
import { notFound } from "next/navigation";
import DetailWidget from "@/widgets/DetailWidget";
import { BLOG } from "@/constants/apiRoutes";
import { getBlog } from "@/lib/getHome";
import strapiFetch from "@/utils/strapiFetch";
import { fitsLocale, htmlExcerpt, SITE_DEFAULTS, SITE_URL } from "@/lib/seo";

// generateMetadata and the page need the same post: one lookup per request.
const loadBlog = cache((slug, locale, country) => getBlog(slug, locale, country));

const clean = (s) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");

const safeDecode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

// The post in the page's language. Many posts are written in one language
// only; then the page shows that version, and `contentLang` says which.
function localizedPost(blog, locale) {
  const versions = Array.isArray(blog?.blog_languages) ? blog.blog_languages : [];
  const version = versions.find((v) => v.lang === locale) || versions[0] || {};
  const contentLang = version.lang || locale;
  const title = clean(version.title) || clean(blog?.title);
  const bodyHtml = version.long_description || blog?.long_description || "";

  const metaTitle = clean(version.meta_title);
  const seoTitle = fitsLocale(metaTitle, contentLang, 15)
    ? /ikkxa/i.test(metaTitle) ? metaTitle : `${metaTitle} | IKKXA`
    : `${title} | IKKXA`;

  // The backend's meta description is sometimes in the other language or just
  // a list of keywords; fall back to the post's summary, then to its text.
  const metaDescription = clean(version.meta_description);
  const summary = clean(version.short_description) || clean(blog?.short_description);
  const description = fitsLocale(metaDescription, contentLang, 50)
    ? metaDescription
    : (summary.length >= 50 && htmlExcerpt(summary, 160)) ||
      htmlExcerpt(bodyHtml, 160) ||
      (SITE_DEFAULTS[contentLang] || SITE_DEFAULTS.en).description;

  return { title, bodyHtml, seoTitle, description, contentLang, languages: versions.map((v) => v.lang) };
}

export async function generateMetadata({ params: { slug, lang } }) {
  const [locale, country] = lang.split("-");
  const data = await loadBlog(slug, locale, country);
  const blog = data?.results?.blog;
  if (!blog) return {};
  const post = localizedPost(blog, locale);
  const path = `/blogs/${blog.slug || slug}`;
  // A page that only repeats another language's text points at that version,
  // and only the languages the post really exists in are listed as alternates.
  const canonical = `${SITE_URL}/${post.contentLang}-${country}${path}`;
  const available = post.languages.filter((l) => l === "en" || l === "ar");
  const languages = Object.fromEntries(available.map((l) => [`${l}-${country}`, `/${l}-${country}${path}`]));
  if (available.length) {
    languages["x-default"] = `/${available.includes("en") ? "en" : available[0]}-${country}${path}`;
  }
  const image = blog.banner_img || blog.thumbnail;

  return {
    title: post.seoTitle,
    description: post.description,
    metadataBase: new URL(SITE_URL),
    alternates: { canonical, languages },
    openGraph: {
      type: "article",
      url: canonical,
      siteName: "IKKXA",
      title: post.seoTitle,
      description: post.description,
      images: image ? [{ url: image, alt: post.title }] : [],
      publishedTime: blog.created_at || undefined,
      modifiedTime: blog.updated_at || undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: post.seoTitle,
      description: post.description,
      images: image ? [{ url: image, alt: post.title }] : [],
    },
    robots: { index: true, follow: true },
  };
}

export default async function BlogPostPage({ params: { slug, lang } }) {
  const [locale, country] = lang.split("-");
  const data = await loadBlog(slug, locale, country);
  const blog = data?.results?.blog;

  if (!blog) {
    // The backend answers 500 both for a post that does not exist and when it
    // is failing, so "no post" alone cannot mean 404 — Google drops pages that
    // answer 404. Ask for the blog list, uncached: if the backend is blocked
    // this throws (a temporary error); if it answers, the backend is up and
    // the post is missing, unless the list itself names it.
    const list = await strapiFetch(
      `${BLOG}?page=1&lang=${locale}&sort=newest`,
      null,
      { method: "GET", cache: "no-store", throwOnBlocked: true },
      country
    );
    const listed = list?.results?.blogs?.data?.some((item) => item?.slug === safeDecode(slug));
    if (list?.results?.blogs && !listed) return notFound();
    throw new Error(`Blog post could not be loaded: ${slug}`);
  }

  const post = localizedPost(blog, locale);
  const base = `${SITE_URL}/${lang}`;
  const url = `${SITE_URL}/${post.contentLang}-${country}/blogs/${blog.slug || slug}`;
  const image = blog.banner_img || blog.thumbnail;
  const author = blog.user?.full_name;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.description,
      image: image || undefined,
      datePublished: blog.created_at || undefined,
      dateModified: blog.updated_at || blog.created_at || undefined,
      inLanguage: post.contentLang,
      mainEntityOfPage: url,
      author: author
        ? { "@type": "Person", name: author }
        : { "@type": "Organization", name: "IKKXA", url: SITE_URL },
      publisher: {
        "@type": "Organization",
        name: "IKKXA",
        logo: { "@type": "ImageObject", url: `${SITE_URL}/images/logo.png` },
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: locale === "ar" ? "الرئيسية" : "Home", item: base },
        { "@type": "ListItem", position: 2, name: locale === "ar" ? "المدونة" : "Blog", item: `${base}/blogs` },
        { "@type": "ListItem", position: 3, name: post.title, item: url },
      ],
    },
  ];

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <DetailWidget
        lang={lang}
        title={post.title}
        author={author}
        publishedAt={blog.created_at}
        bannerImg={blog.banner_img}
        bodyHtml={post.bodyHtml}
      />
    </main>
  );
}
