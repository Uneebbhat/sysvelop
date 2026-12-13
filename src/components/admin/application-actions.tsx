"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DownloadIcon, Trash2Icon } from "lucide-react";
import { callApi } from "@/lib/api-client";
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatusValue } from "@/lib/careers-schema";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { controlClass } from "./content-form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function ApplicationStatusBadge({ status }: { status: ApplicationStatusValue }) {
  return <Badge variant={status === "NEW" ? "default" : status === "REJECTED" ? "outline" : "secondary"}>{STATUS_LABELS[status]}</Badge>;
}

/** Status, CV download and delete for one application. */
export function ApplicationActions({ id, name, status }: { id: string; name: string; status: ApplicationStatusValue }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [confirming, setConfirming] = React.useState(false);
  const url = `/api/admin/careers/applications/${id}`;

  // Pages are hidden, not unmounted, on navigation: don't come back to an open dialog.
  React.useLayoutEffect(() => () => setConfirming(false), []);

  function changeStatus(next: ApplicationStatusValue) {
    startTransition(async () => {
      const result = await callApi(url, "PATCH", { status: next });
      if (!result.ok) return void toast.error(result.message);
      toast.success(`Marked as ${STATUS_LABELS[next].toLowerCase()}`);
      router.refresh();
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await callApi(url, "DELETE");
      if (!result.ok) return void toast.error(result.message);
      toast.success("Application deleted");
      router.push("/admin/careers/applications");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end" aria-busy={pending}>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`status-${id}`}>Status</Label>
        <select
          id={`status-${id}`}
          value={status}
          disabled={pending}
          onChange={(e) => changeStatus(e.target.value as ApplicationStatusValue)}
          className={`${controlClass} h-11 sm:w-44 md:h-9`}
        >
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      {/* A plain link: the browser downloads it with the session cookie. */}
      <a href={`${url}/cv`} className={buttonVariants({ variant: "outline", className: "h-11 px-4 md:h-9" })}>
        <DownloadIcon />
        Download CV
      </a>
      <Button variant="ghost" className="h-11 px-4 text-muted-foreground hover:text-destructive md:h-9" disabled={pending} onClick={() => setConfirming(true)}>
        <Trash2Icon />
        Delete
      </Button>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this application?</AlertDialogTitle>
            <AlertDialogDescription>{`${name}'s application and CV will be permanently removed.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirming(false);
                remove();
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
