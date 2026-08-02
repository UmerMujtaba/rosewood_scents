import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProductPageContent } from "@/components/product-page-content";
import { ChevronLeft } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { Metadata } from "next";
import type { PerfumeWithDetails } from "@/lib/types";

interface Props {
  params: { slug: string };
}

async function getPerfume(slug: string): Promise<PerfumeWithDetails | null> {
  try {
    const supabase = await createClient();
    const { data: p } = await supabase
      .from("perfumes")
      .select("*, perfume_categories(categories(*)), perfume_notes(scent_notes(*))")
      .eq("slug", slug)
      .single();

    if (!p) return null;

    return {
      ...p,
      categories: (p.perfume_categories as any[])?.map((pc) => pc.categories).filter(Boolean) ?? [],
      scent_notes: (p.perfume_notes as any[])?.map((pn) => pn.scent_notes).filter(Boolean) ?? [],
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const perfume = await getPerfume(params.slug);

  if (!perfume) {
    return {
      title: "Fragrance Not Found",
      description: "The fragrance you're looking for doesn't exist.",
    };
  }

  return {
    title: `${perfume.name} — Rosewood Scents`,
    description: perfume.description || `Discover ${perfume.name}, an artisanal fragrance from Rosewood Scents.`,
    openGraph: {
      title: perfume.name,
      description: perfume.description || undefined,
      images: perfume.image_url ? [{ url: perfume.image_url, width: 800, height: 800 }] : [],
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const perfume = await getPerfume(params.slug);

  if (!perfume) {
    notFound();
  }

  const topNotes = (perfume.scent_notes ?? []).filter((n: any) => n.note_type === "top");
  const midNotes = (perfume.scent_notes ?? []).filter((n: any) => n.note_type === "middle");
  const baseNotes = (perfume.scent_notes ?? []).filter((n: any) => n.note_type === "base");
  const primaryImage = perfume.image_urls?.[0] || perfume.image_url;

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <Link href="/shop" className="inline-flex items-center gap-1 text-sm text-bark/50 hover:text-bark mb-8 transition-colors">
        <ChevronLeft className="w-4 h-4" /> Back to Collection
      </Link>

      <ProductPageContent
        perfume={perfume}
        topNotes={topNotes}
        midNotes={midNotes}
        baseNotes={baseNotes}
        primaryImage={primaryImage}
      />
    </div>
  );
}
