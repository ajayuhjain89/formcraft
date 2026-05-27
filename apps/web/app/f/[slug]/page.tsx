import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { RouterOutputs } from "@repo/trpc/client";
import { createPublicServerApi } from "~/trpc/server";
import { PublicFormView } from "~/components/forms/public-form-view";

// ISR — re-fetch the form definition at most every 60s per slug. Updates to
// the form (publish/unpublish, edit, archive) call revalidateTag(formTag) on
// the mutation handlers to flush the cache immediately, so the 60s ceiling
// only matters when a mutation handler can't reach this layer (e.g., a
// direct DB poke). Anonymous traffic absorbs the load instead of hammering
// the API on every page view.
export const revalidate = 60;

function formTag(slug: string): string {
  return `form:${slug}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const api = createPublicServerApi({ revalidate: 60, tags: [formTag(slug)] });
    const form = await api.public.getForm.query({ slug });
    return {
      title: `${form.title} · Formcraft`,
      description: form.description ?? "Fill out this form on Formcraft",
      openGraph: {
        title: form.title,
        description: form.description ?? undefined,
        type: "website",
      },
      twitter: {
        card: "summary_large_image",
        title: form.title,
        description: form.description ?? undefined,
      },
    };
  } catch {
    return { title: "Form · Formcraft" };
  }
}

export default async function PublicFormPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let form: RouterOutputs["public"]["getForm"];
  try {
    const api = createPublicServerApi({ revalidate: 60, tags: [formTag(slug)] });
    form = await api.public.getForm.query({ slug });
  } catch {
    notFound();
  }
  return <PublicFormView initialForm={form} />;
}
