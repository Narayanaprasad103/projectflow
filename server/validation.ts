import { z } from "zod";

export class RequestValidationError extends Error {
  readonly issues: z.ZodIssue[];

  constructor(issues: z.ZodIssue[]) {
    super("Validation failed");
    this.name = "RequestValidationError";
    this.issues = issues;
  }
}

export function parseWithZod<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new RequestValidationError(result.error.issues);
  }
  return result.data;
}
