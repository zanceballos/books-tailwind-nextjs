export function normalizeSiteUrl(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) {
    return process.env.NODE_ENV === "production"
      ? "https://jawashelf.netlify.app"
      : "http://localhost:3000";
  }
  const withScheme = /^https?:\/\//i.test(value)
    ? value
    : value.startsWith("localhost") || value.startsWith("127.0.0.1")
    ? `http://${value}`
    : `https://${value}`;
  return withScheme.replace(/\/+$/, "");
}

export const server = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
export const CANONICAL_SITE_URL = normalizeSiteUrl(
  process.env.NEXT_PUBLIC_SITE_URL || "https://jawashelf.netlify.app"
);

export const getServerBaseUrl = (req) => {
  const host = req?.headers?.host;
  if (host) {
    const protoHeader = req.headers["x-forwarded-proto"];
    const isLocal =
      host.startsWith("localhost") || host.startsWith("127.0.0.1");
    const protocol =
      typeof protoHeader === "string"
        ? protoHeader.split(",")[0].trim()
        : isLocal
        ? "http"
        : "https";
    return `${protocol}://${host}`;
  }
  return server;
};
