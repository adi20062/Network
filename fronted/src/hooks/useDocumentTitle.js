import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SITE_NAME, applyDocumentSeo, resolveRouteSeo } from '../config/seoCatalog';

function formatPageTitle(pageTitle) {
  if (!pageTitle || pageTitle === SITE_NAME) {
    return `${SITE_NAME} | Learn Networking & Cybersecurity`;
  }
  if (pageTitle.includes(SITE_NAME)) {
    return pageTitle;
  }
  return `${pageTitle} | ${SITE_NAME}`;
}

export function useDocumentTitle(customTitle = null) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (customTitle) {
      document.title = formatPageTitle(customTitle);
      return;
    }
    const seo = resolveRouteSeo(pathname);
    document.title = seo.title;
  }, [pathname, customTitle]);
}

export function RouteTitleUpdater() {
  const { pathname } = useLocation();

  useEffect(() => {
    const seo = resolveRouteSeo(pathname);
    applyDocumentSeo(seo);
  }, [pathname]);

  return null;
}

export default useDocumentTitle;
