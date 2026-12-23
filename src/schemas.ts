import { z } from "zod";

// Zod's own date and UUID types publish a 200-character pattern in every tool
// that uses them. These check the same values and publish only the format.
export const isoDate = () => z.string().refine(value => z.iso.date().safeParse(value).success, "Use a real date as YYYY-MM-DD.")
  .meta({ format: "date" });
export const uuid = () => z.string().refine(value => z.uuid().safeParse(value).success, "Use a UUID.")
  .meta({ format: "uuid" });

/** Name the first bad fields so an agent can fix its request. Never echo values. */
export function inputProblem(error: z.ZodError): string {
  const issues = error.issues.slice(0, 5).map(issue => `${issue.path.join(".") || "input"}: ${issue.message}`);
  return `Invalid input. ${issues.join("; ")}`;
}
