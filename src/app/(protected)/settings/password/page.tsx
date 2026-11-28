import { PasswordChangeForm } from "@/components/auth/password-change-form";

export default function PasswordSettingsPage() {
  return (
    <section className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Change password
        </h1>
        <p className="text-muted-foreground text-sm leading-6">
          Choose a new password with at least 12 characters. Other active
          sessions will be signed out.
        </p>
      </header>
      <PasswordChangeForm />
    </section>
  );
}
