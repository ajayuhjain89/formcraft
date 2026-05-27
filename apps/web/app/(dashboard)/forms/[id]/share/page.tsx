"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Copy, ExternalLink, Check } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "~/trpc/client";
import { PageHeader } from "~/components/dashboard/page-header";
import { VisibilityBadge } from "~/components/forms/visibility-badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

export default function SharePage() {
  const params = useParams<{ id: string }>();
  const formId = params.id;
  const utils = trpc.useUtils();
  const { data: form, isPending } = trpc.forms.getById.useQuery({ formId });
  const update = trpc.forms.update.useMutation();
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);

  if (isPending || !form) {
    return (
      <div className="p-4 md:p-8">
        <Skeleton className="h-64 w-full max-w-xl" />
      </div>
    );
  }

  const url = `${origin}/f/${form.slug}`;
  const embed = `<iframe src="${url}" width="100%" height="600" frameborder="0"></iframe>`;
  const isLive = form.visibility !== "UNPUBLISHED";

  const copy = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const setVisibility = async (visibility: "PUBLIC" | "UNLISTED" | "UNPUBLISHED") => {
    await update.mutateAsync({ formId, visibility });
    await utils.forms.getById.invalidate({ formId });
    toast.success("Visibility updated");
  };

  return (
    <div>
      <PageHeader title="Share" description={form.title}>
        <Button asChild variant="outline">
          <Link href={`/forms/${formId}/edit`}>
            <ArrowLeft className="size-4" /> Back to editor
          </Link>
        </Button>
      </PageHeader>

      <div className="grid max-w-4xl gap-6 p-4 md:grid-cols-2 md:p-8">
        <Card className="space-y-5 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Visibility</h2>
            <VisibilityBadge visibility={form.visibility} archived={!!form.archivedAt} />
          </div>
          <Select value={form.visibility} onValueChange={(v) => setVisibility(v as never)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UNPUBLISHED">Draft · not accepting responses</SelectItem>
              <SelectItem value="UNLISTED">Unlisted · anyone with the link</SelectItem>
              <SelectItem value="PUBLIC">Public · listed in Explore</SelectItem>
            </SelectContent>
          </Select>

          <div className="space-y-2">
            <label className="text-sm font-medium">Share link</label>
            <div className="flex gap-2">
              <Input readOnly value={url} className="font-mono text-xs" />
              <Button variant="outline" size="icon" onClick={() => copy(url, "Link")}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              </Button>
            </div>
            {!isLive && (
              <p className="text-muted-foreground text-xs">
                Publish the form (Unlisted or Public) for this link to accept responses.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Embed</label>
            <div className="flex gap-2">
              <Input readOnly value={embed} className="font-mono text-xs" />
              <Button variant="outline" size="icon" onClick={() => copy(embed, "Embed code")}>
                <Copy className="size-4" />
              </Button>
            </div>
          </div>

          <Button asChild className="w-full">
            <a href={url} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" /> Open form
            </a>
          </Button>
        </Card>

        <Card className="flex flex-col items-center justify-center gap-4 p-6">
          <h2 className="self-start font-medium">QR code</h2>
          <div className="rounded-xl bg-white p-4">
            <QRCodeSVG value={url} size={180} />
          </div>
          <p className="text-muted-foreground text-center text-xs">
            Scan to open the form on a mobile device.
          </p>
        </Card>
      </div>
    </div>
  );
}
