"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { trpc } from "~/trpc/client";
import { PageHeader } from "~/components/dashboard/page-header";
import { FormCard } from "~/components/forms/form-card";
import { Crane } from "~/components/brand/crane";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";

export default function FormsPage() {
  const [filter, setFilter] = useState<"active" | "archived">("active");
  const [search, setSearch] = useState("");

  const { data, isPending, isError, refetch } = trpc.forms.list.useQuery({
    filter,
    search: search.trim() || undefined,
    page: 1,
    pageSize: 50,
  });

  const items = data?.items ?? [];

  return (
    <div>
      <PageHeader
        kicker="Library"
        title="My Forms"
        description="Everything you've made, in one quiet place."
      >
        <Button asChild>
          <Link href="/forms/new">
            <Plus className="size-4" /> New form
          </Link>
        </Button>
      </PageHeader>

      <div className="space-y-6 px-4 pb-16 md:px-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs value={filter} onValueChange={(v) => setFilter(v as "active" | "archived")}>
            <TabsList>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative w-full sm:max-w-xs">
            <Search className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search forms…"
              className="pl-9"
            />
          </div>
        </div>

        {isError ? (
          <Card className="p-10 text-center">
            <p className="text-muted-foreground text-sm">Couldn&apos;t load your forms.</p>
            <Button variant="outline" className="mt-3" onClick={() => refetch()}>
              Retry
            </Button>
          </Card>
        ) : isPending ? (
          <div className="border-rule border-t">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="border-rule border-b py-5">
                <Skeleton className="h-5 w-52" />
                <Skeleton className="mt-2.5 h-3 w-32" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card className="flex flex-col items-center gap-3 p-12 text-center">
            <Crane className="text-brand/80 motif-float size-11" />
            <div>
              <p className="font-medium">
                {search
                  ? "No matches for that search"
                  : filter === "archived"
                    ? "Nothing archived"
                    : "A blank canvas awaits"}
              </p>
              <p className="text-muted-foreground mx-auto max-w-xs text-sm">
                {filter === "archived"
                  ? "Forms you archive rest here, ready whenever you need them again."
                  : "Start a new form, or open one of the templates."}
              </p>
            </div>
            {filter === "active" && !search && (
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild>
                  <Link href="/forms/new">
                    <Plus className="size-4" /> Start a form
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/templates">Browse templates</Link>
                </Button>
              </div>
            )}
          </Card>
        ) : (
          <div className="-mx-3">
            {items.map((form) => (
              <FormCard key={form.id} form={form} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
