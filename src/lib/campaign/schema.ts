import { z } from "zod";
import { oneLine } from "./csv";
import { templateProblems } from "./template";

// Request bodies for /api/admin/campaigns/*.

const column = z.number().int().min(0).max(200);
export const uploadSchema = z.object({
  csv: z.string().min(1, "Choose a CSV file."),
  mapping: z.object({ name: column, company_name: column, email: column }, "Choose a column for each field."),
  includeEmailed: z.boolean(),
});

const line = (max: number, message: string) => z.string().transform(oneLine).pipe(z.string().min(1, message).max(max, message));
export const subjectSchema = line(200, "Write a subject of up to 200 characters.");
export const bodySchema = z.string().trim().min(1, "Write a message.").max(10_000, "Keep the message under 10,000 characters.");

export const messageSchema = z.object({ subject: subjectSchema, body: bodySchema }).superRefine((v, ctx) => {
  for (const message of templateProblems(v.subject, v.body)) ctx.addIssue({ code: "custom", path: ["body"], message });
});

export const templateSchema = z.object({
  id: z.string().max(40).optional(),
  name: line(80, "Name the template (up to 80 characters)."),
  subject: subjectSchema,
  body: bodySchema,
});

export const createSchema = uploadSchema.extend({
  requestKey: z.uuid(),
  name: line(80, "Name the campaign (up to 80 characters)."),
  testProof: z.string().max(100),
  consent: z.literal(true, "Confirm that these recipients agreed to be contacted."),
});

export const firstError = (error: z.ZodError) => error.issues[0]?.message ?? "That request wasn't valid.";
