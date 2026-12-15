import { unsubscribe } from "@/lib/campaign/store";
import { db } from "@/lib/db";

// The List-Unsubscribe address. Mail providers POST here for one-click unsubscribe (RFC 8058), so
// there is no origin check: the unguessable token is the permission.

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
type Ctx = RouteContext<"/api/unsubscribe/[token]">;

export async function POST(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  if (!TOKEN.test(token)) return new Response("Not found", { status: 404 });
  try {
    return (await unsubscribe(db(), token)) ? new Response("Unsubscribed") : new Response("Not found", { status: 404 });
  } catch {
    console.error("unsubscribe: failed");
    return new Response("Try again later", { status: 500 });
  }
}

// A GET must not unsubscribe: link scanners open every link. Show the confirmation page instead.
export async function GET(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  return Response.redirect(new URL(`/unsubscribe/${encodeURIComponent(token)}`, req.url), 302);
}
