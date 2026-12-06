import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useSWRConfig } from "swr";
import { ADD_WISHLIST, REMOVE_WISHLIST, WISHLIST } from "@/constants/apiRoutes";
import { fetcherWithToken } from "@/utils/fetcher";
import { useLocale } from "next-intl";
import { loginIsOpen } from "@/recoil/atoms";
import { useRecoilState } from "recoil";

export const useWishlistWidget = ({ data, isWishlist = false }) => {
  const session = useSession();
  const { mutate } = useSWRConfig();
  const isinWishlist = data?.user_wishlist;
  const authToken = session?.data?.accessToken;
  const [hasWishlist, setHasWishlist] = useState(isinWishlist);
  const [isOpen, setIsOpen] =  useRecoilState(loginIsOpen);
  const lang = useLocale();
  const [locale, country] = lang.split('-');


const handleWishlist = async (id) => {
  if (!authToken) {
    setIsOpen(true); 
    return;
  }

  try {
    const data = await fetcherWithToken(
      `${hasWishlist || isWishlist ? REMOVE_WISHLIST : ADD_WISHLIST}/${id}`,
      { token: authToken },
      country
    );

    // Update wishlist state based on response
    if (hasWishlist && data?.status === true) {
      setHasWishlist(false);
    } else {
      setHasWishlist(true);
    }

    // Refresh this user's wishlist. Do not call /api/revalidate here: the
    // wishlist is per-user data fetched in the browser, and that route clears
    // the catalogue cache for the whole site (see lib/getHome), so one tap on
    // a heart would send every visitor's next page back to the backend.
    const wishlistKey = `${WISHLIST}lang=${locale}`;
    await mutate(wishlistKey);

    return data;
  } catch (error) {
    console.error("Error updating wishlist:", error);
  }
};


    // const handleWishlist = async (id) => {
    //   const data = await fetcherWithToken(
    //     `${hasWishlist || isWishlist ? REMOVE_WISHLIST : ADD_WISHLIST}/${id}`,
    //     { token: authToken },
    //     country
    //   );
    //   if (hasWishlist && data?.status === true) {
    //     setHasWishlist(false);
    //   } else {
    //     setHasWishlist(true);
    //   }
    //   const wishlistKey = `${WISHLIST}lang=${locale}`;
    //   await mutate(wishlistKey);
    //   await axios.post('/api/revalidate');
    //   return data;
    // };

  return {
    handleWishlist,
    hasWishlist,
  };
};
