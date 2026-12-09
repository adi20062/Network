import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_PATH,
  applyDocumentSeo,
  resolveRouteSeo,
} from '../../config/seoCatalog';

/**
 * SeoHead — Declarative page-level SEO controller for document title, meta description,
 * canonical URL, robots directives, Open Graph, Twitter Card, and JSON-LD structured data.
 */
export default function SeoHead({
  title,
  description,
  canonicalPath,
  robots,
  ogType,
  ogImage = DEFAULT_OG_IMAGE_PATH,
  ogImageAlt = DEFAULT_OG_IMAGE_ALT,
  breadcrumbs,
  schemas = [],
}) {
  const { pathname } = useLocation();
  const base = useMemo(() => resolveRouteSeo(pathname), [pathname]);

  const resolvedTitle = title || base.title;
  const resolvedDescription = description || base.description;
  const resolvedCanonical = canonicalPath || base.canonicalPath || pathname;
  const resolvedRobots = robots || base.robots || 'index, follow';
  const resolvedOgType = ogType || base.ogType || 'website';
  const breadcrumbsKey = JSON.stringify(breadcrumbs ?? base.breadcrumbs ?? []);
  const schemasKey = JSON.stringify(schemas);

  useEffect(() => {
    const parsedSchemas = schemasKey ? JSON.parse(schemasKey) : [];
    const parsedBreadcrumbs = breadcrumbsKey ? JSON.parse(breadcrumbsKey) : [];
    applyDocumentSeo({
      title: resolvedTitle,
      description: resolvedDescription,
      canonicalPath: resolvedCanonical,
      robots: resolvedRobots,
      ogType: resolvedOgType,
      ogImage,
      ogImageAlt,
      breadcrumbs: parsedBreadcrumbs,
      schemas: parsedSchemas,
    });
  }, [
    resolvedTitle,
    resolvedDescription,
    resolvedCanonical,
    resolvedRobots,
    resolvedOgType,
    ogImage,
    ogImageAlt,
    breadcrumbsKey,
    schemasKey,
  ]);

  return null;
}
