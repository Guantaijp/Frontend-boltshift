import React, { useEffect, useState } from 'react';
import Category from './Category';
import Hotdeals from './Hotdeals';
import PopularReview from './PopularReview';
import Navbar from '../Navbar';
import Footer from '../Footer';
import HomeBanners from './HomeBanners';
import ProductShelf from './ProductShelf';
import SpecialOfferSection from './SpecialOfferSection';
import { fetchHomepage, type HomepageData, type HomeSection } from './homeData';
import { EmptyState, Skeleton } from '../common/ui';
import { getRequest } from '../../config/axiosConfig';
import { useStore } from '../../config/store';
import { PageBlocks } from '../blocks/PageBlocks';
import type { StorePage } from '../blocks/types';
import { usePageMeta } from '../info/InfoPages';
import clipboard from '../../assets/Clipboard.svg';
import chart from '../../assets/Chart increasing.svg';
import heart from '../../assets/Red heart.svg';
import sparkles from '../../assets/Sparkles.svg';

const shelfIcon = { featured: clipboard, trending: chart, popular: heart, brands: sparkles } as const;

/** One homepage section, as configured in Admin → Marketing → Homepage. */
function Section({ section: s }: { section: HomeSection }) {
  switch (s.key) {
    case 'categories':
      return <Category title={s.title} categories={s.categories} />;
    case 'hot':
      return <Hotdeals />;
    case 'special':
      return <SpecialOfferSection title={s.title} products={s.products} />;
    case 'featured':
    case 'trending':
    case 'popular':
    case 'brands':
      return <ProductShelf title={s.title} icon={shelfIcon[s.key]} products={s.products} />;
    default:
      return null;
  }
}

/** Shown when the API can't be reached (never sample products: they can't be ordered). */
function OfflineHomepage({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-8 my-6">
      <EmptyState title="We couldn’t load the store" message="Check your connection and try again." />
      <div className="flex justify-center -mt-8">
        <button type="button" onClick={onRetry} className="px-4 py-2.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-sm font-semibold">Try again</button>
      </div>
    </div>
  );
}

function LoadingHomepage() {
  return (
    <div className="mx-8 my-6 flex flex-col gap-8" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-[260px] w-full rounded-2xl" />
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
        {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-[128px] rounded-xl" />)}
      </div>
    </div>
  );
}

/**
 * The storefront home page (/): the "Home" page from Admin → Content → Pages, built from sections.
 * Falls back to the Marketing → Homepage layout if the API doesn't have a home page.
 */
const Home: React.FC = () => {
  const store = useStore();
  const [page, setPage] = useState<StorePage | 'legacy' | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    (getRequest('pages/home') as Promise<StorePage>)
      .then((p) => live && setPage(p))
      .catch((e) => {
        if (!live) return;
        if (e?.response?.status === 404) setPage('legacy');
        else setFailed(true);
      });
    return () => { live = false; };
  }, [attempt]);

  usePageMeta(page && page !== 'legacy' ? page : null, store.storeName);

  if (page === 'legacy') return <LegacyHome />;
  return (
    <div className='w-full'>
      <Navbar />
      {failed ? (
        <OfflineHomepage onRetry={() => setAttempt((n) => n + 1)} />
      ) : !page ? (
        <LoadingHomepage />
      ) : (
        <main><PageBlocks blocks={page.blocks ?? []} updatedAt={page.updatedAt} /></main>
      )}
      <Footer />
    </div>
  );
};

/** The shop homepage before the page builder: banners and sections from Marketing → Homepage. */
const LegacyHome: React.FC = () => {
  const [data, setData] = useState<HomepageData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    fetchHomepage()
      .then((d) => live && setData(d))
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [attempt]);

  return (
    <div className='w-full'>
      <Navbar />
      {failed ? (
        <OfflineHomepage onRetry={() => setAttempt((n) => n + 1)} />
      ) : !data ? (
        <LoadingHomepage />
      ) : (
        <>
          <HomeBanners banners={data.banners} />
          {data.sections.map((s) => <Section key={s.key} section={s} />)}
        </>
      )}
      <PopularReview />
      <Footer />
    </div>
  );
};

export default Home;
