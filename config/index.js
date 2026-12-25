export const server = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://bookify-owl.netlify.app"
    : "http://localhost:3000")
).replace(/\/$/, "");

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
