import React from "react";
import Head from "next/head";
import { CANONICAL_SITE_URL } from "../../config";

export interface SeoHeadProps {
  title: string;
  description?: string;
  /** Path starting with "/" (e.g. "/explore", "/books/details/zyTCAlFPjgYC") */
  canonicalPath?: string;
  ogImage?: string | null;
  ogType?: "website" | "book" | "article";
  noindex?: boolean;
  /** Optional JSON-LD structured data object or array of objects */
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const DEFAULT_DESCRIPTION =
  "Discover your next great read, track pages, save quotes, and explore curated bookshelves with Bookify.";

export function SeoHead({
  title,
  description = DEFAULT_DESCRIPTION,
  canonicalPath,
  ogImage,
  ogType = "website",
  noindex = false,
  jsonLd,
}: SeoHeadProps) {
  const safePath = canonicalPath
    ? canonicalPath.startsWith("/")
      ? canonicalPath
      : `/${canonicalPath}`
    : null;
  const canonicalUrl = safePath ? `${CANONICAL_SITE_URL}${safePath}` : null;
  const imageUrl =
    ogImage && /^https?:\/\//i.test(ogImage)
      ? ogImage
      : `${CANONICAL_SITE_URL}/favicon.svg`;

  const jsonLdItems = jsonLd
    ? Array.isArray(jsonLd)
      ? jsonLd
      : [jsonLd]
    : [];

  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      {noindex ? (
        <meta name="robots" content="noindex, nofollow" />
      ) : (
        <meta name="robots" content="index, follow" />
      )}
      {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}

      {/* Open Graph */}
      <meta property="og:site_name" content="Bookify" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={ogType} />
      {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
      <meta property="og:image" content={imageUrl} />

      {/* Twitter Card */}
      <meta name="twitter:card" content={ogImage ? "summary_large_image" : "summary"} />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={imageUrl} />

      {jsonLdItems.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
          }}
        />
      ))}
    </Head>
  );
}

export default SeoHead;
