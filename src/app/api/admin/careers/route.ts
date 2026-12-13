import { adminGuard, fail, invalid, ok, readJson, serverError } from "@/lib/api";
import { CAREERS_TAG, SLUG_TAKEN, listingData, listListings } from "@/lib/careers";
import { listingSchema, zodFieldErrors } from "@/lib/careers-schema";
import { expireContentFromApi } from "@/lib/content-cache";
import { prisma, prismaCode } from "@/lib/prisma";

/** Every listing, drafts included, in display order. */
export async function GET(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const listings = await listListings();
  return listings ? ok({ listings }) : fail(503, "not_migrated", "Run npm run db:migrate first.");
}

/** Creates a listing. Body: the listing fields (see listingSchema). */
export async function POST(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  const parsed = listingSchema.safeParse(await readJson(req));
  if (!parsed.success) return invalid(zodFieldErrors(parsed.error));

  try {
    const { id } = await prisma().jobListing.create({ data: listingData(parsed.data), select: { id: true } });
    expireContentFromApi(CAREERS_TAG);
    return ok({ id }, 201);
  } catch (e) {
    if (prismaCode(e) === "P2002") return invalid(SLUG_TAKEN);
    console.error("admin: create_listing_failed");
    return serverError();
  }
}
