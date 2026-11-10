import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { PageShell } from '../common/Shells';
import { btnPrimary, cardCls, inputCls } from '../common/ui';
import { getRequest } from '../../config/axiosConfig';
import NotFound from '../../NotFound';
import { PageBlocks } from '../blocks/PageBlocks';
import type { StorePage } from '../blocks/types';

/** Pages and FAQs come from Admin → Content. */

type Load<T> = { state: 'loading' } | { state: 'ready'; data: T } | { state: 'missing' } | { state: 'error' };

export function useApi<T>(url: string) {
  const [load, setLoad] = useState<Load<T>>({ state: 'loading' });
  useEffect(() => {
    let live = true;
    setLoad({ state: 'loading' });
    getRequest(url)
      .then((data: T) => live && setLoad({ state: 'ready', data }))
      .catch((e) => live && setLoad({ state: e?.response?.status === 404 ? 'missing' : 'error' }));
    return () => { live = false; };
  }, [url]);
  return load;
}

export function Skeleton() {
  return (
    <div className="px-4 py-3 flex flex-col gap-4 max-w-3xl animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-1/2 rounded bg-[#F2F4F7]" />
      <div className="h-4 w-3/4 rounded bg-[#F2F4F7]" />
      {[...Array(5)].map((_, i) => <div key={i} className="h-4 rounded bg-[#F2F4F7]" />)}
    </div>
  );
}

export function LoadError() {
  return (
    <div className="px-4 py-16 text-center flex flex-col items-center gap-3">
      <p className="text-xl font-semibold text-[#101828]">We couldn’t load this page</p>
      <p className="text-[#475467]">Check your connection and try again.</p>
      <button className={btnPrimary} onClick={() => window.location.reload()}>Try again</button>
    </div>
  );
}

/** Any published content page, at /<slug>. Unknown or unpublished pages show the 404 page. */
export function ContentPage({ slug }: { slug: string }) {
  const load = useApi<StorePage>(`pages/${encodeURIComponent(slug)}`);
  usePageMeta(load.state === 'ready' ? load.data : null);
  if (load.state === 'missing') return <NotFound />;
  const crumb = load.state === 'ready' ? load.data.title : '…';
  return (
    <PageShell crumbs={[{ label: crumb }]}>
      {load.state === 'loading' ? <Skeleton /> : load.state === 'error' ? <LoadError /> : <PageBlocks blocks={load.data.blocks ?? []} updatedAt={load.data.updatedAt} />}
    </PageShell>
  );
}

/** Browser tab title and the description search engines and link previews show. */
export function usePageMeta(page: Pick<StorePage, 'title' | 'summary'> | null, title?: string) {
  useEffect(() => {
    if (!page) return;
    const before = document.title;
    document.title = title ?? page.title;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.appendChild(meta);
    }
    const prevDesc = meta.content;
    if (page.summary) meta.content = page.summary;
    return () => {
      document.title = before;
      if (created) meta?.remove();
      else if (meta) meta.content = prevDesc;
    };
  }, [page, title]);
}

/** Route /:slug — keyed so moving between pages starts fresh (and scrolls to the top). */
export function ContentPageRoute() {
  const { slug = '' } = useParams();
  // The home page lives at /.
  if (slug.toLowerCase() === 'home') return <Navigate to="/" replace />;
  return <ContentPage key={slug} slug={slug} />;
}

interface FaqGroup { group: string; items: { question: string; answer: string }[] }

export function HelpPage() {
  const [q, setQ] = useState('');
  const load = useApi<FaqGroup[]>('faqs');
  const match = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const groups = load.state === 'ready'
    ? load.data.map((g) => ({ ...g, items: g.items.filter((i) => match(i.question) || match(i.answer)) })).filter((g) => g.items.length)
    : [];
  return (
    <PageShell crumbs={[{ label: 'Help & FAQ' }]}>
      <section className="flex flex-col items-center text-center gap-4 px-4 py-10">
        <h1 className="text-4xl font-semibold text-[#101828]">How can we help?</h1>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions…" aria-label="Search help" className={`${inputCls} max-w-lg`} />
      </section>
      <div className="px-4 max-w-3xl mx-auto flex flex-col gap-8">
        {load.state === 'loading' && <Skeleton />}
        {load.state === 'error' && <LoadError />}
        {load.state === 'ready' && !groups.length && (
          <p className="text-center text-[#475467]">{q ? `No questions match “${q}”.` : 'No questions yet.'}</p>
        )}
        {groups.map((g) => (
          <section key={g.group}>
            <h2 className="text-lg font-semibold text-[#101828] mb-3">{g.group}</h2>
            <div className="flex flex-col gap-2">
              {g.items.map(({ question, answer }) => (
                <details key={question} className={`${cardCls} group px-5 py-4 open:border-brand-200`}>
                  <summary className="flex justify-between items-center gap-4 cursor-pointer list-none text-base font-medium text-[#101828]">
                    {question}
                    <span className="text-brand-700 text-xl transition-transform group-open:rotate-45" aria-hidden>+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-[#475467] whitespace-pre-line">{answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
        <div className="rounded-2xl bg-brand-50 p-8 text-center flex flex-col items-center gap-3">
          <p className="text-xl font-semibold text-[#101828]">Still have questions?</p>
          <p className="text-[#475467]">Our team is available Mon–Sat, 8 AM – 8 PM.</p>
          <Link to="/contact" className={btnPrimary}>Get in touch</Link>
        </div>
      </div>
    </PageShell>
  );
}
