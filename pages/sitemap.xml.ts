import type { GetServerSideProps } from "next";
import { CANONICAL_SITE_URL } from "../config";
import { GENRES } from "../lib/genres";

const STATIC_ROUTES: Array<{
  path: string;
  changefreq: "daily" | "weekly" | "monthly";
  priority: string;
}> = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/explore", changefreq: "daily", priority: "0.9" },
  { path: "/trending", changefreq: "daily", priority: "0.9" },
  { path: "/search", changefreq: "weekly", priority: "0.8" },
  { path: "/About", changefreq: "monthly", priority: "0.5" },
  ...GENRES.map((genre) => ({
    path: `/genres/${genre.slug}`,
    changefreq: "daily" as const,
    priority: "0.85",
  })),
];

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const lastmod = new Date().toISOString().split("T")[0];
  const urls = STATIC_ROUTES.map(
    (route) => `  <url>
    <loc>${CANONICAL_SITE_URL}${route.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
  ).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=86400, stale-while-revalidate=604800"
  );
  res.write(xml);
  res.end();

  return { props: {} };
};

export default function SitemapXml() {
  return null;
}
