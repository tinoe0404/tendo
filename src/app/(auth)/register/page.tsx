import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create your account"
      description="A clear place to keep your responsibilities in view."
      footer={
        <Link href="/" className="underline-offset-4 hover:underline">
          Back to Tendo
        </Link>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
