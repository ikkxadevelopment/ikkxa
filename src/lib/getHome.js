import {
  FILTER,
  HOME,
  SINGLE_PRODUCT,
  ADD_CART,
  DELETE_CART,
  GET_CART,
  UPDATE_CART,
  ADD_WISHLIST,
  GLOBAL,
  CATEGORIES,
  CMS,
  FOOTER_DATA,
  STORE_DATA,
  SITE_MAP,
  MENU_DATA,
  SYSTEM_DATA_APP,
  FILTER_PRODUCTS,
  BLOG,
  BLOG_DETAIL,
} from "@/constants/apiRoutes";
import getBaseUrl from "@/hooks/getBaseUrl";
import { deleteFetcher, apiFetcher } from "@/utils/fetcher";
import strapiFetch from "@/utils/strapiFetch";
import axios from "axios";
import { getSession } from "next-auth/react";

// Public catalogue data is cached instead of being fetched on every page
// view. Uncached, each page cost 4-5 backend calls, which made the server slow
// (~2 s) and tripped the backend's per-IP rate limit — the source of the
// intermittent "product not found" pages.
//
// On Vercel/Node this is Next's Data Cache: a copy older than `revalidate` is
// still served while a fresh one is fetched in the background, so a blocked
// backend call leaves the page on its previous data. Cloudflare Workers use the
// edge cache in utils/strapiFetch instead and ignore `next`.
//
// Never use these options for per-user data (cart, orders, account).
// `tags` allow targeted invalidation with revalidateTag(); POST /api/revalidate
// clears everything at once.
const CATALOGUE_TTL = 300; // seconds
// Price and stock live on the product record: keep it fresher (this matches
// the Cloudflare edge TTL).
const PRODUCT_TTL = 60;

const cachedGet = (tag, revalidate = CATALOGUE_TTL) => ({
  method: "GET",
  next: { revalidate, tags: tag ? ["catalogue", tag] : ["catalogue"] },
});

const options = cachedGet();

const getPostOptions = (method, token = null) => {
  const options = {
    method: method, //['POST' or 'PUT' or 'GET' or 'DELETE' ]
    headers: {
      "Content-Type": "application/json",
    },
  };

  // Only add the Authorization header if the token is provided
  if (token) {
    options.headers.Authorization = `Bearer ${token}`;
  }

  return options;
};

const getDaleteOptions = (token = null) => {
  const options = {
    method: "DLETE",
    headers: {
      "Content-Type": "multipart/form-data",
    },
  };

  // Only add the Authorization header if the token is provided
  if (token) {
    options.headers.Authorization = `Bearer ${token}`;
  }

  return options;
};

// export async function getCategories(lang, country) {
//   const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
//   const url = `${HOME}lang=${lang}`;
//   const urlParamsObject = {
//     page: 3,
//   };
//   const data = await strapiFetch(url, urlParamsObject, options, country);
//   return data;
// }

export async function getHomeProducts(lang, country) {

  const url = `${HOME}lang=${lang}`;
  const urlParamsObject = null;
  const data = await strapiFetch(url, urlParamsObject, cachedGet("home"), country);
  return data;
}

export async function getGlobal(lang, country) {
  // const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
  const url = `${GLOBAL}${lang}`;
  const urlParamsObject = null;
  const data = await strapiFetch(url, urlParamsObject, cachedGet("global"), country);
  return data;
}

export async function getStoreDetail(lang, country) {
  // const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
  const url = `${STORE_DATA}${lang}`;
  
  const urlParamsObject = null;
  // Returns undefined when the backend has no store list ("No data found");
  // throws when the backend is blocked, so the two can be told apart.
  const data = await strapiFetch(url, urlParamsObject, { ...options, throwOnBlocked: true }, country);
  return data;
}


export async function getSitemap(lang, country) {
  // const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
  const url = `${SITE_MAP}${lang}`;
  
  const urlParamsObject = null;
  const data = await strapiFetch(url, urlParamsObject, options, country);
  return data;
}



export async function getAllCategories(lang, country) {
  // const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
  const url = `${CATEGORIES}${lang}`;
  const urlParamsObject = null;
  const data = await strapiFetch(url, urlParamsObject, cachedGet("categories"), country);
  return data;
}
export async function getCms(slug,lang, country) {
  // const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
  const url = `${CMS}/${slug}?lang=${lang}`;
  const urlParamsObject = null;
  const data = await strapiFetch(url, urlParamsObject, { ...cachedGet("cms"), throwOnBlocked: true }, country);
  return data;
}

// One page of the blog list — the same request the BlogListing widget makes
// in the browser — so the post links are in the server HTML.
export async function getBlogs(lang, country, page = 1) {
  return strapiFetch(`${BLOG}?page=${page}&lang=${lang}&sort=newest`, null, cachedGet("blog"), country);
}

// One blog post. `slug` comes straight from the address, so it is already
// URL-encoded. Returns undefined for a missing post AND for a failed call: the
// backend answers 500 in both cases (see blogs/[slug]/page.js).
export async function getBlog(slug, lang, country) {
  return strapiFetch(`${BLOG_DETAIL}/${slug}?lang=${lang}`, null, cachedGet("blog"), country);
}

export async function getFooter(lang, country) {
  // const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
  const url = `${FOOTER_DATA}?lang=${lang}`;
  const urlParamsObject = null;
  const data = await strapiFetch(url, urlParamsObject, cachedGet("footer"), country);
  return data;
}

export async function getSocialData(lang, country) {
  // Base URL (AE/SA) is resolved inside strapiFetch via getBaseUrl(country).
  const url = `${SYSTEM_DATA_APP}?lang=${lang}`;
  const urlParamsObject = null;
  const data = await strapiFetch(url, urlParamsObject, options, country);
  return data;
}

export async function getMenuData(lang, country) {
  // const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
  const url = `${MENU_DATA}?lang=${lang}`;
  const urlParamsObject = null;
  const data = await strapiFetch(url, urlParamsObject, cachedGet("menu"), country);
  return data;
}


// getMetaData lives in lib/getMetaData (server-only: it needs next/cache, and
// this module is also bundled for the browser).

// export async function getFilter(slug, country) {
//   const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
//   const url = `${FILTER}?slug=${slug}`;
//   const urlParamsObject = {};
//   const data = await strapiFetch(url, urlParamsObject, options, country);
//   if (data.status === "fulfilled") {
//     const result = data.result;
//     console.log(result);
//     return result;
//     // Do something with result
//   } else {
//     console.error("Error:");
//   }
// }

export async function getSingleProduct(slug, lang, country) {
  // const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;
  const url = `${SINGLE_PRODUCT}/${slug}?lang=${lang}`;
  const urlParamsObject = null;
  // Throttled backend → error (temporary), not undefined (→ 404).
  const data = await strapiFetch(url, urlParamsObject, { ...cachedGet("product", PRODUCT_TTL), throwOnBlocked: true }, country);
  return data;
}

// Server-side fetch of one page of a category listing, with the same default
// query the client (widgets/Products/useProducts) uses, so the first page of
// products is in the server HTML instead of arriving after JavaScript.
export async function getCategoryProducts({ slug, lang, country, page = 1, paginate = 24 }) {
  const query = new URLSearchParams({
    slug,
    sort: "newest",
    paginate: String(paginate),
    page: String(page),
    // No price filter: the listing must not hide products above a fixed price.
    type: "",
    route: "product.by.category",
    lang,
  }).toString();
  return strapiFetch(`${FILTER_PRODUCTS}?${query}`, null, cachedGet("listing"), country);
}

// Server-side first-page fetch for a tag archive (DEV-00). Mirrors the query
// the client Products widget builds, but runs on the server so the archive's
// title/total and ItemList JSON-LD are in the initial HTML for crawlers.
export async function getTagProducts({ tag, lang, country, page = 1, paginate = 24, sort = "newest" }) {
  const query = new URLSearchParams({
    tag,
    sort,
    paginate: String(paginate),
    page: String(page),
    type: "",
    route: "all.products",
    lang,
  }).toString();
  const url = `${FILTER_PRODUCTS}?${query}`;
  // Throttled backend → error (temporary), not undefined: the collection page
  // answers 404 for a tag with no products, and "no response" must not be
  // mistaken for "no products".
  return strapiFetch(url, null, { ...cachedGet("listing"), throwOnBlocked: true }, country);
}


// export async function addCartItem(id, quantity, token) {
//   const formData = {
//     product_id: id,
//     quantity: quantity,
//     token: true,
//   };

//   const url = `${ADD_CART}`;
//   const postOptions = getPostOptions("POST", token); // Token is needed
//   const data = await apiFetcher(url, formData, postOptions, country='SA');
//   return data;
// }

export async function removeCartItem(id, token, trx_id, country) {
  const formData = {
    "trx_id": trx_id
  }
  const url = `${DELETE_CART}/${id}`;
  const data = await deleteFetcher(url, { token: token }, formData, country);
  return data;
}

export async function updateCartItemQty(id, formData, token, country) {
  const url = `${UPDATE_CART}/${id}`;
  const postOptions = getPostOptions("POST", token); // Token is needed
  const data = await apiFetcher(url, formData, postOptions, country);
  return data;
}

// export async function getCart(token) {

//     const url = `${GET_CART}`;
//     const postOptions = getPostOptions("GET", token); // Token is needed
//     const data = await apiFetcher(url, null, postOptions);
//     return data;
// }

// export async function addToWishlist(id, token) {
//   const url = `${ADD_WISHLIST}/${id}`;

//   const postOptions = getPostOptions("GET", token); // Token is needed
//   const data = await apiFetcher(url, null, postOptions, 'SA');
//   return data;
// }

export const axiosPostWithToken = async (url, data, lang) => {
  try {
    const session = await getSession();
    const token = session?.accessToken;
    const [locale, country] = lang.split('-');
    const baseUrl = getBaseUrl(country);
      
    const config = {
      headers: {
        Authorization: `Bearer ${token}`, // Include token in Authorization header
        "Content-Type": "application/json", // Set content type
      },
    };

    const response = await axios.post(
      `${baseUrl}${url}`,
      data,
      config
    );

    return response.data;
  } catch (error) {
    console.error("Error making POST request:", error);
    throw error;
  }
};

export const axiosPostBlob = async (url, data, lang) => {
  try {
    const session = await getSession();

    const token = session?.accessToken;
    const [locale, country] = lang.split('-');
    const baseUrl = getBaseUrl(country);
    const config = {
      responseType: 'blob',
      headers: {
        Authorization: `Bearer ${token}`, // Include token in Authorization header
        "Content-Type": "application/json", // Set content type
      },
    };

    const response = await axios.post(
      `${baseUrl}${url}`,
      data,
      config
    );

    return response.data;
  } catch (error) {
    console.error("Error making POST request:", error);
    throw error;
  }
};


// export const axiosDeleteWithToken = async (url, lang) => {
//   try {
//     const session = await getSession();

//     const token = session?.accessToken;
//     const [locale, country] = lang.split('-');
//     const baseUrl = country === "SA" ? process.env.NEXT_PUBLIC_API_BASE_URL_SA : process.env.NEXT_PUBLIC_API_BASE_URL_AE;

//     const config = {
//       headers: {
//         Authorization: `Bearer ${token}`, // Include token in Authorization header
//         "Content-Type": "application/json", // Set content type
//       },
//     };

//     const response = await axios.delete(
//       `${process.env.NEXT_PUBLIC_BASE_URL}${url}`,
//       config
//     );

//     return response.data;
//   } catch (error) {
//     console.error("Error making POST request:", error);
//     throw error;
//   }
// };
