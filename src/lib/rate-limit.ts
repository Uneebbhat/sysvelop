import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { db } from "./db";

/**
 * The client's IP, trusted only from the proxy that actually sets it. A forwarding header is just
 * a request header: unless a proxy we control overwrites it, the client can send any value, so
 * believing it lets an attacker rotate it to dodge every per-IP limit (SECURITY-PENTEST, Finding 1).
 */
async function clientIp() {
  const h = await headers();
  // On Vercel the platform sets x-vercel-forwarded-for to the true client and overwrites any
  // value the client tried to send, so here it is trustworthy.
  if (process.env.VERCEL) return h.get("x-vercel-forwarded-for")?.trim() || "unknown";
  // Off Vercel (local or self-host) there is no trusted proxy, so no forwarding header can be
  // believed. Per-IP limiting is best-effort here; the per-account limit below is the real guard.
  return "unknown";
}

/**
 * Simple limit. True while the subject is within `limit` tries per window.
 * Pass `subject` to key on something the attacker can't rotate (e.g. the account being signed
 * into); otherwise it keys on the client IP.
 */
export async function rateLimit(action: string, limit: number, windowSeconds: number, subject?: string) {
  const identifier = subject ?? (await clientIp());
  // Hashed, so raw IP addresses (or emails) are never stored.
  const key = `${action}:${createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "").update(identifier).digest("hex")}`;

  const sql = db();
  await sql`insert into rate_limit_hits (key) values (${key})`;
  const [{ count }] = await sql<{ count: number }[]>`
    select count(*)::int as count from rate_limit_hits
    where key = ${key} and hit_at > now() - make_interval(secs => ${windowSeconds})
  `;
  return count <= limit;
}
