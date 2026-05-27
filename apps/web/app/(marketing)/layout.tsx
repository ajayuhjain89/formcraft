import Link from "next/link";
import { Logo } from "~/components/brand/logo";
import { Button } from "~/components/ui/button";
import { AmbientBackdrop } from "~/components/atmosphere/ambient-backdrop";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <AmbientBackdrop />
      <header className="border-rule bg-background/70 sticky top-0 z-40 flex h-16 items-center justify-between border-b px-5 backdrop-blur-xl md:px-10">
        <Logo />
        <nav className="flex items-center gap-5 sm:gap-7">
          <Link
            href="/explore"
            className="kicker hover:text-foreground hidden transition-colors sm:inline"
          >
            Explore
          </Link>
          <Link href="/pricing" className="kicker hover:text-foreground transition-colors">
            Pricing
          </Link>
          <Link href="/login" className="kicker hover:text-foreground transition-colors">
            Sign in
          </Link>
          <Button asChild size="sm">
            <Link href="/register">Get started</Link>
          </Button>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-rule border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 px-5 py-12 md:flex-row md:items-center md:px-10">
          <Logo />
          <p className="kicker">© {new Date().getFullYear()} Formcraft · Made with care</p>
        </div>
      </footer>
    </div>
  );
}
