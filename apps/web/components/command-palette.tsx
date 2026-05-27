"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Plus,
  LayoutDashboard,
  FileText,
  LayoutTemplate,
  Compass,
  Settings,
  Moon,
  Sun,
} from "lucide-react";
import { trpc } from "~/trpc/client";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from "~/components/ui/command";

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const recent = trpc.forms.list.useQuery(
    { filter: "active", page: 1, pageSize: 6 },
    { enabled: open },
  );

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command palette"
      description="Search and jump anywhere in Formcraft"
    >
      <CommandInput placeholder="Search forms, jump to a page, run a command…" />
      <CommandList>
        <CommandEmpty>Nothing here. Try a different search.</CommandEmpty>

        <CommandGroup heading="Create">
          <CommandItem value="new form create" onSelect={() => go("/forms/new")}>
            <Plus /> New form
          </CommandItem>
        </CommandGroup>

        {recent.data && recent.data.items.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Recent forms">
              {recent.data.items.map((f) => (
                <CommandItem
                  key={f.id}
                  value={`form ${f.title}`}
                  onSelect={() => go(`/forms/${f.id}/edit`)}
                >
                  <FileText /> {f.title}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Go to">
          <CommandItem value="dashboard home" onSelect={() => go("/dashboard")}>
            <LayoutDashboard /> Dashboard
          </CommandItem>
          <CommandItem value="my forms list" onSelect={() => go("/forms")}>
            <FileText /> My Forms
          </CommandItem>
          <CommandItem value="templates gallery" onSelect={() => go("/templates")}>
            <LayoutTemplate /> Templates
          </CommandItem>
          <CommandItem value="explore public forms" onSelect={() => go("/explore")}>
            <Compass /> Explore
          </CommandItem>
          <CommandItem value="settings preferences account" onSelect={() => go("/settings")}>
            <Settings /> Settings
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />
        <CommandGroup heading="Preferences">
          <CommandItem
            value="toggle theme dark light mode appearance"
            onSelect={() => {
              setTheme(resolvedTheme === "dark" ? "light" : "dark");
              onOpenChange(false);
            }}
          >
            {resolvedTheme === "dark" ? <Sun /> : <Moon />}
            Switch to {resolvedTheme === "dark" ? "light" : "dark"} mode
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
