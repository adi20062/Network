import { useCallback, useEffect, useState } from 'react';

/**
 * Shared countdown hook for HTTP 429 Retry-After enforcement across auth & AI forms.
 */
export function useRetryCooldown(initialSeconds = 0) {
  const [secondsLeft, setSecondsLeft] = useState(Math.max(0, Number(initialSeconds) || 0));

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft]);

  const triggerCooldown = useCallback((secs) => {
    const val = Math.max(0, Math.ceil(Number(secs) || 0));
    if (val > 0) setSecondsLeft(val);
  }, []);

  const formatCooldown = useCallback((secs = secondsLeft) => {
    const s = Math.max(0, Math.floor(Number(secs) || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }, [secondsLeft]);

  return { secondsLeft, triggerCooldown, formatCooldown, isLimited: secondsLeft > 0 };
}
