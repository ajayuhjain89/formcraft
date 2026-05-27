"use client";

import { ShieldAlert, Ban, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "~/trpc/client";
import { PageHeader } from "~/components/dashboard/page-header";
import { VisibilityBadge } from "~/components/forms/visibility-badge";
import { Card } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { formatDate } from "~/lib/format";

export default function AdminPage() {
  const utils = trpc.useUtils();
  const stats = trpc.admin.stats.useQuery();
  const users = trpc.admin.listUsers.useQuery({ page: 1, pageSize: 50 });
  const forms = trpc.admin.listForms.useQuery({ page: 1, pageSize: 50 });
  const me = trpc.auth.me.useQuery();

  const disableUser = trpc.admin.disableUser.useMutation({
    onSuccess: () => {
      toast.success("Account disabled");
      void utils.admin.listUsers.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const enableUser = trpc.admin.enableUser.useMutation({
    onSuccess: () => {
      toast.success("Account enabled");
      void utils.admin.listUsers.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  if (stats.isError) {
    return (
      <div>
        <PageHeader kicker="Admin" title="Admin" />
        <div className="px-4 pb-16 md:px-10">
          <Card className="flex flex-col items-center gap-3 p-12 text-center">
            <ShieldAlert className="text-muted-foreground size-8" />
            <p className="font-medium">Admin access required</p>
            <p className="text-muted-foreground text-sm">
              You don&apos;t have permission to view this page.
            </p>
          </Card>
        </div>
      </div>
    );
  }

  const cards = [
    { label: "Users", value: stats.data?.totalUsers },
    { label: "Forms", value: stats.data?.totalForms },
    { label: "Responses", value: stats.data?.totalResponses },
    { label: "Views", value: stats.data?.totalViews },
  ];

  return (
    <div>
      <PageHeader kicker="Admin" title="Admin" description="Platform-wide overview." />
      <div className="space-y-14 px-4 pb-20 md:px-10">
        <div className="bg-card shadow-depth grid grid-cols-2 gap-x-2 gap-y-7 rounded-2xl px-3 py-8 md:grid-cols-4 md:gap-y-0">
          {cards.map((c) => (
            <div key={c.label} className="px-4 md:px-6">
              <p className="kicker">{c.label}</p>
              {stats.isPending ? (
                <Skeleton className="mt-3 h-9 w-14" />
              ) : (
                <p className="font-display mt-2 text-4xl leading-none tabular-nums">{c.value}</p>
              )}
            </div>
          ))}
        </div>

        <section className="space-y-4">
          <p className="kicker">Users</p>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Forms</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.data?.items.map((u) => {
                    const isSelf = me.data?.id === u.id;
                    const isAdmin = u.role === "ADMIN";
                    const isDisabled = !!u.disabledAt;
                    return (
                      <TableRow key={u.id} className={isDisabled ? "opacity-60" : undefined}>
                        <TableCell className="font-medium">{u.fullName}</TableCell>
                        <TableCell className="text-muted-foreground">{u.email}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={isAdmin ? "default" : "secondary"}>{u.role}</Badge>
                            {isDisabled && <Badge variant="destructive">Disabled</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="tabular-nums">{u.formCount}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(u.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          {/* Disable/Enable. Refused server-side for self and
                              for other admins; we mirror those guards in the UI
                              so the disabled buttons explain themselves. */}
                          {isDisabled ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={isSelf || enableUser.isPending}
                              onClick={() => enableUser.mutate({ userId: u.id })}
                            >
                              <RotateCcw className="size-3.5" /> Enable
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-destructive"
                              disabled={isSelf || isAdmin || disableUser.isPending}
                              onClick={() => disableUser.mutate({ userId: u.id })}
                              title={
                                isSelf
                                  ? "You can't disable your own account"
                                  : isAdmin
                                    ? "Demote first to disable"
                                    : "Disable account"
                              }
                            >
                              <Ban className="size-3.5" /> Disable
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Card>
        </section>

        <section className="space-y-4">
          <p className="kicker">All forms</p>
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Visibility</TableHead>
                    <TableHead>Responses</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {forms.data?.items.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-medium">{f.title}</TableCell>
                      <TableCell className="text-muted-foreground">{f.ownerEmail}</TableCell>
                      <TableCell>
                        <VisibilityBadge visibility={f.visibility} />
                      </TableCell>
                      <TableCell className="tabular-nums">{f.responseCount}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(f.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}
