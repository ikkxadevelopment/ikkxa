"use client";
import { getImageProps } from "next/image";
import Slider from "@/components/Slider";
import { checkIsBaseUrlIncludes } from "@/hooks/checkIsBaseUrlIncludes";
import { humanizeSlug } from "@/lib/seo";
import { Link } from "@/i18n/routing";
import { Autoplay } from "swiper/modules";
import { SwiperSlide } from "swiper/react";

// Desktop artwork from this width up, phone artwork below it.
const DESKTOP_MEDIA = "(min-width: 992px)";

// srcset for one banner image, through the Next image optimizer.
const imageProps = (src, alt, isFirst) =>
  getImageProps({
    src: checkIsBaseUrlIncludes(src),
    alt,
    fill: true,
    sizes: "100vw",
    quality: 75,
    // Only the first slide is the page's main image; the rest load lazily.
    loading: isFirst ? "eager" : "lazy",
    fetchPriority: isFirst ? "high" : undefined,
  }).props;

// Banners have no title in the backend: name the slide after where it links
// ("/categories/abayas" → "Abayas") so the link is not unnamed.
const slideName = (item) =>
  item?.title || humanizeSlug((item?.link || "").split("?")[0].split("/").filter(Boolean).pop()) || "IKKXA";

export default function BannerSlider({ data }) {
  const customSettings = {
    slidesPerView: 1,
    pagination: false,
    autoplay:true,
    loop: true,
    modules: [Autoplay],
    navigation: {
      prevEl: `.swiper-button-prev`,
      nextEl: `.swiper-button-next`,
    },
  };

  // The desktop and phone banners are two lists of the same slides. Both go
  // into one <picture> per slide and the browser picks by screen width, so the
  // right image is in the server HTML and starts loading at once. (This used
  // to render the phone list on the server and swap in the desktop list after
  // JavaScript ran, which made the desktop banner the last thing to appear.)
  const desktop = data?.data?.desktop || [];
  const mobile = data?.data?.mobile || [];
  const slides = Array.from({ length: Math.max(desktop.length, mobile.length) }, (_, i) => ({
    // A slide missing from one list uses the other list's image.
    desktop: desktop[i]?.slider_bg_image ? desktop[i] : mobile[i],
    mobile: mobile[i]?.slider_bg_image ? mobile[i] : desktop[i],
  })).filter((slide) => slide.desktop?.slider_bg_image && slide.mobile?.slider_bg_image);

  return (
    <section className={`overflow-hidden bg-slate-50`}>
      <Slider className={""} customSettings={customSettings}>
        {slides.map((slide, i) => {
          const link = slide.mobile?.link || slide.desktop?.link || "";
          const alt = slideName(slide.mobile?.link ? slide.mobile : slide.desktop);
          const desktopImg = imageProps(slide.desktop?.slider_bg_image, alt, i === 0);
          const { srcSet: mobileSrcSet, ...mobileImg } = imageProps(slide.mobile?.slider_bg_image, alt, i === 0);
          return (
            <SwiperSlide key={i}>
              <Link href={`${link}`} className="aspect-[395/345] md:aspect-[1728/500] w-full block relative">
                <picture>
                  <source media={DESKTOP_MEDIA} srcSet={desktopImg.srcSet} sizes={desktopImg.sizes} />
                  {/* eslint-disable-next-line @next/next/no-img-element -- built with next/image's getImageProps */}
                  <img {...mobileImg} srcSet={mobileSrcSet} alt={alt} className="object-cover" />
                </picture>
              </Link>
            </SwiperSlide>
          );
        })}
      </Slider>
    </section>
  );
}
