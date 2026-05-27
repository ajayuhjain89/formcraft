"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutTemplate } from "lucide-react";
import { toast } from "sonner";
import { getTheme } from "@repo/forms";
import { trpc } from "~/trpc/client";
import { PageHeader } from "~/components/dashboard/page-header";
import { GalleryCard } from "~/components/explore/gallery-card";
import { Crane } from "~/components/brand/crane";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { cn } from "~/lib/utils";

// Lead with a dark world (gravity, not pale void), then lights, with the
// remaining dark pinned to the end so it lands bottom-right of the release —
// a diagonal mass axis across the spread.
function curate<T extends { theme: string }>(items: T[]): T[] {
  const dark = items.filter((i) => getTheme(i.theme).scheme === "dark");
  const light = items.filter((i) => getTheme(i.theme).scheme === "light");
  if (dark.length >= 2) {
    const [hero, ...restDark] = dark;
    const accent = restDark.pop();
    if (hero && accent) {
      return [hero, ...light, ...restDark, accent];
    }
  }
  return [...dark, ...light];
}

// Tile any tail length cleanly. 1 item → full row; 2 → 7/5 seam continuing
// the anchor; 3+ → 3-per-row in cols-12, with the last (orphan) row stretched
// so cards never float against empty grid cells.
function tailSpan(idx: number, total: number): string {
  if (total === 1) return "sm:col-span-2 lg:col-span-12";
  if (total === 2) return idx === 0 ? "lg:col-span-7" : "lg:col-span-5";
  const orphans = total % 3;
  const fullRows = Math.floor(total / 3);
  const inOrphanRow = orphans !== 0 && idx >= fullRows * 3;
  if (!inOrphanRow) return "lg:col-span-4";
  return orphans === 1 ? "lg:col-span-12" : "lg:col-span-6";
}

export default function TemplatesPage() {
  const router = useRouter();
  const { data, isPending, isError } = trpc.public.templates.useQuery({ page: 1, pageSize: 60 });
  const create = trpc.forms.create.useMutation();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const applyTemplate = (templateId: string) => {
    setPendingId(templateId);
    create.mutate(
      { templateId },
      {
        onSuccess: (form) => {
          toast.success("Added to your forms");
          router.push(`/forms/${form.id}/edit`);
        },
        onError: (err) => {
          setPendingId(null);
          toast.error(err.message);
        },
      },
    );
  };

  const cta = (id: string) => ({
    label: "Use template",
    onClick: () => applyTemplate(id),
    pending: pendingId === id,
  });

  const items = data?.items ?? [];
  const sorted = curate(items);
  const [featured, second, third, ...tail] = sorted;

  return (
    <div>
      <PageHeader
        kicker="Gallery"
        title="Templates"
        description="A curated wall of crafted form-worlds. Pick one, then make it yours."
      />
      <div className="px-4 pb-24 md:px-10">
        {isError ? (
          <Card className="text-muted-foreground p-10 text-center text-sm">
            We couldn&apos;t load templates.
          </Card>
        ) : isPending ? (
          <div className="grid gap-6 lg:grid-cols-12 lg:[grid-template-rows:232px_232px]">
            <Skeleton className="h-[330px] rounded-xl lg:col-span-7 lg:row-span-2 lg:h-auto" />
            <Skeleton className="h-[240px] rounded-xl lg:col-span-5 lg:h-auto" />
            <Skeleton className="h-[240px] rounded-xl lg:col-span-5 lg:h-auto" />
          </div>
        ) : items.length === 0 ? (
          <Card className="flex flex-col items-center gap-3 p-16 text-center">
            <LayoutTemplate className="text-muted-foreground size-8" />
            <p className="font-medium">No templates yet</p>
            <p className="text-muted-foreground text-sm">Templates will appear here soon.</p>
          </Card>
        ) : (
          <>
            {/* Anchor spread — featured holds two stacked posters in alignment */}
            <div className="grid gap-6 lg:grid-cols-12 lg:[grid-template-rows:232px_232px]">
              {featured && (
                <div className="h-[330px] lg:col-span-7 lg:row-span-2 lg:h-auto">
                  <GalleryCard card={featured} featured cta={cta(featured.id)} />
                </div>
              )}
              {second && (
                <div className="h-[240px] lg:col-span-5 lg:h-auto">
                  <GalleryCard card={second} cta={cta(second.id)} />
                </div>
              )}
              {third && (
                <div className="h-[240px] lg:col-span-5 lg:h-auto">
                  <GalleryCard card={third} cta={cta(third.id)} />
                </div>
              )}
            </div>

            {/* Release — continues the hero's seam when tail===2, otherwise
                tiles 3-per-row at lg with orphans stretched to fill width.
                Cards never float against empty cells. */}
            {tail.length > 0 && (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-12">
                {tail.map((card, i) => (
                  <div key={card.id} className={cn("h-[300px]", tailSpan(i, tail.length))}>
                    <GalleryCard card={card} cta={cta(card.id)} />
                  </div>
                ))}
              </div>
            )}

            {/* Quiet close */}
            <div className="mt-20 flex flex-col items-center gap-3 text-center">
              <Crane className="text-brand/40 size-7" />
              <p className="kicker">{items.length} worlds, more on the way</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
