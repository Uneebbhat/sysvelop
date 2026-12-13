// Careers pages (/careers, /careers/[slug]). Copy approved by the owner, 12 December 2026
// (task.md, Task 1 §1.5). Role text itself is written in /admin/careers and counts as approved.

export const careers = {
  metaTitle: "Careers | Sysvelop",
  metaDescription:
    "Job and internship openings at Sysvelop, a remote-first company building websites, apps, and AI automation.",
  footerLabel: "Careers",
  breadcrumb: "Careers",
  eyebrow: "Careers",
  heading: "Open roles",
  intro: "Job and internship openings at Sysvelop. Every role is remote.",
  empty: "There are no open roles right now.",
  viewRole: "View role",
  kinds: { JOB: "Job", INTERNSHIP: "Internship" },
  employmentTypes: { FULL_TIME: "Full-time", PART_TIME: "Part-time", CONTRACT: "Contract" },
  sections: {
    about: "About the role",
    responsibilities: "What you'll do",
    requirements: "What we're looking for",
    niceToHave: "Nice to have",
    apply: "Apply for this role",
  },
  // TODO(owner): labels below are not in the approved list (task.md §1.5) and need approval.
  compensation: "Compensation",
  closes: "Applications close",
} as const;

export const applyForm = {
  fields: {
    fullName: "Full name",
    email: "Email",
    whatsapp: "WhatsApp number",
    location: "Where are you based?",
    cv: "CV (PDF, up to 4 MB)",
    portfolioUrl: "Portfolio URL",
    linkedinUrl: "LinkedIn URL",
    githubUrl: "GitHub URL (optional)",
    coverLetter: "Cover letter (optional)",
    availability: "Earliest start date (optional)",
  },
  submit: "Send application",
  success: "Thanks. Your application is in, and we'll be in touch if there's a fit.",
  privacyLine: "We use your details only to review your application, and delete them after 12 months.",
  // TODO(owner): everything below is proposed (hints, consent, states and messages), awaiting approval.
  hints: {
    whatsapp: "Include your country code, for example +44 7700 900123.",
    location: "City and country.",
  },
  consent: "I agree that Sysvelop may store this application to review it. It is deleted after 12 months.",
  sending: "Sending…",
  error: "Something went wrong sending your application. Please try again",
  errorEmailPrefix: "or email us at",
  closed: "This role is no longer taking applications.",
  limited: "Too many applications from this connection. Please try again in a few minutes.",
  validation: {
    fullName: "Enter your full name.",
    email: "Enter a valid email address.",
    whatsapp: "Enter a WhatsApp number with its country code, for example +44 7700 900123.",
    location: "Tell us the city and country you're based in.",
    portfolioUrl: "Enter a link to your portfolio, starting with https://.",
    linkedinUrl: "Enter your LinkedIn profile link (linkedin.com).",
    githubUrl: "Enter your GitHub profile link (github.com), or leave it empty.",
    coverLetter: "Keep your cover letter under 4,000 characters.",
    availability: "Keep this under 100 characters.",
    cvMissing: "Attach your CV as a PDF.",
    cvType: "Your CV must be a PDF file.",
    cvSize: "Your CV must be 4 MB or smaller.",
    consent: "Tick the box to agree to us storing your application.",
  },
} as const;
