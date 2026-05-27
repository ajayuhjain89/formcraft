"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { trpc } from "~/trpc/client";
import { SceneLoader } from "~/components/scene/scene-loader";
import { Crane } from "~/components/brand/crane";
import { AmbientBackdrop } from "~/components/atmosphere/ambient-backdrop";
import { Button } from "~/components/ui/button";

const STAGES = ["Preparing a blank canvas", "Setting the stage", "Almost ready"];

export default function NewFormPage() {
  const router = useRouter();
  const started = useRef(false);
  const create = trpc.forms.create.useMutation();

  const [stage, setStage] = useState(0);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = useCallback(() => {
    setFailed(false);
    setSlow(false);
    setStage(0);
    create.mutate(
      {},
      {
        onSuccess: (form) => {
          router.replace(`/forms/${form.id}/edit`);
          router.refresh();
        },
        onError: () => setFailed(true),
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // Kick off once (guarded against StrictMode double-invoke).
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, [start]);

  // Calm stage progression + a safety net so we never spin forever.
  useEffect(() => {
    if (failed) return;
    const cycle = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 2400);
    const safety = setTimeout(() => setSlow(true), 12000);
    return () => {
      clearInterval(cycle);
      clearTimeout(safety);
    };
  }, [failed]);

  if (failed || slow) {
    return (
      <div className="relative flex min-h-[70vh] flex-col items-center justify-center gap-5 px-6 text-center">
        <AmbientBackdrop />
        <Crane className="text-brand/70 size-12" />
        <div className="space-y-1.5">
          <p className="text-lg font-medium">
            {failed ? "That didn't go through" : "This is taking longer than usual"}
          </p>
          <p className="text-muted-foreground mx-auto max-w-xs text-sm">
            {failed
              ? "We couldn't start a new form just now."
              : "Still working on it. You can wait, or try again."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button onClick={start}>Try again</Button>
          <Button asChild variant="ghost">
            <Link href="/forms">Back to forms</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <SceneLoader message={STAGES[stage]} />;
}
