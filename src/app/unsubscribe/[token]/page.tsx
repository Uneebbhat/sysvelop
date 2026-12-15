import { Suspense } from "react";
import type { Metadata } from "next";
import { refresh } from "next/cache";
import { connection } from "next/server";
import { emailCopy as copy } from "@/content/email";
import { emailForToken, unsubscribe } from "@/lib/campaign/store";
import { db } from "@/lib/db";
import { LogoImage } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: copy.unsubscribeButton, robots: { index: false, follow: false } };

const heading = "text-2xl leading-snug font-medium break-words";

export default function UnsubscribePage({ params }: PageProps<"/unsubscribe/[token]">) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-xl flex-col justify-center gap-6 px-6 py-16">
      <LogoImage className="h-7 self-start" />
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Unsubscribe params={params} />
      </Suspense>
    </main>
  );
}

async function Unsubscribe({ params }: Pick<PageProps<"/unsubscribe/[token]">, "params">) {
  await connection();
  const { token } = await params;
  const email = /^[A-Za-z0-9_-]{43}$/.test(token) ? await emailForToken(db(), token) : null;
  if (!email) return <h1 className={heading}>{copy.unsubscribeUnknown}</h1>;

  const [done] = await db()`select 1 from suppressions where email = ${email}`;
  if (done) {
    return (
      <h1 role="status" className={heading}>
        {copy.unsubscribed(email)}
      </h1>
    );
  }

  async function confirm() {
    "use server";
    await unsubscribe(db(), token);
    refresh();
  }

  return (
    <form action={confirm} className="flex flex-col items-start gap-6">
      <h1 className={heading}>{copy.unsubscribeAsk(email)}</h1>
      <Button type="submit" className="h-11 px-5">
        {copy.unsubscribeButton}
      </Button>
    </form>
  );
}
