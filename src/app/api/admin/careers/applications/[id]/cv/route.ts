import { adminGuard, notFound } from "@/lib/api";
import { ID_PATTERN } from "@/lib/id";
import { prisma } from "@/lib/prisma";

/** Downloads the applicant's CV. Always an attachment, never shown inline on our origin. */
export async function GET(req: Request, ctx: RouteContext<"/api/admin/careers/applications/[id]/cv">) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!ID_PATTERN.test(id)) return notFound();

  const row = await prisma().jobApplication.findUnique({ where: { id }, select: { cv: true, cvName: true } });
  if (!row) return notFound();

  const ascii = row.cvName.replace(/[^\x20-\x7e]|["\\]/g, "_");
  return new Response(new Uint8Array(row.cv), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(row.cvName)}`,
      "Content-Length": String(row.cv.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
