import Link from "next/link";
import { nav } from "@/content/site";
import { servicePageLabels } from "@/content/services";
import { workplacePolicy as wp } from "@/content/workplace-policy";
import { pageMetadata } from "@/lib/seo";
import { PageHero } from "@/components/shared/page-hero";
import { Cta } from "@/components/sections/cta";

export const metadata = pageMetadata({
  title: wp.metaTitle,
  description: wp.metaDescription,
  path: "/workplace-policy",
});

export default function WorkplacePolicyPage() {
  return (
    <>
      <PageHero
        crumbs={[{ label: servicePageLabels.breadcrumbHome, href: "/" }, { label: wp.heading }]}
        eyebrow={wp.eyebrow}
        title={wp.heading}
        tail={1}
        intro={wp.intro}
      />

      <div className="container-x py-20 md:py-28">
        <div className="max-w-[68ch]">
          {wp.sections.map((s) => (
            <section key={s.id} aria-labelledby={s.id} className="border-t border-border py-10 first:border-t-0 first:pt-0 md:py-12">
              <h2 id={s.id} className="display text-[clamp(1.6rem,1.2rem+1.2vw,2.25rem)] leading-[1.05] tracking-[-0.04em]">
                {s.heading}
              </h2>
              <p className="mt-5 text-[17px] leading-[1.7] text-pretty text-muted-foreground md:text-lg">{s.text}</p>
            </section>
          ))}

          <p className="border-t border-border pt-10 text-[17px] leading-[1.7] md:text-lg">
            {wp.closing.text}{" "}
            <Link href={nav.cta.href} className="font-medium whitespace-nowrap text-signal-text underline underline-offset-4">
              {wp.closing.link}
            </Link>
          </p>
          <p className="mt-6 text-sm text-muted-foreground">
            {wp.lastUpdatedLabel}: {wp.lastUpdated}
          </p>
        </div>
      </div>

      <Cta />
    </>
  );
}
