import { cache } from "react";
import { getTagProducts } from "@/lib/getHome";
import { getTagArchive, MIN_TAG_PRODUCTS } from "@/config/tagArchives";
import Products from "@/widgets/Products";
import { notFound } from "next/navigation";
import { SITE_URL } from "@/lib/seo";

const PER_PAGE = 24;

// generateMetadata (for the product total) and the page (for its 24 products)
// are served by the same backend call: one lookup per request.
const loadTag = cache((tag, locale, country, page) =>
  getTagProducts({ tag, lang: locale, country, page, paginate: PER_PAGE })
);

const pageNumber = (searchParams) => Math.max(1, parseInt(searchParams?.page, 10) || 1);

// A tag archive is indexable only if it is on the curated allowlist AND has
// enough products — the DEV-00 guardrail (no backend indexable flag exists).
function isIndexable(archive, total) {
  return archive.allowlisted && (total ?? 0) >= MIN_TAG_PRODUCTS;
}

export async function generateMetadata({ params: { lang, tag }, searchParams }) {
  const [locale, country] = lang.split("-");
  const page = pageNumber(searchParams);
  const archive = getTagArchive(tag);
  const data = await loadTag(tag, locale, country, page);
  const total = data?.results?.products?.total ?? 0;
  const index = isIndexable(archive, total);

  return {
    title: `${archive.title}${page > 1 ? ` - ${locale === "ar" ? "صفحة" : "Page"} ${page}` : ""}`,
    description: archive.description,
    metadataBase: new URL(SITE_URL),
    alternates: {
      // Each ?page=N is its own canonical page (it lists different products).
      canonical: `${SITE_URL}/${lang}/collections/${tag}${page > 1 ? `?page=${page}` : ""}`,
      languages: {
        [`en-${country}`]: `/en-${country}/collections/${tag}`,
        [`ar-${country}`]: `/ar-${country}/collections/${tag}`,
        "x-default": `/en-${country}/collections/${tag}`,
      },
    },
    robots: { index, follow: true },
  };
}

export default async function TagArchivePage({ params: { lang, tag }, searchParams }) {
  const [locale, country] = lang.split("-");
  const page = pageNumber(searchParams);
  const archive = getTagArchive(tag);
  const data = await loadTag(tag, locale, country, page);
  const products = data?.results?.products?.data || [];
  const total = data?.results?.products?.total ?? 0;

  // Empty tag → 404 rather than a thin, empty archive. Same for a page number
  // past the last page.
  if (total === 0 || (page > 1 && products.length === 0)) return notFound();

  // Filtered/sorted views are built in the browser (and disallowed in
  // robots.txt); only the default listing is server-rendered.
  const hasFilters = ["sort", "priceMin", "priceMax", "product_category", "sub_category", "type"].some(
    (k) => searchParams?.[k] !== undefined
  );

  const base = `${SITE_URL}/${lang}`;

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: base },
      {
        "@type": "ListItem",
        position: 2,
        name: archive.name,
        item: `${base}/collections/${tag}`,
      },
    ],
  };

  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: archive.name,
    url: `${base}/collections/${tag}${page > 1 ? `?page=${page}` : ""}`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: total,
      itemListElement: products.slice(0, PER_PAGE).map((p, i) => ({
        "@type": "ListItem",
        position: (page - 1) * PER_PAGE + i + 1,
        url: `${base}/products/${p?.slug}`,
        name: p?.product_name,
      })),
    },
  };

  return (
    <main className="min-h-screen pt-[60px] lg:pt-20">
      <script
        id="tag-breadcrumb-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }}
      />
      <script
        id="tag-collection-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, "\\u003c") }}
      />

      <div className="container pt-4 mb-3">
        <h1 className="text-xl lg:text-2xl font-semibold">{archive.name}</h1>
        {archive.introHtml ? (
          <div
            className="mt-2 max-w-3xl text-sm leading-relaxed text-gray-600 [&_a]:underline [&_p]:mb-2"
            dangerouslySetInnerHTML={{ __html: archive.introHtml }}
          />
        ) : (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-gray-600">
            {archive.description}
          </p>
        )}
      </div>

      {/* basePath turns on the plain page links (?page=2, 3 ...) that let
          crawlers reach every product, not only the first 24. */}
      <Products
        slug={tag}
        initialData={hasFilters ? undefined : data}
        initialPage={hasFilters ? 1 : page}
        basePath={`/${lang}/collections/${tag}`}
      />
    </main>
  );
}
