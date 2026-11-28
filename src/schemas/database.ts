import { z } from "zod";

export const databaseUrlSchema = z
  .string()
  .url()
  .refine(
    (value) => ["postgres:", "postgresql:"].includes(new URL(value).protocol),
    {
      message: "DATABASE_URL must use the postgres:// or postgresql:// scheme.",
    },
  );
