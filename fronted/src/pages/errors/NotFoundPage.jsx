import { Link } from 'react-router-dom';
import { FileQuestion } from 'lucide-react';
import BrandLogo from '../../components/brand/BrandLogo';
import SeoHead from '../../components/seo/SeoHead';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <SeoHead
        title="Page Not Found (404) | NETPROTOCOL EXPLORER"
        description="The requested page could not be found on NETPROTOCOL EXPLORER."
        robots="noindex, nofollow"
      />
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex justify-center">
          <BrandLogo variant="icon" size="md" />
        </div>
        <div className="mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-500">
          <FileQuestion className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-3xl font-bold text-slate-900 dark:text-slate-100">404</h1>
        <p className="mt-1 text-base font-semibold text-slate-800 dark:text-slate-200">Page Not Found</p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          The route you requested does not exist in NETPROTOCOL EXPLORER.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to="/"
            className="inline-flex rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500"
          >
            Return to Home
          </Link>
          <Link
            to="/protocols"
            className="inline-flex rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Explore Protocols
          </Link>
        </div>
      </div>
    </div>
  );
}
