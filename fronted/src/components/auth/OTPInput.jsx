import { useEffect, useRef } from 'react';

export default function OTPInput({
  value = '',
  onChange,
  length = 6,
  disabled = false,
  error = false,
  autoFocus = true,
  variant = 'default',
}) {
  const inputsRef = useRef([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  useEffect(() => {
    if (autoFocus && !disabled && inputsRef.current[0]) {
      inputsRef.current[0].focus();
    }
  }, [autoFocus, disabled]);

  const updateAt = (index, char) => {
    const nextDigits = [...digits];
    nextDigits[index] = char;
    onChange(nextDigits.join(''));
  };

  const handleChange = (index, e) => {
    const raw = e.target.value.replace(/\D/g, '');
    if (!raw) {
      updateAt(index, '');
      return;
    }

    if (raw.length > 1) {
      const nextDigits = [...digits];
      for (let offset = 0; offset < raw.length && index + offset < length; offset += 1) {
        nextDigits[index + offset] = raw[offset];
      }
      onChange(nextDigits.join(''));
      const nextFocus = Math.min(index + raw.length, length - 1);
      inputsRef.current[nextFocus]?.focus();
      return;
    }

    updateAt(index, raw);
    if (index < length - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        updateAt(index, '');
        return;
      }
      if (index > 0) {
        updateAt(index - 1, '');
        inputsRef.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    const nextDigits = Array.from({ length }, (_, idx) => pasted[idx] || '');
    onChange(nextDigits.join(''));
    const focusIdx = Math.min(pasted.length, length - 1);
    inputsRef.current[focusIdx]?.focus();
  };

  return (
    <div className="flex items-center justify-center gap-2 sm:gap-3" role="group" aria-label="6-digit verification code">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1} of ${length}`}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleChange(index, e)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={`h-12 w-11 rounded-xl border text-center font-mono text-lg font-bold transition-all focus:outline-none focus:ring-2 sm:h-14 sm:w-12 ${
            error
              ? 'border-rose-500 bg-rose-500/5 text-rose-600 focus:border-rose-500 focus:ring-rose-500/20 dark:text-rose-400'
              : variant === 'auth'
                ? 'border-slate-200 bg-slate-100/90 text-slate-900 focus:border-[#4EA685] focus:bg-white focus:ring-[#4EA685]/25'
                : 'border-slate-300 bg-white text-slate-900 focus:border-cyan-500 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100'
          } disabled:cursor-not-allowed disabled:opacity-50`}
        />
      ))}
    </div>
  );
}
