'use client';
import WholeImage from '@/components/WholeImage';

// House sponsored card (Blue Tick offer) shown in the home feed.
// Tapping the card opens the verification page in Settings, where the
// buyer chooses the free route or the paid route (Rs 400 per month,
// first month free) and pays through PayFast. The card never routes
// buyers to a private chat — the only place to pay is the verification
// page (see the blog article on the blue tick).
//
// 2026-12-03: fixed for the AdMob review — the old card said "only
// Rs 400 for a full 12 months" (wrong price; the real price is Rs 400
// per month) and routed buyers to a private chat with Dr Fazeela Shar.
// The old R2 image (blue-tick-ad.webp) carried the same wrong price
// and is no longer used by this card.
import { useRouter } from 'next/navigation';
import VerifiedBadge from '@/components/VerifiedBadge';

const FAZEELA_AVATAR =
  'https://pub-72f9ea3dc70249cdb12b7e61642d0bb7.r2.dev/avatars/be6839f0-24a5-4c1a-b217-5c0d1c28402f.jpeg';

export default function BlueTickAd() {
  const router = useRouter();

  function openVerification() {
    router.push('/settings-menu/verification');
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2.5 px-3 pb-2 pt-3">
        <WholeImage
          src={FAZEELA_AVATAR}
          alt=""
          className="h-10 w-10 shrink-0 rounded-full object-cover"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[14.5px] font-bold leading-tight text-slate-900 dark:text-slate-100">
            <span className="truncate">Dr Fazeela Shar</span>
            <VerifiedBadge size="lg" />
          </div>
          <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
            Sponsored · Blue Tick Offer
          </div>
        </div>
        <div className="px-1 text-base tracking-widest text-slate-400">•••</div>
      </div>

      <p
        dir="rtl"
        className="px-3 pb-3 text-right text-[14px] leading-relaxed text-slate-800 dark:text-slate-200"
      >
        اپنے پروفائل کو <span className="font-bold">بلیو ٹک</span> کے ساتھ آفیشل بنائیں — صرف{' '}
        <span className="font-bold">400 روپے ماہانہ، پہلا مہینہ مفت</span>، فیڈ بوسٹ اور سرچ میں ترجیحی
        درجے کے ساتھ۔
      </p>

      <button
        type="button"
        onClick={openVerification}
        className="block w-full"
        aria-label="Blue Tick offer — open verification page"
      >
        <div className="flex items-center justify-center bg-blue-600 px-3 py-4">
          <span className="text-center text-[15px] font-bold leading-snug text-white">
            Frianzo Blue Tick — Rs 400/month, first month free
          </span>
        </div>
      </button>

      <div className="flex items-center justify-between px-3 py-2.5">
        <div>
          <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
            Frianzo Blue Tick
          </div>
          <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
            Get verified in Settings
          </div>
        </div>
        <button
          type="button"
          onClick={openVerification}
          className="rounded-lg bg-blue-600 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
        >
          Get Blue Tick
        </button>
      </div>
    </div>
  );
}
