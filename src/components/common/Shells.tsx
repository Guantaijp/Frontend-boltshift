import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import Navbar from '../Navbar';
import Footer from '../Footer';
import AccountLayout from '../Profile/AccountLayout';
import { StoreBrand } from './StoreBrand';
import { Breadcrumbs, Crumb, PageTitle } from './ui';
import type { AppDispatch, RootState } from '../../store';
import { getUserProfileAsyc } from '../../store/reducers/auth.reducer';

/** Standard storefront page: navbar, breadcrumbs, title, content, footer. */
export function PageShell({
  crumbs, title, subtitle, icon, action, children,
}: { crumbs?: Crumb[]; title?: string; subtitle?: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <>
      <Navbar />
      <main className="mx-4 mb-16">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {title && <PageTitle title={title} subtitle={subtitle} icon={icon} action={action} />}
        {children}
      </main>
      <Footer />
    </>
  );
}

/** Account area page: storefront shell + the existing account sidebar. */
export function AccountShell({ page, title, icon, action, children, extraCrumbs = [] }: {
  page: string; title: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; extraCrumbs?: Crumb[];
}) {
  // The signed-in shopper from the store, so photo / background changes show everywhere at once.
  const dispatch = useDispatch<AppDispatch>();
  const profile = useSelector((s: RootState) => s.auth.user);
  useEffect(() => {
    dispatch(getUserProfileAsyc()).catch(() => undefined);
  }, [dispatch]);
  return (
    <PageShell crumbs={[{ label: 'Account', to: '/account/profile' }, ...extraCrumbs, { label: page }]}>
      <div className="flex gap-2">
        <AccountLayout profileData={profile} />
        <section className="flex-1 min-w-0">
          <PageTitle title={title} icon={icon} action={action} />
          <div className="px-4">{children}</div>
        </section>
      </div>
    </PageShell>
  );
}

/** Centered card layout used by the auth flow screens (forgot/reset/verify). */
export function AuthShell({ icon, title, subtitle, children, footer }: {
  icon: React.ReactNode; title: string; subtitle: React.ReactNode; children?: React.ReactNode; footer?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen w-full flex flex-col items-center px-4 pt-12 pb-16 bg-gradient-to-b from-brand-50 to-white">
      <Link to="/" className="mb-12" aria-label="Home"><StoreBrand size="lg" /></Link>
      <div className="w-full max-w-[400px] flex flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="flex items-center justify-center w-14 h-14 rounded-xl border border-[#eaecf0] bg-white shadow-sm text-brand-700">
            {icon}
          </div>
          <div className="flex flex-col gap-3">
            <h1 className="text-3xl font-semibold text-[#101828]">{title}</h1>
            <div className="text-base text-[#475467]">{subtitle}</div>
          </div>
        </div>
        {children && <div className="w-full flex flex-col gap-6">{children}</div>}
        {footer}
        <Link to="/login" className="flex items-center gap-2 text-sm font-semibold text-[#475467] hover:text-brand-700">
          <svg width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden>
            <path d="M15.833 10H4.167m0 0L10 15.833M4.167 10 10 4.167" stroke="currentColor" strokeWidth={1.67} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to log in
        </Link>
      </div>
    </div>
  );
}
