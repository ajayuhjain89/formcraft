"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { THEME_LIST } from "@repo/forms";
import type { RouterOutputs } from "@repo/trpc/client";
import { cn } from "~/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { Switch } from "~/components/ui/switch";
import { Separator } from "~/components/ui/separator";

type FormSettings = RouterOutputs["forms"]["getById"]["settings"];

export function SettingsSheet({
  open,
  onOpenChange,
  theme,
  onThemeChange,
  settings,
  onSettingsChange,
  slug,
  onApplySlug,
  hasPassword,
  onSetPassword,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: string;
  onThemeChange: (theme: string) => void;
  settings: FormSettings;
  onSettingsChange: (settings: FormSettings) => void;
  slug: string;
  onApplySlug: (slug: string) => Promise<void>;
  hasPassword: boolean;
  onSetPassword: (password: string | null) => Promise<void>;
}) {
  const [slugDraft, setSlugDraft] = useState(slug);
  const [slugSaving, setSlugSaving] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  const setSetting = (patch: Partial<FormSettings>) => onSettingsChange({ ...settings, ...patch });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Form settings</SheetTitle>
          <SheetDescription>Customize the look and behavior of your form.</SheetDescription>
        </SheetHeader>

        <div className="space-y-6 px-4 pb-8">
          {/* Theme */}
          <section className="space-y-3">
            <Label>Theme</Label>
            <div className="grid grid-cols-2 gap-2">
              {THEME_LIST.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onThemeChange(t.id)}
                  className={cn(
                    "relative overflow-hidden rounded-lg border p-3 text-left transition-all",
                    theme === t.id ? "ring-primary ring-2" : "hover:border-foreground/30",
                  )}
                  style={{ background: t.colors.background, color: t.colors.foreground }}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="size-3 rounded-full"
                      style={{ background: t.colors.primary }}
                    />
                    <span className="text-xs font-medium">{t.name}</span>
                  </div>
                  {theme === t.id && (
                    <Check
                      className="absolute right-2 top-2 size-3.5"
                      style={{ color: t.colors.primary }}
                    />
                  )}
                </button>
              ))}
            </div>
          </section>

          <Separator />

          {/* Behavior */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Multi-page form</Label>
                <p className="text-muted-foreground text-xs">One question group per page</p>
              </div>
              <Switch
                checked={!!settings.multiPage}
                onCheckedChange={(v) => setSetting({ multiPage: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Progress bar</Label>
                <p className="text-muted-foreground text-xs">Show completion progress</p>
              </div>
              <Switch
                checked={!!settings.showProgressBar}
                onCheckedChange={(v) => setSetting({ showProgressBar: v })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Submit button label</Label>
              <Input
                value={settings.submitLabel ?? ""}
                onChange={(e) => setSetting({ submitLabel: e.target.value || undefined })}
                placeholder="Submit"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Completion message</Label>
              <Textarea
                value={settings.closeMessage ?? ""}
                onChange={(e) => setSetting({ closeMessage: e.target.value || undefined })}
                placeholder="Thanks for your response!"
                rows={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Redirect URL (optional)</Label>
              <Input
                value={settings.redirectUrl ?? ""}
                onChange={(e) => setSetting({ redirectUrl: e.target.value || undefined })}
                placeholder="https://example.com/thank-you"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Response limit (optional)</Label>
              <Input
                type="number"
                min={1}
                value={settings.maxResponses ?? ""}
                onChange={(e) =>
                  setSetting({
                    maxResponses: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                placeholder="Unlimited"
              />
            </div>
          </section>

          <Separator />

          {/* Custom slug */}
          <section className="space-y-2">
            <Label>Custom URL slug</Label>
            <div className="flex gap-2">
              <Input
                value={slugDraft}
                onChange={(e) => setSlugDraft(e.target.value)}
                placeholder="my-form"
              />
              <Button
                variant="outline"
                disabled={slugSaving || slugDraft === slug || slugDraft.length < 3}
                onClick={async () => {
                  setSlugSaving(true);
                  await onApplySlug(slugDraft).finally(() => setSlugSaving(false));
                }}
              >
                {slugSaving ? <Loader2 className="size-4 animate-spin" /> : "Update"}
              </Button>
            </div>
            <p className="text-muted-foreground text-xs">/f/{slugDraft || "…"}</p>
          </section>

          <Separator />

          {/* Password protection */}
          <section className="space-y-2">
            <Label>Password protection</Label>
            {hasPassword ? (
              <div className="flex items-center justify-between gap-2">
                <p className="text-muted-foreground text-sm">This form is password protected.</p>
                <Button
                  variant="outline"
                  disabled={pwSaving}
                  onClick={async () => {
                    setPwSaving(true);
                    await onSetPassword(null).finally(() => setPwSaving(false));
                  }}
                >
                  Remove
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  type="password"
                  value={passwordDraft}
                  onChange={(e) => setPasswordDraft(e.target.value)}
                  placeholder="Set a password"
                />
                <Button
                  variant="outline"
                  disabled={pwSaving || passwordDraft.length < 1}
                  onClick={async () => {
                    setPwSaving(true);
                    await onSetPassword(passwordDraft).finally(() => {
                      setPwSaving(false);
                      setPasswordDraft("");
                    });
                  }}
                >
                  {pwSaving ? <Loader2 className="size-4 animate-spin" /> : "Set"}
                </Button>
              </div>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
