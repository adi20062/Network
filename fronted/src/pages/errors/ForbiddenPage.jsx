import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import BrandLogo from '../../components/brand/BrandLogo';
import SeoHead from '../../components/seo/SeoHead';

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <SeoHead
        title="Access Forbidden (403) | NETPROTOCOL EXPLORER"
        description="You do not have permission to access this NETPROTOCOL EXPLORER resource."
        robots="noindex, nofollow"
      />
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex justify-center">
          <BrandLogo variant="icon" size="md" />
        </div>
        <div className="mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-500">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-3xl font-bold text-slate-900 dark:text-slate-100">403</h1>
        <p className="mt-1 text-base font-semibold text-slate-800 dark:text-slate-200">Access Forbidden</p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Your account role or assigned permissions do not allow access to this NETPROTOCOL EXPLORER resource.
        </p>
        <Link
          to="/dashboard"
          className="mt-5 inline-flex rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500"
        >
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}
