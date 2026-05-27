import type { Metadata } from "next";
import { AuthForm } from "~/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign in · Formcraft" };

export default function LoginPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Welcome back</h1>
        <p className="text-muted-foreground text-sm">Sign in to your Formcraft account</p>
      </div>
      <AuthForm mode="login" />
    </div>
  );
}
