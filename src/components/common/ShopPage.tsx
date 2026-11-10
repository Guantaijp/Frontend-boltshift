import { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';

/** "Continue Shopping" back link: returns to the previous page, or to the catalog when there is no in-app history. */
export function ContinueShopping() {
  const navigate = useNavigate();
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate('/categories');
  };
  return (
    <div className="flex flex-col justify-start items-start self-stretch gap-2.5 p-4">
      <button
        type="button"
        onClick={goBack}
        className="group flex items-center gap-2 rounded-md text-sm font-medium text-[#475467] hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300"
      >
        <svg width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden className="transition-transform group-hover:-translate-x-0.5">
          <path d="M16.6663 10H3.33301M3.33301 10L8.33301 15M3.33301 10L8.33301 5" stroke="#1E3A8A" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Continue Shopping
      </button>
    </div>
  );
}

const arrowLeft = (
  <svg width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden className="w-5 h-5">
    <path d="M15.8337 9.99996H4.16699M4.16699 9.99996L10.0003 15.8333M4.16699 9.99996L10.0003 4.16663" stroke="currentColor" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Centered illustrated empty state for the cart and wishlist pages. */
export function ShopEmptyState({
  image, title, message, secondary,
}: { image: string; title: string; message: string; secondary?: { label: string; to: string; icon?: ReactNode } }) {
  return (
    <div className="flex flex-col justify-center items-center w-full gap-8 px-4 py-16 text-center">
      <img src={image} alt="" className="w-64 h-64 max-w-full object-contain" />
      <div className="flex flex-col items-center gap-2 max-w-[352px]">
        <p className="text-3xl font-semibold text-brand-700">{title}</p>
        <p className="text-sm text-[#475467]">{message}</p>
      </div>
      <div className="flex flex-wrap justify-center items-center gap-3">
        <Link
          to="/catalog"
          className="flex justify-center items-center gap-2 px-[18px] py-2.5 rounded-lg bg-brand-800 border border-brand-800 text-white text-base font-semibold hover:bg-brand-900"
        >
          {arrowLeft}
          Browse Our Catalog
        </Link>
        {secondary && (
          <Link
            to={secondary.to}
            className="flex justify-center items-center gap-2 px-[18px] py-2.5 rounded-lg bg-brand-50 border border-brand-200 text-brand-900 text-base font-semibold hover:bg-brand-100"
          >
            {secondary.icon}
            {secondary.label}
          </Link>
        )}
      </div>
    </div>
  );
}
