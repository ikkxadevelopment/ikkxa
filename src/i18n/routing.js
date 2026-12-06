import  {createNavigation}  from 'next-intl/navigation';
import { defineRouting } from 'next-intl/routing';

export const routing ={
   locales: ['ar-SA', 'en-SA',`en-AE`, 'ar-AE'], // Supported locale-region combinations
   defaultLocale: 'ar-SA', // Default locale-region
   // next-intl would otherwise add a `Link` response header naming all four
   // locales as alternates of every page. The two countries do not share one
   // catalogue, so that points Google at addresses that may not exist, and it
   // contradicts the hreflang tags each page sets itself (lib/seo.js). Pages
   // are the single source of hreflang.
   alternateLinks: false,
   pathnames: {
     '/': {
       'en-AE': '/',
       'ar-AE': '/',
       'en-SA': '/',
       'ar-SA': '/',
     },
     '/pathnames': {
      'ar-SA': '/ar/pathnames',
      'en-SA': '/pathnames',
       'en-AE': '/pathnames',
       'ar-AE': '/ar/pathnames',
       
      
     },
   },
 };

export const { Link, getPathname, redirect, usePathname, useRouter } =
createNavigation(routing);

