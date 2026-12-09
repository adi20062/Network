import { useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import AuthBackground from './AuthBackground';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';

/**
 * Persistent CodePen WNpWeWw-inspired dual-panel animated slider mounted for both /login and /register.
 * Driven exclusively by React state + React Router URL sync (zero manual DOM manipulation).
 */
export default function AuthSlider({ forcedMode = null }) {
  const location = useLocation();
  const navigate = useNavigate();

  const isRegister =
    forcedMode !== null ? forcedMode === 'register' : location.pathname === '/register';

  const switchMode = useCallback(
    (nextMode) => {
      const targetPath = nextMode === 'register' ? '/register' : '/login';
      if (location.pathname !== targetPath) {
        navigate(targetPath, { state: location.state });
      }
    },
    [location.pathname, location.state, navigate]
  );

  return (
    <div
      className={`np-auth-stage flex min-h-screen flex-col text-slate-900 ${
        isRegister ? 'np-auth-stage--register' : ''
      }`}
    >
      <AuthBackground />

      {/* Top quick navigation bar keeping platform access intact */}
      <header className="relative z-30 flex items-center justify-between px-4 py-3.5 sm:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur transition-colors hover:border-[#4EA685] hover:text-[#2d8a68]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Platform
        </Link>

        <div className="flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/95 p-1 text-xs font-semibold shadow-xs backdrop-blur md:hidden">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-full px-3.5 py-1 transition-all ${
              !isRegister ? 'bg-[#4EA685] text-white shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-full px-3.5 py-1 transition-all ${
              isRegister ? 'bg-[#4EA685] text-white shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign Up
          </button>
        </div>

        <div className="hidden items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur md:flex">
          <ShieldCheck className="h-3.5 w-3.5 text-[#2d8a68]" />
          <span>NETPROTOCOL EXPLORER PRO</span>
        </div>
      </header>

      {/* Mobile compact curved green welcome banner */}
      <div className="relative z-20 mx-3 mb-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#2d8a68] via-[#4ea685] to-[#57b894] px-6 py-5 text-center text-white shadow-lg md:hidden">
        <h2 className="text-2xl font-extrabold tracking-tight">
          {isRegister ? 'Join Us' : 'Welcome Back!'}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-emerald-50/95">
          {isRegister
            ? 'Join NETPROTOCOL EXPLORER PRO and explore networking, blockchain, programming and technology.'
            : 'Continue your journey into the world of networking, protocols and technology.'}
        </p>
      </div>

      {/* Mobile single-column active form switcher (zero overflow / clipping) */}
      <main className="relative z-20 mx-auto w-full max-w-md flex-1 px-4 pb-10 md:hidden">
        <div className="np-auth-motion transition-all duration-300">
          {isRegister ? (
            <RegisterForm isActive onSwitchMode={switchMode} />
          ) : (
            <LoginForm isActive onSwitchMode={switchMode} />
          )}
        </div>
      </main>

      {/* Desktop & Tablet Split-Screen Dual-Column Stage */}
      <main className="relative z-20 mx-auto hidden w-full max-w-7xl flex-1 grid-cols-2 items-center px-6 pb-8 pt-1 md:grid lg:px-10">
        {/* LEFT HALF: Login Form (when !isRegister) OR "Join Us" Green Welcome Content (when isRegister) */}
        <section className="relative flex min-h-[580px] items-center justify-center px-3 lg:px-6">
          {/* Login form on left */}
          <div
            className={`np-auth-motion absolute inset-0 flex items-center justify-center transition-all ${
              !isRegister
                ? 'pointer-events-auto scale-100 opacity-100 duration-500 delay-200'
                : 'pointer-events-none scale-90 opacity-0 duration-300 delay-0'
            }`}
          >
            <LoginForm isActive={!isRegister} onSwitchMode={switchMode} />
          </div>

          {/* Join Us welcome copy on green curve (left) */}
          <div
            aria-hidden={!isRegister}
            className={`np-auth-motion relative z-20 flex max-w-md flex-col items-center px-6 text-center text-white transition-all ${
              isRegister
                ? 'pointer-events-auto translate-x-0 scale-100 opacity-100 duration-700 delay-200'
                : 'pointer-events-none -translate-x-24 scale-95 opacity-0 duration-400 delay-0'
            }`}
          >
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur-xs">
              Join NETPROTOCOL EXPLORER PRO
            </span>
            <h2 className="text-4xl font-extrabold tracking-tight drop-shadow-xs lg:text-5xl">
              Join Us!
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-50/95 lg:text-base">
              Join NETPROTOCOL EXPLORER PRO and explore networking, blockchain, programming and technology.
            </p>
            <button
              type="button"
              tabIndex={isRegister ? 0 : -1}
              onClick={() => switchMode('login')}
              className="mt-6 rounded-full border-2 border-white/85 bg-white/10 px-7 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-all hover:bg-white hover:text-[#2d8a68]"
            >
              Sign In
            </button>
          </div>
        </section>

        {/* RIGHT HALF: "Welcome Back!" Green Welcome Content (when !isRegister) OR Registration Form (when isRegister) */}
        <section className="relative flex min-h-[580px] items-center justify-center px-3 lg:px-6">
          {/* Welcome Back copy on green curve (right) */}
          <div
            aria-hidden={isRegister}
            className={`np-auth-motion relative z-20 flex max-w-md flex-col items-center px-6 text-center text-white transition-all ${
              !isRegister
                ? 'pointer-events-auto translate-x-0 scale-100 opacity-100 duration-700 delay-200'
                : 'pointer-events-none translate-x-24 scale-95 opacity-0 duration-400 delay-0'
            }`}
          >
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur-xs">
              NETPROTOCOL EXPLORER PRO
            </span>
            <h2 className="text-4xl font-extrabold tracking-tight drop-shadow-xs lg:text-5xl">
              Welcome Back!
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-50/95 lg:text-base">
              Continue your journey into the world of networking, protocols and technology.
            </p>
            <button
              type="button"
              tabIndex={!isRegister ? 0 : -1}
              onClick={() => switchMode('register')}
              className="mt-6 rounded-full border-2 border-white/85 bg-white/10 px-7 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-all hover:bg-white hover:text-[#2d8a68]"
            >
              Create Account
            </button>
          </div>

          {/* Registration form on right */}
          <div
            className={`np-auth-motion absolute inset-0 flex items-center justify-center transition-all ${
              isRegister
                ? 'pointer-events-auto scale-100 opacity-100 duration-500 delay-200'
                : 'pointer-events-none scale-90 opacity-0 duration-300 delay-0'
            }`}
          >
            <RegisterForm isActive={isRegister} onSwitchMode={switchMode} />
          </div>
        </section>
      </main>
    </div>
  );
}
