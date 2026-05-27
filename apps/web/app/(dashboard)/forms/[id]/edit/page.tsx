"use client";

import { useParams } from "next/navigation";
import { BuilderClient } from "~/components/builder/builder-client";

export default function EditFormPage() {
  const params = useParams<{ id: string }>();
  return <BuilderClient formId={params.id} />;
}
