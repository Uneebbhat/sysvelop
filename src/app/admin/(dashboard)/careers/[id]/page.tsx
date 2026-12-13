import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getListing, listListings } from "@/lib/careers";
import { ID_PATTERN } from "@/lib/id";
import { ContentPage, SetupNotice } from "@/components/admin/content-page";
import { JobListingForm, type ListingItem } from "@/components/admin/job-listing-form";

// `/admin/careers/new` creates; any other id edits.
export default function CareerAdminPage({ params }: PageProps<"/admin/careers/[id]">) {
  return (
    <ContentPage title="Role">
      <Editor params={params} />
    </ContentPage>
  );
}

async function Editor({ params }: Pick<PageProps<"/admin/careers/[id]">, "params">) {
  await requireAdmin();
  const { id } = await params;
  // Also tells us whether the tables exist yet.
  if (!(await listListings())) return <SetupNotice />;
  if (id === "new") return <JobListingForm key="new" />;

  const row = ID_PATTERN.test(id) ? await getListing(id) : null;
  if (!row) notFound();
  const item: ListingItem = {
    id: row.id,
    version: row.version,
    published: row.published,
    title: row.title,
    slug: row.slug,
    kind: row.kind,
    employmentType: row.employmentType,
    location: row.location,
    summary: row.summary,
    about: row.about,
    responsibilities: row.responsibilities,
    requirements: row.requirements,
    niceToHave: row.niceToHave,
    compensation: row.compensation,
    closesAt: row.closesAt ? row.closesAt.toISOString().slice(0, 10) : "",
  };
  return <JobListingForm key={`${id}:${row.version}`} item={item} />;
}
