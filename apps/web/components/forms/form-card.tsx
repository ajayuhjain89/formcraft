"use client";

import { useState } from "react";
import Link from "next/link";
import {
  MoreHorizontal,
  Pencil,
  Inbox,
  BarChart3,
  Share2,
  Copy,
  Archive,
  ArchiveRestore,
  Trash2,
  Globe,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import type { RouterOutputs } from "@repo/trpc/client";
import { trpc } from "~/trpc/client";
import { optimisticPatch, optimisticRemove } from "~/lib/optimistic-list";
import { VisibilityBadge } from "~/components/forms/visibility-badge";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { formatRelative, pluralize } from "~/lib/format";

type FormSummary = RouterOutputs["forms"]["list"]["items"][number];

/**
 * A single row in the forms index — an editorial entry, not a boxed card.
 * Hairline-divided, quiet meta in mono, full action menu intact.
 */
export function FormCard({ form }: { form: FormSummary }) {
  const utils = trpc.useUtils();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const onError = (err: { message: string }) => toast.error(err.message);

  // Optimistic updates apply to EVERY `forms.list` cache variant — the
  // dashboard's "all" filter, the forms-list page's "active"/"archived",
  // and any future search-paged view all see the change instantly. tRPC
  // v11 query keys are `[[path...], { input, type }]`; passing the path
  // prefix matches every variant.
  const listKey = [["forms", "list"]] as const;
  const common = {
    queryClient,
    queryKey: listKey,
    utils: {
      cancel: () => utils.forms.list.cancel(),
      invalidate: () => utils.forms.list.invalidate(),
    },
  };

  const publish = trpc.forms.publish.useMutation({
    ...optimisticPatch<FormSummary, { formId: string }>({
      ...common,
      match: (item, vars) => item.id === vars.formId,
      // Promote drafts to UNLISTED; keep already-public forms PUBLIC.
      patch: (item) => ({
        visibility: item.visibility === "UNPUBLISHED" ? "UNLISTED" : item.visibility,
        publishedAt: item.publishedAt ?? new Date().toISOString(),
      }),
    }),
    onSuccess: () => toast.success("Form published"),
    onError,
  });
  const unpublish = trpc.forms.unpublish.useMutation({
    ...optimisticPatch<FormSummary, { formId: string }>({
      ...common,
      match: (item, vars) => item.id === vars.formId,
      patch: () => ({ visibility: "UNPUBLISHED" as const }),
    }),
    onSuccess: () => toast.success("Form unpublished"),
    onError,
  });
  const duplicate = trpc.forms.duplicate.useMutation({
    onSuccess: () => {
      toast.success("Form duplicated");
      void utils.forms.list.invalidate();
    },
    onError,
  });
  const archive = trpc.forms.archive.useMutation({
    ...optimisticPatch<FormSummary, { formId: string }>({
      ...common,
      match: (item, vars) => item.id === vars.formId,
      patch: () => ({ archivedAt: new Date().toISOString() }),
    }),
    onSuccess: () => toast.success("Form archived"),
    onError,
  });
  const unarchive = trpc.forms.unarchive.useMutation({
    ...optimisticPatch<FormSummary, { formId: string }>({
      ...common,
      match: (item, vars) => item.id === vars.formId,
      patch: () => ({ archivedAt: null }),
    }),
    onSuccess: () => toast.success("Form restored"),
    onError,
  });
  const remove = trpc.forms.delete.useMutation({
    ...optimisticRemove<FormSummary, { formId: string }>({
      ...common,
      match: (item, vars) => item.id === vars.formId,
    }),
    onSuccess: () => toast.success("Form deleted"),
    onError,
  });

  const isArchived = !!form.archivedAt;
  const isPublished = form.visibility !== "UNPUBLISHED";

  return (
    <div className="group hover:bg-card flex items-center justify-between gap-4 rounded-xl px-3 py-4 transition-colors">
      <Link href={`/forms/${form.id}/edit`} className="min-w-0 flex-1">
        <h3 className="group-hover:text-brand truncate font-medium transition-colors">
          {form.title}
        </h3>
        {form.description && (
          <p className="text-muted-foreground mt-0.5 line-clamp-1 text-sm">{form.description}</p>
        )}
        <p className="text-muted-foreground mt-1.5 font-mono text-xs">
          {pluralize(form.responseCount, "response")} · updated {formatRelative(form.updatedAt)}
        </p>
      </Link>

      <div className="flex shrink-0 items-center gap-3">
        <VisibilityBadge visibility={form.visibility} archived={isArchived} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground size-8 opacity-60 transition-opacity group-hover:opacity-100"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem asChild>
              <Link href={`/forms/${form.id}/edit`}>
                <Pencil className="size-4" /> Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/forms/${form.id}/responses`}>
                <Inbox className="size-4" /> Responses
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/forms/${form.id}/analytics`}>
                <BarChart3 className="size-4" /> Analytics
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/forms/${form.id}/share`}>
                <Share2 className="size-4" /> Share
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {isPublished ? (
              <DropdownMenuItem onClick={() => unpublish.mutate({ formId: form.id })}>
                <EyeOff className="size-4" /> Unpublish
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => publish.mutate({ formId: form.id })}>
                <Globe className="size-4" /> Publish
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => duplicate.mutate({ formId: form.id })}>
              <Copy className="size-4" /> Duplicate
            </DropdownMenuItem>
            {isArchived ? (
              <DropdownMenuItem onClick={() => unarchive.mutate({ formId: form.id })}>
                <ArchiveRestore className="size-4" /> Restore
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => archive.mutate({ formId: form.id })}>
                <Archive className="size-4" /> Archive
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{form.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the form and all of its responses. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => remove.mutate({ formId: form.id })}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
