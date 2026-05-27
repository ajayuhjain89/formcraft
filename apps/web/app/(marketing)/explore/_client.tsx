"use client";

import { trpc } from "~/trpc/client";
import { GalleryCard } from "~/components/explore/gallery-card";
import { Skeleton } from "~/components/ui/skeleton";
import { Crane } from "~/components/brand/crane";
import { Kicker } from "~/components/editorial/kicker";

/**
 * Client-side gallery. Lives in `_client.tsx` (Next App Router private
 * filename) so the route's `page.tsx` can be a server component that
 * exports `metadata`; we couldn't export metadata from a "use client" file.
 */
export function ExploreClient() {
  const { data, isPending, isError } = trpc.public.explore.useQuery({ page: 1, pageSize: 48 });
  const items = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl px-5 py-16 md:px-10 md:py-24">
      <Kicker>Explore</Kicker>
      <h1 className="font-display mt-6 max-w-2xl text-[2.75rem] leading-[1.05] tracking-tight md:text-6xl">
        Forms worth answering.
      </h1>
      <p className="text-muted-foreground mt-5 max-w-md text-lg leading-relaxed">
        Public forms from the community. Each one set in its own world.
      </p>

      <div className="mt-14">
        {isError ? (
          <div className="border-rule text-muted-foreground rounded-lg border p-12 text-center text-sm">
            We couldn&apos;t load the gallery right now.
          </div>
        ) : isPending ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="aspect-[4/5] w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="border-rule flex flex-col items-center gap-3 rounded-lg border p-16 text-center">
            <Crane className="text-brand/80 motif-float size-11" />
            <p className="font-medium">No public forms yet</p>
            <p className="text-muted-foreground text-sm">Nothing here yet. Check back soon.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((card) => (
              <div key={card.id} className="aspect-[4/5]">
                <GalleryCard card={card} cta={{ label: "Open form", href: `/f/${card.slug}` }} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
