"use client";

import * as React from "react";
import Link from "next/link";
import { applyForm } from "@/content/careers";
import { site } from "@/content/site";
import { CV_MAX_BYTES, type FieldErrors } from "@/lib/careers-schema";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// Application form on a role page (task.md, Task 1). Posts multipart to the careers API; the
// server validates everything again and its field errors are shown next to each field.

const f = applyForm.fields;
const v = applyForm.validation;
const control = "h-12 bg-card text-base md:text-base";

type Status = { kind: "idle" | "sending" | "success" } | { kind: "error"; message: string; withEmail: boolean };

function Field({
  name,
  label,
  hint,
  error,
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; name: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode;
}) {
  const id = `apply-${name}`;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id} className="text-[15px]">
        {label}
      </Label>
      {children({ id, name, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy || undefined })}
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ApplyForm({ slug }: { slug: string }) {
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [status, setStatus] = React.useState<Status>({ kind: "idle" });
  const formRef = React.useRef<HTMLFormElement>(null);

  // After errors render (and the fieldset is enabled again), take the reader to the first one.
  React.useEffect(() => {
    if (Object.keys(errors).length) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [errors]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status.kind === "sending") return;
    const data = new FormData(e.currentTarget);

    // Quick checks before uploading a large file; the server checks everything again.
    const cv = data.get("cv");
    const early: FieldErrors = {};
    if (!(cv instanceof File) || cv.size === 0) early.cv = v.cvMissing;
    else if (cv.size > CV_MAX_BYTES) early.cv = v.cvSize;
    else if (!/\.pdf$/i.test(cv.name) && cv.type !== "application/pdf") early.cv = v.cvType;
    if (data.get("consent") !== "on") early.consent = v.consent;
    if (Object.keys(early).length) return setErrors(early);

    setErrors({});
    setStatus({ kind: "sending" });
    try {
      const res = await fetch(`/api/careers/${encodeURIComponent(slug)}/applications`, { method: "POST", body: data });
      if (res.ok) {
        setStatus({ kind: "success" });
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: { message?: string; fields?: FieldErrors } } | null;
      if (res.status === 422 && body?.error?.fields) {
        setStatus({ kind: "idle" });
        return setErrors(body.error.fields);
      }
      if (res.status === 413) {
        setStatus({ kind: "idle" });
        return setErrors({ cv: v.cvSize });
      }
      // 404: closed since the page loaded; 429: too many tries. Both carry a readable message.
      const known = res.status === 404 || res.status === 429;
      setStatus({ kind: "error", message: known && body?.error?.message ? body.error.message : applyForm.error, withEmail: !known });
    } catch {
      setStatus({ kind: "error", message: applyForm.error, withEmail: true });
    }
  }

  if (status.kind === "success") {
    return (
      <p role="status" className="border-t border-border pt-8 text-[clamp(1.35rem,1.1rem+0.8vw,1.75rem)] leading-snug font-medium">
        {applyForm.success}
      </p>
    );
  }

  const sending = status.kind === "sending";

  return (
    <form ref={formRef} noValidate onSubmit={onSubmit} className="flex flex-col gap-6" aria-busy={sending}>
      <fieldset disabled={sending} className="flex min-w-0 flex-col gap-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <Field name="fullName" label={f.fullName} error={errors.fullName}>
            {(p) => <Input {...p} required maxLength={100} autoComplete="name" className={control} />}
          </Field>
          <Field name="email" label={f.email} error={errors.email}>
            {(p) => <Input {...p} type="email" required maxLength={254} autoComplete="email" className={control} />}
          </Field>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field name="whatsapp" label={f.whatsapp} hint={applyForm.hints.whatsapp} error={errors.whatsapp}>
            {(p) => <Input {...p} type="tel" required maxLength={24} autoComplete="tel" inputMode="tel" className={control} />}
          </Field>
          <Field name="location" label={f.location} hint={applyForm.hints.location} error={errors.location}>
            {(p) => <Input {...p} required maxLength={100} autoComplete="address-level2" className={control} />}
          </Field>
        </div>
        <Field name="cv" label={f.cv} error={errors.cv}>
          {(p) => <Input {...p} type="file" required accept="application/pdf,.pdf" className="h-12 bg-card py-2.5 text-base md:text-base" />}
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field name="portfolioUrl" label={f.portfolioUrl} error={errors.portfolioUrl}>
            {(p) => <Input {...p} type="url" required maxLength={300} inputMode="url" placeholder="https://" className={control} />}
          </Field>
          <Field name="linkedinUrl" label={f.linkedinUrl} error={errors.linkedinUrl}>
            {(p) => <Input {...p} type="url" required maxLength={300} inputMode="url" placeholder="https://www.linkedin.com/in/" className={control} />}
          </Field>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field name="githubUrl" label={f.githubUrl} error={errors.githubUrl}>
            {(p) => <Input {...p} type="url" maxLength={300} inputMode="url" placeholder="https://github.com/" className={control} />}
          </Field>
          <Field name="availability" label={f.availability} error={errors.availability}>
            {(p) => <Input {...p} maxLength={100} className={control} />}
          </Field>
        </div>
        <Field name="coverLetter" label={f.coverLetter} error={errors.coverLetter}>
          {(p) => <Textarea {...p} maxLength={4000} rows={6} className="min-h-40 bg-card text-base md:text-base" />}
        </Field>

        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-3">
            <input
              id="apply-consent"
              name="consent"
              type="checkbox"
              required
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={errors.consent ? "apply-consent-error" : undefined}
              className="mt-1 size-5 shrink-0 accent-[var(--signal-text)]"
            />
            <label htmlFor="apply-consent" className="text-[15px] leading-relaxed">
              {applyForm.consent}
            </label>
          </div>
          {errors.consent ? (
            <p id="apply-consent-error" className="text-sm text-destructive">
              {errors.consent}
            </p>
          ) : null}
        </div>

        {/* Honeypot: hidden from people and assistive technology. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>
      </fieldset>

      <button type="submit" disabled={sending} className={buttonVariants({ size: "pill", className: "w-full sm:w-auto sm:self-start" })}>
        {sending ? applyForm.sending : applyForm.submit}
      </button>

      <p role="alert" className="text-sm leading-relaxed text-destructive empty:hidden">
        {status.kind === "error" ? (
          <>
            {status.message}
            {status.withEmail && site.contactEmail ? (
              <>
                {", "}
                {applyForm.errorEmailPrefix}{" "}
                <Link href={`mailto:${site.contactEmail}`} className="underline underline-offset-4">
                  {site.contactEmail}
                </Link>
                .
              </>
            ) : null}
          </>
        ) : null}
      </p>

      <p className="text-sm leading-relaxed text-muted-foreground">{applyForm.privacyLine}</p>
    </form>
  );
}
