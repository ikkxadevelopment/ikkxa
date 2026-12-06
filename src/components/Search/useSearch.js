"use client";
import { useRouter } from "@/i18n/routing";
import { useDebouncedCallback } from "use-debounce";
import { useEffect, useState } from "react";
import { axiosPostWithToken } from "@/lib/getHome";
import { SEARCH } from "@/constants/apiRoutes";
import { useLocale } from "next-intl";

export const useSearch = () => {
  const router = useRouter();
  const lang = useLocale();
  const [suggestions, setSuggestions] = useState([]);
  const [inputValue, setInputValue] = useState("");
  // On the search page the box starts with the term in the address. It is read
  // from the address after mounting, not with useSearchParams(): the search
  // box is in the header of every page, and that hook would stop all of them
  // from being cached as whole pages.
  useEffect(() => {
    const term = new URLSearchParams(window.location.search).get("q");
    if (term) setInputValue(term);
  }, []);
  const [isOpen, setIsOpen] = useState(false);

  const fetchSuggestions = async (term) => {
    if (term.length < 3) {
      setSuggestions([]);
      return;
    }
    try {
      const values = {
        key: term,
      };

      const response = await axiosPostWithToken(`${SEARCH}`, values, lang);
      if (response?.status) {
        const data = response?.results?.products;
        setSuggestions(data || []);
      } else {
        console.error("Failed to fetch suggestions");
        setSuggestions([]);
      }
    } catch (error) {
      console.error("Error fetching suggestions:", error);
      setSuggestions([]);
    }
  };

  const handleSearch = useDebouncedCallback((term) => {
    fetchSuggestions(term);
  }, 300);

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInputValue(value);
    handleSearch(value);
   
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inputValue.trim()) {
      const params = new URLSearchParams(window.location.search);
      params.set("q", inputValue.trim());
      router.push(`/search?${params.toString()}`);
      setSuggestions([])
      if(isOpen) {
        setIsOpen(false)
      }
      
    }
   
  };



  return {
    handleSubmit,
    handleInputChange,
    suggestions,
    setSuggestions,
    setInputValue,
    inputValue,
    isOpen, setIsOpen
  };
};
