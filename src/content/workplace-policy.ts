// Workplace policy page (/workplace-policy). Copy supplied by the owner, Dec 2026: use verbatim.
// Do not add sentences, numbers or promises that are not here.

export const workplacePolicy = {
  metaTitle: "Workplace Policy | Sysvelop",
  metaDescription:
    "How Sysvelop works: a remote-first company that works with clients online, with clear timelines and regular progress updates.",
  footerLabel: "Workplace policy",
  eyebrow: "Company",
  heading: "Workplace policy",
  intro: "Sysvelop is a remote-first company. Here's what that means for the businesses we work with.",
  sections: [
    {
      id: "remote-first",
      heading: "Remote-first",
      text: "Sysvelop works remotely. There is no office to visit: every project, from the first call to launch, runs online.",
    },
    {
      id: "working-with-clients",
      heading: "How we work with clients",
      text: "Each project starts with a short conversation and a written proposal that sets out the scope, price and timeline. Once work begins, you get scheduled check-ins and progress updates you can review as the project moves forward.",
    },
    {
      id: "communication",
      heading: "Communication",
      text: "We keep project communication written and in one place, so decisions and next steps are easy to find. Calls are scheduled in advance at a time that suits both sides.",
    },
    // TODO(owner): [CONFIRM] Not rendered until the owner approves it. Move it into the list above to publish.
    // { id: "accounts-and-data", heading: "Your accounts and data", text: "We ask only for the access a project needs, and we hand everything back when the project is complete." },
  ],
  closing: { text: "Questions about how we work?", link: "Start a project" },
  lastUpdatedLabel: "Last updated",
  // The date the policy text was last changed: update it by hand with the copy.
  lastUpdated: "12 December 2026",
} as const;
