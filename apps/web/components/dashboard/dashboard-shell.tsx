"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  LayoutTemplate,
  Settings,
  Shield,
  LogOut,
  Menu,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";

import dynamic from "next/dynamic";
import type { RouterOutputs } from "@repo/trpc/client";
import { trpc } from "~/trpc/client";
import { cn } from "~/lib/utils";
import { Logo } from "~/components/brand/logo";
import { Button } from "~/components/ui/button";

// cmdk is client-only; loading it via dynamic(ssr:false) keeps it out of the
// shared SSR chunk (otherwise it breaks prerendering of Next's error pages).
const CommandPalette = dynamic(
  () => import("~/components/command-palette").then((m) => ({ default: m.CommandPalette })),
  { ssr: false },
);
// Same dynamic-import pattern — KeyboardShortcuts mounts a Dialog and listens
// to window keydown; it doesn't need to be in the SSR'd tree.
const KeyboardShortcuts = dynamic(
  () => import("~/components/keyboard-shortcuts").then((m) => ({ default: m.KeyboardShortcuts })),
  { ssr: false },
);
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "~/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";

type SessionUser = NonNullable<RouterOutputs["auth"]["me"]>;

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/forms", label: "My Forms", icon: FileText },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/settings", label: "Settings", icon: Settings },
];

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function DashboardShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const utils = trpc.useUtils();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const logout = trpc.auth.logout.useMutation({
    onSuccess: async () => {
      await utils.auth.me.invalidate();
      toast.success("Signed out. See you soon.");
      router.push("/login");
      router.refresh();
    },
  });

  const nav =
    user.role === "ADMIN" ? [...NAV, { href: "/admin", label: "Admin", icon: Shield }] : NAV;

  const SearchButton = ({ onClick }: { onClick: () => void }) => (
    <button
      type="button"
      onClick={onClick}
      className="text-muted-foreground hover:text-foreground hover:border-foreground/25 border-rule flex w-full items-center gap-2.5 rounded-md border px-3 py-2 text-sm transition-colors"
    >
      <Search className="size-3.5" /> Search
      <kbd className="border-rule text-muted-foreground ml-auto rounded border px-1.5 py-0.5 font-mono text-[10px] leading-none">
        ⌘K
      </kbd>
    </button>
  );

  const NavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="flex-1 px-3 py-3">
      <p className="kicker px-3 pb-3 pt-1">Workspace</p>
      <div className="space-y-0.5">
        {nav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                active ? "text-foreground font-medium" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <span
                  aria-hidden
                  className="bg-brand absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full"
                />
              )}
              <item.icon
                className={cn(
                  "size-4 transition-colors",
                  active ? "text-brand" : "text-muted-foreground/60 group-hover:text-foreground",
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );

  const UserMenu = () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="hover:bg-accent/60 flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors"
        >
          <Avatar className="size-8">
            {user.profileImageUrl && <AvatarImage src={user.profileImageUrl} alt={user.fullName} />}
            <AvatarFallback>{initials(user.fullName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.fullName}</p>
            <p className="text-muted-foreground truncate text-xs">{user.email}</p>
          </div>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => logout.mutate()} disabled={logout.isPending}>
          <LogOut className="size-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="bg-sidebar border-rule hidden w-64 shrink-0 flex-col border-r md:flex">
        <div className="flex h-16 items-center px-5">
          <Logo />
        </div>
        <div className="space-y-2 px-3 pb-1">
          <SearchButton onClick={() => setCmdOpen(true)} />
          <Button
            asChild
            variant="outline"
            className="border-rule w-full justify-start gap-2 font-normal"
          >
            <Link href="/forms/new">
              <Plus className="text-brand size-4" /> New form
            </Link>
          </Button>
        </div>
        <NavLinks />
        <div className="border-rule border-t p-3">
          <UserMenu />
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-rule flex h-14 items-center gap-3 border-b px-4 md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon">
                <Menu className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="bg-sidebar w-64 p-0">
              <SheetHeader className="h-16 justify-center px-5">
                <SheetTitle className="text-left">
                  <Logo />
                </SheetTitle>
              </SheetHeader>
              <div className="space-y-2 px-3 pb-1">
                <Button
                  asChild
                  variant="outline"
                  className="border-rule w-full justify-start gap-2 font-normal"
                >
                  <Link href="/forms/new" onClick={() => setMobileOpen(false)}>
                    <Plus className="text-brand size-4" /> New form
                  </Link>
                </Button>
              </div>
              <NavLinks onNavigate={() => setMobileOpen(false)} />
              <div className="border-rule border-t p-3">
                <UserMenu />
              </div>
            </SheetContent>
          </Sheet>
          <Logo />
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            onClick={() => setCmdOpen(true)}
            aria-label="Search"
          >
            <Search className="size-4" />
          </Button>
        </header>
        <main className="flex-1">{children}</main>
      </div>

      {/* Pointer / keyboard-only overlays. Rendered LAST so their
          dynamic(ssr:false) boundaries don't sit between the SSR'd chrome
          and its hydration. KeyboardShortcuts listens for `?` globally;
          CommandPalette listens for ⌘K. Both invisible at rest. */}
      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
      <KeyboardShortcuts />
    </div>
  );
}
