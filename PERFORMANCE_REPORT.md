# PERFORMANCE REPORT — NETPROTOCOL EXPLORER PRO

**Report Date:** 2026-12-05  
**Build Tool:** Vite v8.4.1 (Rolldown + Tailwind CSS v4)  
**Measurement Method:** Production Vite build analysis + Headless Chromium (Microsoft Edge CDP) navigation timing across `18` canonical public routes.

---

## 1. Bundle & Asset Metrics (`npm --prefix Netprotocol/fronted run build`)

- **Total Modules Transformed:** `2,342` (built in `5.59s`, `sourcemap: false`)
- **Initial HTML (`dist/index.html`):** `8.31 kB` (`2.90 kB` gzip) including zero-JS `#np-boot-splash` preloader
- **Compiled CSS (`assets/index-*.css`):** `101.83 kB` (`16.42 kB` gzip)
- **Initial Entry JS (`assets/index-*.js`):** `187.80 kB` (`51.34 kB` gzip) — down from `392.55 kB` before manual chunking optimization
- **Shared React Vendor Chunk (`assets/vendor-react-*.js`):** `210.39 kB` (`65.73 kB` gzip)
- **Icons Chunk (`assets/vendor-icons-*.js`):** `43.88 kB` (`14.88 kB` gzip)
- **Lazy 3D Three.js Chunk (`assets/vendor-three-*.js`):** `762.31 kB` (`191.34 kB` gzip) — **not** loaded on homepage or standard curriculum routes; fetched strictly on demand when entering 3D simulator labs
- **Route Chunks:** All pages lazy-loaded (`HomePage` `27.11 kB` / `6.91 kB` gzip, `ProtocolsPage` `5.06 kB`, `BitcoinOverviewPage` `7.90 kB`, `SeoHead` `0.74 kB`, `Breadcrumbs` `1.09 kB`)
- **Social Card Image (`og-image.png`):** `1200x630` PNG, `59,073` bytes
- **Largest Single File in `deployment/`:** `762,315` bytes (`< 10 MB` InfinityFree upload limit)

---

## 2. Caching, Compression & Runtime Optimizations

1. **Preloader First-Paint UX (`index.html` + `Preloader.jsx`):** Eliminates blank white/dark startup screens using inline critical splash styling (`#080d1a`) and readiness-driven progress (`0%` → `100%`) with `6000ms` safe timeout fallback.
2. **Apache `mod_deflate` & Immutable Caching (`fronted/public/.htaccess`):** Compresses HTML/CSS/JS/JSON/XML/SVG responses; sets `Cache-Control: public, max-age=31536000, immutable` on hashed `/assets/*` files and `no-cache` on `index.html`.
3. **Resilient API Client (`api.js`):** Enforces `15s` `AbortController` timeouts and at most `1` retry strictly on idempotent `GET`/`HEAD` requests, preventing hung requests or duplicate mutations.
4. **Indexed MySQL Queries:** All `69` tables enforce primary/foreign/search indexes (`001`–`014`), `PDO::ATTR_TIMEOUT => 5`, and bounded `LIMIT`/`OFFSET` pagination to minimize CPU load on shared MySQL hosts like InfinityFree.
5. **Images & CLS:** Brand/protocol visuals render as inline SVGs (zero external font/hero image waterfall blocking LCP); uploaded avatars include explicit `width={64}` `height={64}`, `loading="lazy"`, and `decoding="async"`.

---

## 3. Observed Local Headless Chromium Timing (`test_part28_seo_e2e.mjs`)

- **Routes Audited:** `18` canonical public routes at `1440x900` against compiled `vite preview`
- **Average `DOMContentLoaded` (`domMs`):** **`194 ms`**
- **Average Window `load` (`loadMs`):** **`196 ms`**
- **Horizontal Overflow (`scrollWidth <= innerWidth`):** **Passed** across `1440px` desktop, `768px` tablet, and `375px` mobile viewports.

*(Note: Real-world internet TTFB/LCP on InfinityFree depends on shared host network latency and Cloudflare/SSL termination; run Google PageSpeed Insights / Core Web Vitals on the live domain after upload.)*
