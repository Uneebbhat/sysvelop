import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listApplications } from "@/lib/careers";
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatusValue } from "@/lib/careers-schema";
import { ContentPage, SetupNotice } from "@/components/admin/content-page";
import { ApplicationStatusBadge } from "@/components/admin/application-actions";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const dateTime = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default function ApplicationsPage({ searchParams }: PageProps<"/admin/careers/applications">) {
  return (
    <ContentPage title="Applications">
      <Applications searchParams={searchParams} />
    </ContentPage>
  );
}

async function Applications({ searchParams }: Pick<PageProps<"/admin/careers/applications">, "searchParams">) {
  await requireAdmin();
  const rows = await listApplications();
  if (!rows) return <SetupNotice />;

  const raw = (await searchParams).status;
  const status = APPLICATION_STATUSES.includes(raw as ApplicationStatusValue) ? (raw as ApplicationStatusValue) : null;
  const shown = status ? rows.filter((r) => r.status === status) : rows;
  const filters: { label: string; value: ApplicationStatusValue | null; count: number }[] = [
    { label: "All", value: null, count: rows.length },
    ...APPLICATION_STATUSES.map((s) => ({ label: STATUS_LABELS[s], value: s, count: rows.filter((r) => r.status === s).length })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {filters.map((f) => {
          const active = f.value === status;
          return (
            <Link
              key={f.label}
              href={f.value ? `?status=${f.value}` : "?"}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-11 items-center gap-1.5 rounded-md border px-3 text-sm md:h-9",
                active ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-muted",
              )}
            >
              {f.label}
              <span className={active ? "opacity-80" : "text-muted-foreground"}>{f.count}</span>
            </Link>
          );
        })}
      </nav>

      {shown.length ? (
        <div className="overflow-hidden rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Applicant</TableHead>
                <TableHead className="hidden md:table-cell">Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Received</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="max-w-56 whitespace-normal">
                    <Link href={`/admin/careers/applications/${a.id}`} className="font-medium break-words hover:underline">
                      {a.fullName}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">{a.email}</p>
                    <p className="text-xs text-muted-foreground md:hidden">{a.job.title}</p>
                  </TableCell>
                  <TableCell className="hidden max-w-64 whitespace-normal md:table-cell">{a.job.title}</TableCell>
                  <TableCell>
                    <ApplicationStatusBadge status={a.status} />
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{dateTime.format(a.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {rows.length ? "No applications with this status." : "No applications yet. They appear here as soon as someone applies."}
        </p>
      )}
    </div>
  );
}
