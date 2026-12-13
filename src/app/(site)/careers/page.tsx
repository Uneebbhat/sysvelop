import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { careers } from "@/content/careers";
import { servicePageLabels } from "@/content/services";
import { readOpenRoles, roleMeta } from "@/lib/careers";
import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { Cta } from "@/components/sections/cta";

export const metadata = pageMetadata({
  title: careers.metaTitle,
  description: careers.metaDescription,
  path: "/careers",
});

export default async function CareersPage() {
  const roles = await readOpenRoles();

  return (
    <>
      <PageHero
        crumbs={[{ label: servicePageLabels.breadcrumbHome, href: "/" }, { label: careers.breadcrumb }]}
        eyebrow={careers.eyebrow}
        title={careers.heading}
        tail={1}
        intro={careers.intro}
        cta={false}
      />

      <div className="container-x py-20 md:py-28">
        {roles.length ? (
          <ul className="max-w-4xl border-b border-border">
            {roles.map((role) => (
              <li key={role.id} className="group relative border-t border-border py-10 md:py-12">
                <p className="label text-signal-text">{roleMeta(role)}</p>
                <h2 className="display mt-4 text-[clamp(1.75rem,1.2rem+1.6vw,2.75rem)] leading-[1.05] tracking-[-0.04em]">
                  {/* The whole row is the link's hit area; the visible "View role" is decoration. */}
                  <Link href={`/careers/${role.slug}`} className="after:absolute after:inset-0 group-hover:text-signal-text">
                    {role.title}
                  </Link>
                </h2>
                <p className="mt-4 max-w-[68ch] text-[17px] leading-[1.7] text-pretty text-muted-foreground md:text-lg">{role.summary}</p>
                <span aria-hidden="true" className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-medium">
                  {careers.viewRole}
                  <ArrowUpRight className="nudge size-4" />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="max-w-[68ch] border-t border-border pt-10 text-[17px] leading-[1.7] text-muted-foreground md:text-lg">
            {careers.empty}
          </p>
        )}
      </div>

      <Cta />
    </>
  );
}
