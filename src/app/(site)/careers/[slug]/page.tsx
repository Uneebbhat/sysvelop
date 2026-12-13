import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { careers } from "@/content/careers";
import { notFoundPage } from "@/content/site";
import { servicePageLabels } from "@/content/services";
import { formatDay, readOpenRoles, roleMeta } from "@/lib/careers";
import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { ApplyForm } from "@/components/careers/apply-form";
import { Cta } from "@/components/sections/cta";

// Fully static, like the service pages: a role published after a build is generated on first visit.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  const roles = await readOpenRoles();
  // cacheComponents fails the build on an empty list; this slug simply resolves to a 404.
  return roles.length ? roles.map((r) => ({ slug: r.slug })) : [{ slug: "_none" }];
}

async function findRole(slug: string) {
  return (await readOpenRoles()).find((r) => r.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/careers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const role = await findRole(slug);
  if (!role) return { title: `${notFoundPage.heading} | Sysvelop` };
  return pageMetadata({ title: `${role.title} | Careers | Sysvelop`, description: role.summary, path: `/careers/${slug}` });
}

function List({ id, heading, items }: { id: string; heading: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id} className="border-t border-border py-10 md:py-12">
      <h2 id={id} className="display text-[clamp(1.6rem,1.2rem+1.2vw,2.25rem)] leading-[1.05] tracking-[-0.04em]">
        {heading}
      </h2>
      <ul className="mt-6 flex flex-col gap-3">
        {items.map((item, i) => (
          <li key={i} className="flex gap-3 text-[17px] leading-[1.7] text-muted-foreground md:text-lg">
            <span aria-hidden="true" className="mt-[0.8em] size-1.5 shrink-0 rounded-full bg-signal-text" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function RolePage({ params }: PageProps<"/careers/[slug]">) {
  const { slug } = await params;
  const role = await findRole(slug);
  if (!role) notFound();
  const s = careers.sections;

  return (
    <>
      <PageHero
        crumbs={[
          { label: servicePageLabels.breadcrumbHome, href: "/" },
          { label: careers.breadcrumb, href: "/careers" },
          { label: role.title },
        ]}
        eyebrow={roleMeta(role)}
        title={role.title}
        intro={role.summary}
        cta={false}
      />

      <div className="container-x py-20 md:py-28">
        <div className="max-w-[68ch]">
          <section aria-labelledby="about-heading" className="pb-10 md:pb-12">
            <h2 id="about-heading" className="display text-[clamp(1.6rem,1.2rem+1.2vw,2.25rem)] leading-[1.05] tracking-[-0.04em]">
              {s.about}
            </h2>
            {role.about.split(/\n{2,}/).map((para, i) => (
              <p key={i} className="mt-5 text-[17px] leading-[1.7] whitespace-pre-line text-pretty text-muted-foreground md:text-lg">
                {para}
              </p>
            ))}
          </section>
          <List id="responsibilities-heading" heading={s.responsibilities} items={role.responsibilities} />
          <List id="requirements-heading" heading={s.requirements} items={role.requirements} />
          <List id="nice-heading" heading={s.niceToHave} items={role.niceToHave} />

          {role.compensation || role.closesAt ? (
            <dl className="grid gap-4 border-t border-border py-10 text-[17px] sm:grid-cols-2 md:py-12">
              {role.compensation ? (
                <div>
                  <dt className="label text-signal-text">{careers.compensation}</dt>
                  <dd className="mt-2">{role.compensation}</dd>
                </div>
              ) : null}
              {role.closesAt ? (
                <div>
                  <dt className="label text-signal-text">{careers.closes}</dt>
                  <dd className="mt-2">{formatDay(role.closesAt)}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          <section id="apply" aria-labelledby="apply-heading" className="scroll-mt-24 border-t border-border pt-10 md:pt-12">
            <h2 id="apply-heading" className="display text-[clamp(2rem,1.4rem+2vw,3.25rem)] leading-[1] tracking-[-0.045em]">
              {s.apply}
            </h2>
            <div className="mt-8">
              <ApplyForm slug={role.slug} />
            </div>
          </section>
        </div>
      </div>

      <Cta />
    </>
  );
}
