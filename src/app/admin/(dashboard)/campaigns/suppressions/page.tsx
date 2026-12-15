import Link from "next/link";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dateTime } from "@/lib/campaign/labels";
import { ifReady, mailSettings } from "@/lib/campaign/server";
import { db } from "@/lib/db";
import { SuppressionForm } from "@/components/admin/campaign-controls";
import { ContentPage, SetupNotice } from "@/components/admin/content-page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function SuppressionsPage() {
  return (
    <ContentPage title="Do not email">
      <Suppressions />
    </ContentPage>
  );
}

async function Suppressions() {
  await requireAdmin();
  await connection();
  const rows = await ifReady(() => db()<{ email: string; reason: string; created_at: Date }[]>`
    select email, reason, created_at from suppressions order by created_at desc
  `);
  if (!rows) return <SetupNotice />;
  const { timeZone } = mailSettings();

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/campaigns" className="text-sm text-muted-foreground hover:underline">
        ← All campaigns
      </Link>
      <p className="text-sm leading-relaxed text-muted-foreground">
        No campaign sends to these addresses. Add anyone who asks you to stop by reply.
      </p>
      <SuppressionForm />
      {rows.length ? (
        <div className="overflow-hidden rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Why</TableHead>
                <TableHead className="hidden sm:table-cell">Added</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.email}>
                  <TableCell className="max-w-64 break-words whitespace-normal">{r.email}</TableCell>
                  <TableCell className="text-muted-foreground">{r.reason}</TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{dateTime(r.created_at, timeZone)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Nobody yet.</p>
      )}
    </div>
  );
}
