import type { Metadata } from "next";
import { AuthForm } from "~/components/auth/auth-form";

export const metadata: Metadata = { title: "Create account · Formcraft" };

export default function RegisterPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Create your account</h1>
        <p className="text-muted-foreground text-sm">Start building beautiful forms in minutes</p>
      </div>
      <AuthForm mode="register" />
    </div>
  );
}
