import type { QueryClient } from "@tanstack/react-query";

/**
 * Optimistic-update helpers for paginated lists fetched via React Query.
 *
 * The previous version of these helpers targeted a SINGLE list-query input
 * (e.g. `{ filter: "all", page: 1, pageSize: 100 }`) — fine for the
 * dashboard view, but `/forms` opens the same `forms.list` endpoint with
 * `{ filter: "active" | "archived", search?, pageSize: 50 }` and missed the
 * optimistic patch entirely. We now operate on EVERY cached variant under
 * a path prefix via `queryClient.setQueriesData`, so a delete from any
 * view ripples to all of them.
 *
 * The shape of each cached page is `{ items: T[]; total: number; … }` with
 * `T extends { id: string }`. We only touch the `items` array and `total`;
 * other meta fields (page, pageSize) are passed through untouched.
 */

interface ListData<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

interface CommonOpts {
  /**
   * tRPC v11 query-key prefix, e.g. `[["forms", "list"]]`. Get it with
   * `getQueryKey(trpc.forms.list)` or hand-write the array. Any cache
   * entry whose key starts with this prefix is updated.
   */
  queryKey: readonly unknown[];
  /** Raw React Query client. From `useQueryClient()` at the call site. */
  queryClient: QueryClient;
  /**
   * tRPC utils path to invalidate after the mutation settles, so the
   * server's view eventually wins. e.g. `utils.forms.list`.
   */
  utils: {
    cancel: () => Promise<void>;
    invalidate: () => Promise<void> | void;
  };
}

/**
 * Apply an updater to every cached list page matching `queryKey`. Returns
 * a snapshot of the previous data per cache entry so the caller can roll
 * back on error.
 */
function updateMatching<TItem extends { id: string }>(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  updater: (data: ListData<TItem>) => ListData<TItem>,
): Array<[readonly unknown[], ListData<TItem> | undefined]> {
  const snapshots: Array<[readonly unknown[], ListData<TItem> | undefined]> = [];
  queryClient.setQueriesData<ListData<TItem>>({ queryKey }, (data) => {
    // Snapshot before mutating so we can rollback. setQueriesData calls
    // this updater per match, giving us a chance to record each one.
    return data ? updater(data) : data;
  });
  // Capture snapshots separately — setQueriesData doesn't expose query
  // identity from the updater, so we re-query to record per-cache prior.
  const matches = queryClient.getQueriesData<ListData<TItem>>({ queryKey });
  for (const [key, data] of matches) snapshots.push([key as readonly unknown[], data]);
  return snapshots;
}

/**
 * Remove an item from every list variant matching `queryKey`. Useful for
 * `forms.delete` — the same form should disappear from the dashboard's
 * "all", the forms-list's "active", and the command palette's recent list
 * the instant the user clicks delete.
 */
export function optimisticRemove<TItem extends { id: string }, TVars>(opts: CommonOpts & {
  match: (item: TItem, vars: TVars) => boolean;
}) {
  return {
    onMutate: async (vars: TVars) => {
      await opts.utils.cancel();
      // Capture priors BEFORE we mutate so we can put them back on error.
      const priors = opts.queryClient.getQueriesData<ListData<TItem>>({ queryKey: opts.queryKey });
      updateMatching<TItem>(opts.queryClient, opts.queryKey, (data) => {
        const items = data.items.filter((it) => !opts.match(it, vars));
        return {
          ...data,
          items,
          total: Math.max(0, data.total - (data.items.length - items.length)),
        };
      });
      return { priors };
    },
    onError: (
      _err: unknown,
      _vars: TVars,
      ctx: { priors: Array<[readonly unknown[], ListData<TItem> | undefined]> } | undefined,
    ) => {
      if (!ctx) return;
      for (const [key, data] of ctx.priors) {
        opts.queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => {
      void opts.utils.invalidate();
    },
  };
}

/**
 * Shallow-merge a patch into every matching item across all list variants.
 * Use for state-flip mutations like `archive` / `publish` — the user sees
 * the visibility badge / archived state change instantly.
 */
export function optimisticPatch<TItem extends { id: string }, TVars>(opts: CommonOpts & {
  match: (item: TItem, vars: TVars) => boolean;
  patch: (item: TItem, vars: TVars) => Partial<TItem>;
}) {
  return {
    onMutate: async (vars: TVars) => {
      await opts.utils.cancel();
      const priors = opts.queryClient.getQueriesData<ListData<TItem>>({ queryKey: opts.queryKey });
      updateMatching<TItem>(opts.queryClient, opts.queryKey, (data) => ({
        ...data,
        items: data.items.map((it) =>
          opts.match(it, vars) ? { ...it, ...opts.patch(it, vars) } : it,
        ),
      }));
      return { priors };
    },
    onError: (
      _err: unknown,
      _vars: TVars,
      ctx: { priors: Array<[readonly unknown[], ListData<TItem> | undefined]> } | undefined,
    ) => {
      if (!ctx) return;
      for (const [key, data] of ctx.priors) {
        opts.queryClient.setQueryData(key, data);
      }
    },
    onSettled: () => {
      void opts.utils.invalidate();
    },
  };
}
