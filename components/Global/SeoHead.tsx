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
  "Discover your next favorite book with Jawa AI search, spoiler-free recaps, personalized match explanations, and custom cloud bookshelves synced in real time.";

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
  const hasCustomOgImage = Boolean(ogImage && /^https?:\/\//i.test(ogImage));
  const imageUrl = hasCustomOgImage
    ? (ogImage as string)
    : `${CANONICAL_SITE_URL}/icon-512x512.png`;

  const jsonLdItems = jsonLd
    ? Array.isArray(jsonLd)
      ? jsonLd
      : [jsonLd]
    : [];

  return (
    <Head>
      <title>{title}</title>
      <meta key="description" name="description" content={description} />
      <meta
        key="robots"
        name="robots"
        content={noindex ? "noindex, nofollow" : "index, follow"}
      />
      {canonicalUrl && (
        <link key="canonical" rel="canonical" href={canonicalUrl} />
      )}

      {/* Open Graph */}
      <meta key="og:site_name" property="og:site_name" content="JawaShelf" />
      <meta key="og:title" property="og:title" content={title} />
      <meta
        key="og:description"
        property="og:description"
        content={description}
      />
      <meta key="og:type" property="og:type" content={ogType} />
      {canonicalUrl && (
        <meta key="og:url" property="og:url" content={canonicalUrl} />
      )}
      <meta key="og:image" property="og:image" content={imageUrl} />

      {/* Twitter Card */}
      <meta
        key="twitter:card"
        name="twitter:card"
        content={hasCustomOgImage ? "summary_large_image" : "summary"}
      />
      <meta key="twitter:title" name="twitter:title" content={title} />
      <meta
        key="twitter:description"
        name="twitter:description"
        content={description}
      />
      <meta key="twitter:image" name="twitter:image" content={imageUrl} />

      {jsonLdItems.map((schema, index) => (
        <script
          key={`jsonld-${index}`}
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
