"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "~/trpc/client";
import { PageHeader } from "~/components/dashboard/page-header";
import { Crane } from "~/components/brand/crane";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { formatAnswer } from "~/lib/format-answer";
import { formatDate } from "~/lib/format";

const PAGE_SIZE = 25;

export default function ResponsesPage() {
  const params = useParams<{ id: string }>();
  const formId = params.id;
  const [page, setPage] = useState(1);
  const utils = trpc.useUtils();

  const form = trpc.forms.getById.useQuery({ formId });
  const { data, isPending, isError } = trpc.responses.list.useQuery({
    formId,
    page,
    pageSize: PAGE_SIZE,
  });
  const del = trpc.responses.delete.useMutation({
    onSuccess: () => {
      toast.success("Response deleted");
      void utils.responses.list.invalidate({ formId });
    },
    onError: (e) => toast.error(e.message),
  });

  const onExport = () => {
    // The streaming download endpoint pipes CSV through the browser instead
    // of buffering the whole payload over tRPC — handles large exports
    // without OOMing the API. Browser handles the file save via the
    // Content-Disposition header set server-side.
    window.location.href = `/api/forms/${formId}/export.csv`;
  };

  const columns = data?.columns ?? [];
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader kicker="Responses" title={form.data?.title ?? "Responses"}>
        <Button asChild variant="outline">
          <Link href={`/forms/${formId}/edit`}>
            <ArrowLeft className="size-4" /> Editor
          </Link>
        </Button>
        <Button onClick={onExport} disabled={total === 0}>
          <Download className="size-4" /> Export CSV
        </Button>
      </PageHeader>

      <div className="px-4 pb-16 md:px-10">
        {isError ? (
          <Card className="p-10 text-center text-sm text-muted-foreground">
            Couldn&apos;t load responses.
          </Card>
        ) : isPending ? (
          <Skeleton className="h-72 w-full" />
        ) : total === 0 ? (
          <Card className="flex flex-col items-center gap-3 p-16 text-center">
            <Crane className="text-brand/80 motif-float size-11" />
            <p className="font-medium">Nothing has landed yet</p>
            <p className="text-muted-foreground text-sm">
              Share your form and the first responses will appear here.
            </p>
            <Button asChild variant="outline">
              <Link href={`/forms/${formId}/share`}>Share form</Link>
            </Button>
          </Card>
        ) : (
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Submitted</TableHead>
                    {columns.map((c) => (
                      <TableHead key={c.id} className="whitespace-nowrap">
                        {c.label}
                      </TableHead>
                    ))}
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="text-muted-foreground whitespace-nowrap text-sm">
                        {formatDate(r.submittedAt)}
                      </TableCell>
                      {columns.map((c) => (
                        <TableCell key={c.id} className="max-w-xs truncate">
                          {formatAnswer(r.answers[c.id])}
                        </TableCell>
                      ))}
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => del.mutate({ responseId: r.id })}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        )}

        {total > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between">
            <p className="text-muted-foreground text-sm">
              Page {page} of {totalPages} · {total} responses
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="size-4" /> Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
