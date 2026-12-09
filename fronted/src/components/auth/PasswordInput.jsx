import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

export default function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  error = '',
  helperText = '',
  required = false,
  disabled = false,
  variant = 'default',
  compact = false,
}) {
  const [visible, setVisible] = useState(false);
  const isAuth = variant === 'auth';

  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className={`block font-medium ${
            compact ? 'text-xs' : 'text-sm'
          } ${isAuth ? 'text-slate-700' : 'text-slate-700 dark:text-slate-300'}`}
        >
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      <div className="relative mt-1">
        {isAuth && (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
            <Lock className="h-4 w-4" />
          </span>
        )}
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          className={
            isAuth
              ? `w-full rounded-xl border bg-slate-100/90 ${
                  compact ? 'py-2 text-xs sm:text-sm' : 'py-2.5 text-sm'
                } pl-10 pr-10 text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                  error
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:border-[#4EA685] focus:ring-[#4EA685]/25'
                } disabled:cursor-not-allowed disabled:opacity-60`
              : `w-full rounded-lg border bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                  error
                    ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-cyan-500 focus:ring-cyan-500/20 dark:border-slate-700'
                } disabled:cursor-not-allowed disabled:opacity-60`
          }
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className={`absolute inset-y-0 right-0 flex items-center px-3 ${
            isAuth
              ? 'text-slate-400 hover:text-slate-700'
              : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
          }`}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
      {!error && helperText && (
        <p className={`mt-1 text-xs ${isAuth ? 'text-slate-500' : 'text-slate-500 dark:text-slate-400'}`}>
          {helperText}
        </p>
      )}
    </div>
  );
}
