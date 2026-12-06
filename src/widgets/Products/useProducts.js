import { FILTER, FILTER_PRODUCTS } from "@/constants/apiRoutes";
import qs from "qs";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useDebouncedCallback, useDebounce } from "use-debounce";
import useSWRInfinite from "swr/infinite";
import { useLocale } from "next-intl";
// import { usePathname, useRouter } from "@/i18n/routing";
// import { useSearchParams } from "next/navigation";

// const fetcher = (url) => axios.get(url).then((res) => res.data);

// Address parameters that describe the filters (everything else — page,
// utm_*, gclid ... — is left alone).
const FILTER_PARAMS = ["sort", "priceMin", "priceMax", "q", "product_category", "sub_category", "type"];

// The filter part of a query string, in a fixed order, so two addresses can be
// compared whatever order their parameters are in.
const filterQuery = (params) => {
  const out = new URLSearchParams();
  FILTER_PARAMS.forEach((key) => params.getAll(key).forEach((value) => out.append(key, value)));
  return out.toString();
};

const useProducts = ({ slug, initialData, initialPage = 1 }) => {
  const pathname=usePathname()
  const lang = useLocale();
  const [locale, country] = lang.split('-');
  const isSearchPage = pathname?.includes("search")
  const isAllProducts = pathname?.includes("products")
  const isTagPage = pathname?.includes("collections")
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialFilters = {
    ...(isSearchPage  ? { q: "" } : { }),
    sort: "newest",
    minPrice: 0,
    maxPrice: 899,
    attribute_value_id: [],
    child_category:[],
    type:""
  };

  // The address is the source of truth: these are the filters it describes,
  // with everything it does not mention at its default.
  const filtersFromQuery = () => {
    const next = { ...initialFilters };
    const ids = (key) =>
      searchParams.getAll(key).map((id) => parseInt(id, 10)).filter(Number.isFinite);
    const sort = searchParams.get("sort");
    const minPrice = parseInt(searchParams.get("priceMin"), 10);
    const maxPrice = parseInt(searchParams.get("priceMax"), 10);
    const type = searchParams.get("type");
    if (sort) next.sort = sort;
    if (Number.isFinite(minPrice)) next.minPrice = minPrice;
    if (Number.isFinite(maxPrice)) next.maxPrice = maxPrice;
    next.attribute_value_id = ids("product_category");
    next.child_category = ids("sub_category");
    if (isSearchPage) next.q = searchParams.get("q") || "";
    if (type) next.type = type;
    return next;
  };

  // Read once, on the first render (server and browser see the same address),
  // so a filtered address shows its filters at once.
  const [filters, setFilters] = useState(filtersFromQuery);
  const [sliderValue, setSliderValue] = useState([filters.minPrice, filters.maxPrice]);
  const [tempFilters, setTempFilters] = useState(filters);
  const [debouncedMinPrice] = useDebounce(filters.minPrice, 300);
  const [debouncedMaxPrice] = useDebounce(filters.maxPrice, 300);

  const createQueryParams = (filters) => {
    const searchParams = new URLSearchParams();

    if (filters?.sort !== initialFilters.sort) {
      searchParams.set("sort", filters?.sort);
    }
    if (Number(filters?.minPrice) !== initialFilters.minPrice) {
      searchParams.set("priceMin", filters?.minPrice);
    }
    if (Number(filters?.maxPrice) !== initialFilters.maxPrice) {
      searchParams.set("priceMax", filters?.maxPrice);
    }
    if (isSearchPage && filters?.q) {
      searchParams.set("q", filters?.q);
    }
    if (filters?.attribute_value_id?.length > 0) {
      filters.attribute_value_id.forEach((id) => {
        searchParams.append("product_category", id);
      });
    }
    if (filters?.child_category?.length > 0) {
      filters.child_category.forEach((id) => {
        searchParams.append("sub_category", id);
      });
    }
    if (filters?.type) {
      searchParams.set("type", filters?.type);
    }


    return searchParams.toString();
  };

  // Filters → address, only when a filter really changed. This used to
  // navigate on every page load as well, which dropped ?page=N (and
  // ad-tracking parameters) from the address, asked the server for the page a
  // second time and added a useless step to the Back button.
  useEffect(() => {
    const target = new URLSearchParams(createQueryParams(filters));
    const current = new URLSearchParams(window.location.search);
    if (filterQuery(target) === filterQuery(current)) return;

    // Keep unrelated parameters; a changed filter restarts from the first page.
    const next = new URLSearchParams();
    current.forEach((value, key) => {
      if (key !== "page" && !FILTER_PARAMS.includes(key)) next.append(key, value);
    });
    target.forEach((value, key) => next.append(key, value));
    const query = next.toString();
    router.push(`${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [filters, router]);

  // Address → filters (Back/Forward, or a link that changes the query). The
  // filters are replaced by what the address says — merging into the current
  // ones kept the old sort after Back, which then pushed the address forward
  // again and trapped the Back button.
  useEffect(() => {
    const next = filtersFromQuery();
    setFilters((prev) => (createQueryParams(prev) === createQueryParams(next) ? prev : next));
    setSliderValue([next.minPrice, next.maxPrice]);
  }, [searchParams]);

  const handleClearAll = () => {
    // Clears the filters, not the search term.
    setFilters((prev) => ({ ...initialFilters, ...(isSearchPage ? { q: prev.q } : {}) }));
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prevFilters) => ({
      ...prevFilters,
      [name]: value,
    }));
  };

  const handleSortMobile = (value) => {
    setFilters((prevFilters) => ({
      ...prevFilters,
      sort: value, // Directly updates the "sort" field with the selected value
    }));
  };

  // const handleAttributeChange = (attributeId) => {
  //   console.log(attributeId, "attributeId");
  //   setFilters((prevFilters) => {
  //     const updatedAttributes = prevFilters.attribute_value_id.includes(
  //       attributeId
  //     )
  //       ? prevFilters.attribute_value_id.filter((id) => id !== attributeId)
  //       : [...prevFilters.attribute_value_id, attributeId];
  //     return {
  //       ...prevFilters,
  //       attribute_value_id: updatedAttributes,
  //     };
  //   });
  // };

  const handleAttributeChange = (key, id) => {
    setFilters((prevFilters) => {
      const updatedValues = prevFilters[key].includes(id)
        ? prevFilters[key].filter((item) => item !== id)
        : [...prevFilters[key], id];
      return {
        ...prevFilters,
        [key]: updatedValues,
      };
    });
  };


  const handlePriceChange = useDebouncedCallback((value) => {
    if (value) {
      setFilters((prevFilters) => ({
        ...prevFilters,
        minPrice: value[0],
        maxPrice: value[1],
        page: 1,
      }));
    }
  }, 300);

  const handleSliderChange = (value) => {
    setSliderValue(value);
    handlePriceChange(value);
  };
  const handleMobileFilterChange = (key, value) => {
    setTempFilters((prevFilters) => {
      const updatedAttributes = prevFilters[key].includes(value)
        ? prevFilters[key].filter((id) => id !== value)
        : [...prevFilters[key], value];
      return {
        ...prevFilters,
        [key]: updatedAttributes,
      };
    });
  };

  const isFilterChecked = (key, id) => {
    return filters[key]?.includes(id);
  };

  // Apply mobile filters
  // const applyMobileFilters = () => {
  //   setFilters(tempFilters);
  // };

  const applyMobileFilters = (minPrice, maxPrice) => {
    // setFilters((prevFilters) => ({
    //   ...tempFilters,
    //   minPrice: minPrice,
    //   maxPrice: maxPrice,
    // }));
    setFilters((prevFilters) => {
      const updatedFilters = {
        ...prevFilters, 
        ...tempFilters, 
      };
  
      if (minPrice !== '' && minPrice != null) {
        updatedFilters.minPrice = minPrice;
      }
  
      if (maxPrice !== '' && maxPrice != null) {
        updatedFilters.maxPrice = maxPrice;
      }
  
      return updatedFilters;
    });
  };

  const isDefaultPrice = Number(debouncedMinPrice) === 0 && Number(debouncedMaxPrice) === 899;

  // const { data, error } = useSWR(`${FILTER_PRODUCTS}?${query}`);
  const getKey = (pageIndex, previousPageData) => {
    if (previousPageData && !previousPageData?.results?.products?.data?.length)
      return null;
    const query = qs.stringify(
      {
        ...(isSearchPage ? { key: String(filters.q) } : isTagPage ? { tag: slug } : { slug }),
        sort: filters.sort,
        paginate: 24,
        // ?page=N pages start the list at N (server-rendered for crawlers).
        page: pageIndex + initialPage,
        // Only sent when the shopper set a price range: the default range
        // used to be sent as a filter, which would hide anything above 899.
        ...(isDefaultPrice ? {} : { price: `{"min":${debouncedMinPrice},"max":${debouncedMaxPrice}}` }),
        attribute_value_id: filters.attribute_value_id,
        child_category: filters.child_category,
        type: filters.type,
        route: isSearchPage||isAllProducts||isTagPage ? "all.products" :"product.by.category",
      },
      { encodeValuesOnly: true, arrayFomat: "brackets" }
    );
    return `${FILTER_PRODUCTS}?${query}&lang=${locale}`;
  };

  // Server-rendered first page: use it while the filters are the defaults it
  // was fetched with, so products are in the initial HTML (SEO) and appear
  // without waiting for the client fetch.
  const isDefaultFilters =
    filters.sort === "newest" &&
    isDefaultPrice &&
    !filters.attribute_value_id?.length &&
    !filters.child_category?.length &&
    !filters.type &&
    !filters.q;
  const { data, error, size, setSize, isValidating } = useSWRInfinite(
    getKey,
    initialData && isDefaultFilters ? { fallbackData: [initialData] } : undefined
  );
  const isLoadingMore =
  isValidating &&
  data &&
  typeof data[size - 1] === "undefined";

  const allProducts = data
    ? data.flatMap((page) => page?.results?.products?.data || [])
    : [];

  const loadMore = () => {
    setSize(size + 1);
  };

  return {
    products: data,
    allProducts,
    handleFilterChange,
    sliderValue,
    handleSliderChange,
    handleAttributeChange,
    handleMobileFilterChange,
    applyMobileFilters,
    handleClearAll,
    isFilterChecked,
    handlePriceChange,
    handleSortMobile,
    setSliderValue,
    filters,
    loadMore,
    isLoadingMore,
    isLoadingProducts: !error && !data,
    isError: error,
    isSearchPage,
    isAllProducts,
    isTagPage
  };
};

export default useProducts;
