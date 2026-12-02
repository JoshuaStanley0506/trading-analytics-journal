export function authOrigin() {
  const url = process.env.SITE_URL
    ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return new URL(url).origin;
}
