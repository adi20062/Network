import { Link } from 'react-router-dom';
import BrandLogo from '../brand/BrandLogo';
import { useCookieConsent } from '../../context/cookieConsentHook';

export default function Footer() {
  const { openSettings } = useCookieConsent();

  return (
    <footer className="border-t border-slate-200 bg-white px-4 py-4 text-xs text-slate-500 sm:px-6 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 sm:flex-row">
        <div className="flex items-center gap-3">
          <BrandLogo variant="horizontal" size="xs" />
          <span>&copy; {new Date().getFullYear()} Educational Network Engineering Platform.</span>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
          <Link
            to="/protocols"
            className="font-medium text-slate-600 hover:text-cyan-600 dark:text-slate-300 dark:hover:text-cyan-400"
          >
            Protocols
          </Link>
          <Link
            to="/simulators/protocols"
            className="font-medium text-slate-600 hover:text-cyan-600 dark:text-slate-300 dark:hover:text-cyan-400"
          >
            Simulators
          </Link>
          <Link
            to="/bitcoin"
            className="font-medium text-slate-600 hover:text-cyan-600 dark:text-slate-300 dark:hover:text-cyan-400"
          >
            Bitcoin Lab
          </Link>
          <Link
            to="/tools"
            className="font-medium text-slate-600 hover:text-cyan-600 dark:text-slate-300 dark:hover:text-cyan-400"
          >
            Network Tools
          </Link>
          <button
            type="button"
            onClick={openSettings}
            className="font-medium text-slate-600 hover:text-cyan-600 dark:text-slate-300 dark:hover:text-cyan-400"
          >
            Cookie Settings
          </button>
          <Link
            to="/cookie-policy"
            className="font-medium text-slate-600 hover:text-cyan-600 dark:text-slate-300 dark:hover:text-cyan-400"
          >
            Cookie Policy
          </Link>
        </nav>
      </div>
    </footer>
  );
}
