import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to pick up where you left off."
      footer={
        <Link href="/" className="underline-offset-4 hover:underline">
          Back to Tendo
        </Link>
      }
    >
      <LoginForm />
    </AuthCard>
  );
}
