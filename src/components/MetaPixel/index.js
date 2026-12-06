'use client';
import Script from 'next/script';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';

// Reports a page view when the address changes. On its own, inside
// <Suspense>, because useSearchParams() makes whatever contains it wait for
// the browser on pages that are cached whole; this part renders nothing, so
// nothing is lost from the page's HTML.
function PageViewTracker() {
    const pathname = usePathname();
    const searchParams = useSearchParams();

    useEffect(() => {
        if (typeof window !== 'undefined' && window.fbq) {
            window.fbq('track', 'PageView');
        }
    }, [pathname, searchParams]);

    return null;
}

export default function MetaPixel({ advancedMatching = {} }) {
    const FB_PIXEL_ID = "851173184222165";

    // Convert advanced matching object to string for script injection
    const advancedMatchingStr = Object.keys(advancedMatching).length > 0
        ? JSON.stringify(advancedMatching)
        : '{}';

    return (
        <>
            {/* Meta Pixel Code. The fbq queue is ready as soon as this runs, so
                no event is lost; the Meta library itself (fbevents.js) is
                fetched after the page has loaded, or after 5 s at the latest,
                so it does not compete with the page's own content. */}
            <Script
                id="facebook-pixel"
                strategy="afterInteractive"
                dangerouslySetInnerHTML={{
                    __html: `
                        !function(f,b,e,v,n,t,s)
                        {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                        n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                        if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                        n.queue=[];
                        var started=false,start=function(){if(started)return;started=true;
                        t=b.createElement(e);t.async=!0;
                        t.src=v;s=b.getElementsByTagName(e)[0];
                        s.parentNode.insertBefore(t,s)};
                        if(b.readyState==='complete')setTimeout(start,0);
                        else f.addEventListener('load',function(){setTimeout(start,0)});
                        setTimeout(start,5000);
                        }(window, document,'script',
                        'https://connect.facebook.net/en_US/fbevents.js');
                        fbq('init', '${FB_PIXEL_ID}', ${advancedMatchingStr});
                        fbq('track', 'PageView');
                    `,
                }}
            />
            {/* Written as a string on purpose. As a JSX <img>, React preloaded it
                like any other image: every page put a high-priority request
                to facebook.com/tr first in its <head> — ahead of the page's
                own main image — and reported an extra "noscript" PageView
                for visitors who do have JavaScript. */}
            <noscript
                dangerouslySetInnerHTML={{
                    __html: `<img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${FB_PIXEL_ID}&ev=PageView&noscript=1" alt="" />`,
                }}
            />
            {/* End Meta Pixel Code */}
            <Suspense fallback={null}>
                <PageViewTracker />
            </Suspense>
        </>
    );
}