import Dirham from '@/components/Dirham';
import Riyal from '@/components/Riyal';
import { useLocale } from 'next-intl';

/**
 * The currency mark for the active storefront.
 *
 * Derived from the route locale (`en-AE`, `ar-SA`, …), NOT from the
 * `NEXT_LOCALE` cookie: `nookies.get(null)` reads `document.cookie`, which does
 * not exist during the server render, so the server rendered nothing while the
 * client rendered the mark. That mismatch threw React #418 on every page and
 * dropped the whole root to client rendering (#423). `useLocale()` resolves to
 * the same value on both sides.
 *
 * This is a hook (it is called unconditionally at the top of client components);
 * the name is kept for its call sites.
 */
const getCurrency = () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const locale = useLocale();
    const country = locale?.split('-')[1];

    if (country === 'AE') {
        return (
            <span className='inline-block me-0.5'>
                <Dirham className="text-[12px]" />
            </span>
        );
    }

    return <Riyal label={locale?.startsWith('ar') ? 'ريال' : 'SAR'} />;
};

export default getCurrency;
