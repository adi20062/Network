# PART 27 — PROFESSIONAL WEBSITE PRELOADER DOCUMENTATION
## NETPROTOCOL EXPLORER PRO

**Date:** 2026-12-05  
**Scope:** Full-screen initial website preloader implemented purely in the existing React 19 + Vite + Tailwind CSS frontend (`c:\xampp\htdocs\Netprotocol\Netprotocol\fronted`). Zero PHP, MySQL, authentication, or API files were modified.

---

## 1. Architecture & Files Changed

| File | Role |
| --- | --- |
| [`index.html`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/fronted/index.html) | Renders an immediate zero-JS-delay `#np-boot-splash` dark backdrop (`#080d1a`) with matching hexagonal logo SVG, `0%` progress track, `INITIALIZING SYSTEM` label, `<noscript>` hide rule, and an `8000ms` emergency auto-removal fallback script. |
| [`src/components/brand/Preloader.jsx`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/fronted/src/components/brand/Preloader.jsx) | Reusable full-screen preloader component (`z-[9999]`) using `BrandMark` (`tone="dark"`), an SVG orbital progress ring (`stroke-dashoffset`), a gradient horizontal progress bar (`role="progressbar"`), `0%`–`100%` tabular numeric readout, live status labels, slow-network recovery CTA, offline/error notices, safe `6000ms` hard timeout fallback, `prefers-reduced-motion` support, and smooth exit fade-out (`opacity` + `scale`). |
| [`src/context/bootHook.js`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/fronted/src/context/bootHook.js) | Exports `BootContext` and `useIsPreloading()` so route/auth loading screens suppress duplicate visible loaders underneath while initial preloading is active. |
| [`src/components/brand/LoadingScreen.jsx`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/fronted/src/components/brand/LoadingScreen.jsx) | Checks `useIsPreloading()` and renders an unobtrusive dark placeholder instead of a second skeleton/spinner during initial app boot. |
| [`src/index.css`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/fronted/src/index.css) | Adds `.np-preloader-halo` and `.np-preloader-beam` keyframe animations with `@media (prefers-reduced-motion: reduce)` guards. |
| [`src/App.jsx`](file:///c:/xampp/htdocs/Netprotocol/Netprotocol/fronted/src/App.jsx) | Wraps `<BrowserRouter>` inside `AppRuntime` (under `AuthProvider` and `CookieConsentProvider`), connecting real readiness states (`!authLoading`, `!consentLoading`, `routeSuspending`), `BootAwareSuspenseFallback`, and one-time per-document `bootCompleted` state so SPA navigation never re-triggers the full-screen preloader. |

---

## 2. Readiness Milestones & Fallback Guarantees

Progress (`0%` → `100%`) is driven monotonically via `requestAnimationFrame` easing toward real readiness gates:

1. **`INITIALIZING SYSTEM` (`0%`–`21%`):** HTML backdrop (`#np-boot-splash`) displays immediately and is atomically removed inside `Preloader`'s `useLayoutEffect` before paint (zero duplicate loaders), locking viewport overflow cleanly (`overflow-x: hidden`).
2. **`LOADING RESOURCES` (`22%`–`45%`):** Tracks `DOMContentLoaded`, `window.load` (`document.readyState === 'complete'`), and `document.fonts.ready` (capped safely at `1400ms`).
3. **`CONNECTING MODULES` (`46%`–`71%`):** Tracks `AuthContext` hydration (`/api/auth/me` / CSRF fallback) and `CookieConsentContext` initialization.
4. **`PREPARING INTERFACE` (`72%`–`96%`):** Waits for active lazy route `<Suspense>` resolution (`!routeSuspending`) plus a two-`requestAnimationFrame` layout paint settle buffer.
5. **`SYSTEM READY` (`100%`):** Holds briefly (`210ms`, or `120ms` under reduced motion), fades out cleanly (`420ms` opacity/scale transition, or `80ms` opacity fade under reduced motion), and unmounts permanently until the next full page refresh.

**Safety Fallbacks:**
- **Slow-Connection Hint (`3600ms`):** Displays a non-intrusive notice and a `"Continue to Workspace"` bypass button if startup takes longer than expected.
- **Hard Timeout Cap (`6000ms` in `Preloader.jsx` / `8000ms` in `index.html`):** Guarantees the preloader never blocks access indefinitely even if network requests or fonts stall or fail.
- **Graceful Error / Offline Detection:** Captures runtime/script/stylesheet errors and `navigator.onLine === false`, displaying an accessible notice while continuing safely into the app.

---

## 3. Verification Results (Executed Post-Edit)

### Static Lint & Production Build
- `npx --prefix Netprotocol/fronted eslint Netprotocol/fronted/src/App.jsx Netprotocol/fronted/src/context/bootHook.js Netprotocol/fronted/src/components/brand/Preloader.jsx Netprotocol/fronted/src/components/brand/LoadingScreen.jsx` → **PASS** (`0` errors, `0` warnings).
- `npm --prefix Netprotocol/fronted run build` → **PASS** (`2,339` modules transformed, built in `5.56s`, `dist/index.html` `7.87 kB`).

### Headless Chromium (Microsoft Edge CDP) End-to-End Verification (`6 passed, 0 failed`)
Tested live against compiled `vite preview`:
- **`T1_Initial_Load_Desktop` (`1440x900`):** Verified `#np-boot-splash` → `#np-preloader` handoff (`duplicateAtOnce: false`), dark `#080d1a` background, `BrandMark` logo, progressbar `0%` → `100%`, all `5` status texts (`INITIALIZING SYSTEM` → `SYSTEM READY`), `scrollWidth <= innerWidth`, and automatic unmount (`PASS`).
- **`T2_SPA_Route_Navigation_No_Preloader`:** Client-side navigation to `/protocols` confirmed preloader stayed unmounted (`preloaderShown=false`) (`PASS`).
- **`T3_Browser_Refresh_Direct_Route`:** Full `Page.reload` on `/protocols` re-displayed the preloader (`0%` → `100%`) and dismissed cleanly (`PASS`).
- **`T4_Mobile_Slow_Network_375px` (`375x812`, `400ms` / `64 KB/s` throttle on `/bitcoin`):** Verified responsive centering (`scrollWidth: 375 === innerWidth: 375`) and full `0%` → `100%` completion (`PASS`).
- **`T5_API_Error_Graceful_Completion` (`/simulators/protocols` with `*/api/*` blocked):** Verified preloader recovered cleanly from failed API calls (`0%` → `100%`) and rendered the destination route without blocking (`PASS`).
- **`T6_Reduced_Motion_And_Tablet_768px` (`768x1024`, `prefers-reduced-motion: reduce`):** Verified tablet layout (`scrollWidth <= innerWidth`) and reduced-motion step transitions (`0%` → `100%`, `SYSTEM READY`) (`PASS`).
