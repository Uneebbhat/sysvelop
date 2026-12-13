import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getApplication } from "@/lib/careers";
import { ID_PATTERN } from "@/lib/id";
import { ContentPage } from "@/components/admin/content-page";
import { ApplicationActions, ApplicationStatusBadge } from "@/components/admin/application-actions";

const received = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" });
const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function ApplicationPage({ params }: PageProps<"/admin/careers/applications/[id]">) {
  return (
    <ContentPage title="Application">
      <Detail params={params} />
    </ContentPage>
  );
}

async function Detail({ params }: Pick<PageProps<"/admin/careers/applications/[id]">, "params">) {
  await requireAdmin();
  const { id } = await params;
  const a = ID_PATTERN.test(id) ? await getApplication(id) : null;
  if (!a) notFound();

  // Applicant links are http(s) only (checked on the way in); still never sent our address.
  const external = { target: "_blank", rel: "noopener noreferrer nofollow", className: "break-all underline underline-offset-4" };
  const rows: [string, React.ReactNode][] = [
    ["Email", <a key="e" href={`mailto:${a.email}`} className={external.className}>{a.email}</a>],
    ["WhatsApp", <a key="w" href={`https://wa.me/${a.whatsapp.replace("+", "")}`} {...external}>{a.whatsapp}</a>],
    ["Location", a.location],
    ["Availability", a.availability || "Not given"],
    ["Portfolio", <a key="p" href={a.portfolioUrl} {...external}>{a.portfolioUrl}</a>],
    ["LinkedIn", <a key="l" href={a.linkedinUrl} {...external}>{a.linkedinUrl}</a>],
    ["GitHub", a.githubUrl ? <a key="g" href={a.githubUrl} {...external}>{a.githubUrl}</a> : "Not given"],
    ["CV", `${a.cvName} (${kb(a.cvSize)})`],
    ["Received", `${received.format(a.createdAt)} UTC`],
  ];

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/admin/careers/applications" className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" />
        All applications
      </Link>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold break-words">{a.fullName}</h2>
          <ApplicationStatusBadge status={a.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          Applied for{" "}
          <Link href={`/admin/careers/${a.job.id}`} className="underline underline-offset-4">
            {a.job.title}
          </Link>
        </p>
      </div>

      <ApplicationActions key={a.status} id={a.id} name={a.fullName} status={a.status} />

      <dl className="divide-y rounded-lg border bg-card">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 p-4 sm:grid-cols-[10rem_1fr] sm:gap-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-sm">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="cover-heading" className="rounded-lg border bg-card p-4">
        <h3 id="cover-heading" className="text-sm font-medium">
          Cover letter
        </h3>
        <p className="mt-2 text-sm leading-relaxed whitespace-pre-line break-words text-muted-foreground">{a.coverLetter || "Not given."}</p>
      </section>
    </div>
  );
}
