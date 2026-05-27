import type { Metadata } from "next";
import { ExploreClient } from "./_client";

// Server-rendered metadata for SEO + social sharing. The gallery itself is
// client-rendered because the list will become user-personalized — see
// `./_client.tsx`.
export const metadata: Metadata = {
  title: "Explore — Formcraft",
  description:
    "Browse public forms set in their own worlds — pick one to answer, or fork it as a template.",
  openGraph: {
    title: "Explore — Formcraft",
    description: "Public forms set in their own worlds.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function ExplorePage() {
  return <ExploreClient />;
}
