import { notFound, ok } from "@/lib/api";
import { readOpenRoles } from "@/lib/careers";

/** One open role by its address. */
export async function GET(_req: Request, ctx: RouteContext<"/api/careers/[slug]">) {
  const { slug } = await ctx.params;
  const role = (await readOpenRoles()).find((r) => r.slug === slug);
  return role ? ok({ role }) : notFound();
}
