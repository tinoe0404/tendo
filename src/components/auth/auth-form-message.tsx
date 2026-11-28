import type { AuthActionState } from "@/app/actions/auth";

export function AuthFormMessage({ state }: { state: AuthActionState }) {
  if (state.error) {
    return (
      <p
        role="alert"
        className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2 text-sm"
      >
        {state.error}
      </p>
    );
  }

  if (state.success) {
    return (
      <p
        role="status"
        className="border-primary/20 bg-primary/5 rounded-md border px-3 py-2 text-sm"
      >
        {state.success}
      </p>
    );
  }

  return null;
}
