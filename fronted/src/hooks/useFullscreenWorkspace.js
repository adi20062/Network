import { useCallback, useEffect, useState } from 'react';

function isEditableElement(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(target.isContentEditable);
}

/**
 * Manages real Browser Fullscreen API (requestFullscreen/exitFullscreen + fullscreenchange sync)
 * with graceful fallback to an expanded viewport overlay when Fullscreen API is unavailable or rejected.
 */
export function useFullscreenWorkspace({ containerRef, enabled = true, onToggleShortcutNotice = null } = {}) {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isFallbackExpanded, setIsFallbackExpanded] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(null);

  const isFullscreen = isNativeFullscreen || isFallbackExpanded;
  const fullscreenMode = isNativeFullscreen ? 'native' : isFallbackExpanded ? 'expanded' : 'normal';

  // Synchronize React state strictly with actual browser fullscreenchange events
  useEffect(() => {
    const handleFsChange = () => {
      const activeEl = document.fullscreenElement || null;
      const matchesContainer = Boolean(containerRef?.current && activeEl === containerRef.current);
      setIsNativeFullscreen(matchesContainer);
      if (!matchesContainer) {
        setFullscreenError(null);
      }
    };

    const handleFsError = () => {
      setIsNativeFullscreen(false);
      setFullscreenError('Browser denied native fullscreen; using expanded workspace mode.');
      setIsFallbackExpanded(true);
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('fullscreenerror', handleFsError);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('fullscreenerror', handleFsError);
    };
  }, [containerRef]);

  // Ensure body scroll lock during CSS expanded fallback mode and cleanup on unmount
  useEffect(() => {
    if (!isFallbackExpanded) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFallbackExpanded]);

  const enterFullscreen = useCallback(async () => {
    if (!enabled) return;
    setFullscreenError(null);
    const el = containerRef?.current;

    if (el && typeof el.requestFullscreen === 'function' && document.fullscreenEnabled !== false) {
      try {
        await el.requestFullscreen();
        setIsFallbackExpanded(false);
        return;
      } catch {
        // Fallback smoothly without claiming native fullscreen is active
        setFullscreenError('Native fullscreen unavailable or blocked; using expanded view.');
        setIsFallbackExpanded(true);
        return;
      }
    }

    setFullscreenError('Native fullscreen API unavailable on this device; using expanded view.');
    setIsFallbackExpanded(true);
  }, [containerRef, enabled]);

  const exitFullscreen = useCallback(async () => {
    setIsFallbackExpanded(false);
    setFullscreenError(null);
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      try {
        await document.exitFullscreen();
      } catch {
        setIsNativeFullscreen(false);
      }
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      return exitFullscreen();
    }
    return enterFullscreen();
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  // Keyboard shortcuts: Esc (exits fallback mode cleanly), F (toggles fullscreen when within simulation scope)
  useEffect(() => {
    if (!enabled) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isFallbackExpanded) {
        e.preventDefault();
        exitFullscreen();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(e.target)) return;

      if (e.key === 'f' || e.key === 'F') {
        // Only intercept 'F' when focus is inside workspace or already fullscreen
        const el = containerRef?.current;
        const activeInWorkspace =
          isFullscreen ||
          !document.activeElement ||
          document.activeElement === document.body ||
          (el && el.contains(document.activeElement));

        if (activeInWorkspace) {
          e.preventDefault();
          toggleFullscreen();
          if (onToggleShortcutNotice) onToggleShortcutNotice();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, containerRef, isFullscreen, isFallbackExpanded, exitFullscreen, toggleFullscreen, onToggleShortcutNotice]);

  return {
    isFullscreen,
    isNativeFullscreen,
    isFallbackExpanded,
    fullscreenMode,
    fullscreenError,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
