export function logTaskFailure(operation: string, error: unknown): void {
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
      ? error.code
      : undefined;

  console.error(`[tasks] ${operation} failed`, {
    errorType: error instanceof Error ? error.name : "UnknownError",
    ...(code ? { code } : {}),
  });
}
