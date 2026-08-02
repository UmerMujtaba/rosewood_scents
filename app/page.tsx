import Link from "next/link";
import Image from "next/image";
import { createPublicClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { NewsletterForm } from "@/components/newsletter-form";
import { Leaf, Beaker, Gift } from "lucide-react";
import type { Perfume, ScentNote } from "@/lib/types";

export const revalidate = 60;

async function getFeaturedPerfumes(): Promise<Perfume[]> {
  try {
    const supabase = await createPublicClient();
    const { data } = await supabase
      .from("perfumes")
      .select("*")
      .eq("is_featured", true)
      .order("created_at", { ascending: false })
      .limit(4);
    return data ?? [];
  } catch {
    return [];
  }
}

async function getScentNotes(): Promise<ScentNote[]> {
  try {
    const supabase = await createPublicClient();
    const { data } = await supabase
      .from("scent_notes")
      .select("*")
      .order("note_type", { ascending: true });
    return data ?? [];
  } catch {
    return [];
  }
}

function ScentNoteCard({ note }: { note: ScentNote }) {
  return (
    <div className="p-6 rounded-xl bg-white border border-rosewood-100 hover:border-rosewood-300 transition-colors text-center">
      <h4 className="font-serif text-lg font-semibold text-bark mb-2">{note.name}</h4>
      <p className="text-sm text-bark/60 capitalize">{note.note_type}</p>
    </div>
  );
}

export default async function HomePage() {
  const [featured, scentNotes] = await Promise.all([
    getFeaturedPerfumes(),
    getScentNotes(),
  ]);

  const testimonials = [
    {
      text: "The moment I opened the bottle, I knew I'd found my signature scent. Pure elegance.",
      author: "Sarah M.",
      role: "Verified Buyer",
    },
    {
      text: "Every fragrance tells a story. Rosewood's collection is a journey through the world's finest gardens.",
      author: "James L.",
      role: "Fragrance Enthusiast",
    },
    {
      text: "The attention to detail in every aspect — from the scent to the packaging — is unmatched.",
      author: "Emma T.",
      role: "Verified Buyer",
    },
  ];

  const notes = {
    top: scentNotes.filter((n) => n.note_type === "top"),
    heart: scentNotes.filter((n) => n.note_type === "middle"),
    base: scentNotes.filter((n) => n.note_type === "base"),
  };

  return (
    <>
      {/* Hero */}
      <section className="relative min-h-screen flex items-center overflow-hidden bg-white">
        <div className="max-w-7xl mx-auto px-4 py-16 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-center">
          {/* Left: Text Content */}
          <Reveal className="z-10">
            <div className="text-left">
              <p className="text-rosewood-600 text-sm font-semibold tracking-[0.3em] uppercase mb-6">
                Artisanal Fragrances
              </p>
              <h1 className="font-serif text-5xl sm:text-6xl lg:text-6xl font-bold leading-tight text-bark mb-6">
                Scent as an{" "}
                <span className="italic text-rosewood-600">Experience</span>
              </h1>
              <p className="text-bark/70 text-lg sm:text-xl max-w-xl mb-10 leading-relaxed">
                Discover a curated collection of artisanal fragrances, crafted with
                the finest ingredients from around the world. Join thousands of
                customers who have found their signature scent.
              </p>
              <div className="flex flex-col sm:flex-row items-start gap-4 mb-12">
                <Link
                  href="/shop"
                  className="bg-rosewood-600 hover:bg-rosewood-700 text-white px-10 py-4 rounded-full font-semibold text-sm tracking-wide transition-colors"
                >
                  Explore Collection
                </Link>
                <Link
                  href="#story"
                  className="border-2 border-rosewood-200 hover:border-rosewood-600 text-bark hover:bg-rosewood-50 px-10 py-4 rounded-full font-semibold text-sm tracking-wide transition-colors"
                >
                  Our Story
                </Link>
              </div>
              {/* Trust badges */}
              <div className="flex flex-col gap-3 text-sm text-bark/60">
                <div className="flex items-center gap-2">
                  <span className="text-rosewood-600 font-semibold">✓</span>
                  Premium natural ingredients
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-rosewood-600 font-semibold">✓</span>
                  Trusted by 5,000+ customers
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-rosewood-600 font-semibold">✓</span>
                  30-day satisfaction guarantee
                </div>
              </div>
            </div>
          </Reveal>

          {/* Right: Visual Hero Grid */}
          <Reveal delay={200} className="relative h-[500px] md:h-[600px]">
            <div className="relative w-full h-full">
              {/* Main Hero Image - Perfume Bottle */}
              <div className="absolute top-0 right-0 w-2/3 h-2/3 rounded-3xl overflow-hidden shadow-2xl">
                <Image
                  src="https://images.unsplash.com/photo-1595945333044-3f4c6f301d43?w=500&q=80"
                  alt="Premium Perfume Bottle"
                  fill
                  className="object-cover"
                  priority
                />
              </div>

              {/* Bottom Left - Customer Testimonial Card */}
              <div className="absolute bottom-0 left-0 w-3/5 bg-white rounded-2xl shadow-lg p-6 border border-rosewood-50">
                <div className="flex gap-3 mb-3">
                  {[...Array(5)].map((_, i) => (
                    <span key={i} className="text-rosewood-400 text-lg">
                      ★
                    </span>
                  ))}
                </div>
                <p className="text-sm text-bark/70 mb-4 font-medium">
                  "This fragrance has become my signature. The quality and longevity are unmatched."
                </p>
                <div className="flex items-center gap-3">
                  <div className="relative w-10 h-10 rounded-full overflow-hidden bg-rosewood-100">
                    <Image
                      src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&q=80"
                      alt="Customer"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="text-sm">
                    <p className="font-semibold text-bark">Emma</p>
                    <p className="text-bark/50 text-xs">Verified Buyer</p>
                  </div>
                </div>
              </div>

              {/* Top Right Corner - Small Product Image */}
              <div className="absolute -top-4 -right-4 w-32 h-40 bg-cream rounded-xl overflow-hidden shadow-md border-4 border-white">
                <Image
                  src="https://images.unsplash.com/photo-1559056199-641a0ac8b3f7?w=200&q=80"
                  alt="Perfume Luxury"
                  fill
                  className="object-cover"
                />
              </div>
            </div>
          </Reveal>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 animate-bounce">
          <svg
            className="w-6 h-6 text-rosewood-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 14l-7 7m0 0l-7-7m7 7V3"
            />
          </svg>
        </div>
      </section>

      {/* Featured */}
      <section className="py-24 px-4 max-w-7xl mx-auto">
        <Reveal>
          <div className="text-center mb-14">
            <p className="text-rosewood-600 text-xs font-semibold tracking-[0.3em] uppercase mb-3">
              Curated for You
            </p>
            <h2 className="font-serif text-4xl font-bold text-bark">Featured Fragrances</h2>
          </div>
        </Reveal>

        {featured.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featured.map((p, i) => (
                <Reveal key={p.id} delay={i * 100}>
                  <ProductCard perfume={p} />
                </Reveal>
              ))}
            </div>
            <Reveal delay={400}>
              <div className="text-center mt-12">
                <Link href="/shop" className="btn-primary">
                  View All Fragrances
                </Link>
              </div>
            </Reveal>
          </>
        ) : (
          <Reveal>
            <div className="text-center py-12">
              <p className="text-bark/60 mb-4">Discover our complete collection</p>
              <Link href="/shop" className="btn-primary">
                Browse Fragrances
              </Link>
            </div>
          </Reveal>
        )}
      </section>

      {/* Scent Notes Explorer */}
      {scentNotes.length > 0 && (
        <section className="py-24 px-4 max-w-7xl mx-auto bg-rosewood-50 -mx-4 px-4 rounded-2xl">
          <div className="max-w-7xl mx-auto">
            <Reveal>
              <div className="text-center mb-14">
                <p className="text-rosewood-600 text-xs font-semibold tracking-[0.3em] uppercase mb-3">
                  Fragrance Building Blocks
                </p>
                <h2 className="font-serif text-4xl font-bold text-bark">
                  Explore Our Scent Notes
                </h2>
                <p className="text-bark/60 mt-4 max-w-2xl mx-auto">
                  Each fragrance is composed of three layers: the top notes you experience
                  first, the heart notes that form the essence, and the base notes that linger.
                </p>
              </div>
            </Reveal>

            {/* Top Notes */}
            {notes.top.length > 0 && (
              <Reveal delay={100}>
                <div className="mb-12">
                  <h3 className="font-serif text-2xl font-semibold text-bark mb-6 text-center">
                    Top Notes
                  </h3>
                  <p className="text-bark/60 text-center text-sm mb-6">
                    Fresh and vibrant, the first impression
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {notes.top.map((note) => (
                      <ScentNoteCard key={note.id} note={note} />
                    ))}
                  </div>
                </div>
              </Reveal>
            )}

            {/* Heart Notes */}
            {notes.heart.length > 0 && (
              <Reveal delay={200}>
                <div className="mb-12">
                  <h3 className="font-serif text-2xl font-semibold text-bark mb-6 text-center">
                    Heart Notes
                  </h3>
                  <p className="text-bark/60 text-center text-sm mb-6">
                    The soul of the fragrance, warm and inviting
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {notes.heart.map((note) => (
                      <ScentNoteCard key={note.id} note={note} />
                    ))}
                  </div>
                </div>
              </Reveal>
            )}

            {/* Base Notes */}
            {notes.base.length > 0 && (
              <Reveal delay={300}>
                <div>
                  <h3 className="font-serif text-2xl font-semibold text-bark mb-6 text-center">
                    Base Notes
                  </h3>
                  <p className="text-bark/60 text-center text-sm mb-6">
                    Rich and lasting, the finishing touch
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {notes.base.map((note) => (
                      <ScentNoteCard key={note.id} note={note} />
                    ))}
                  </div>
                </div>
              </Reveal>
            )}
          </div>
        </section>
      )}

      {/* Story */}
      <section id="story" className="py-24 px-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
          <Reveal className="order-2 md:order-1">
            <div className="relative aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-rosewood-200 to-cream flex items-center justify-center">
              <Beaker className="w-24 h-24 text-rosewood-400/40" />
            </div>
          </Reveal>
          <Reveal delay={200} className="order-1 md:order-2">
            <div>
              <p className="text-rosewood-600 text-xs font-semibold tracking-[0.3em] uppercase mb-4">
                Our Philosophy
              </p>
              <h2 className="font-serif text-4xl font-bold text-bark mb-6">
                The Art of Fine Fragrance
              </h2>
              <p className="text-bark/70 leading-relaxed mb-4">
                At Rosewood Scents, we believe fragrance is more than a scent — it&apos;s a memory,
                an emotion, a statement of identity. Each bottle is a journey through the world&apos;s
                finest botanical gardens and spice routes.
              </p>
              <p className="text-bark/70 leading-relaxed mb-8">
                Our master perfumers craft each blend with patience and precision,
                balancing top, heart, and base notes to create something truly timeless.
              </p>
              <Link href="/shop" className="btn-secondary">
                Discover the Collection
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Craftsmanship */}
      <section className="py-24 px-4 max-w-7xl mx-auto">
        <Reveal>
          <div className="text-center mb-14">
            <p className="text-rosewood-600 text-xs font-semibold tracking-[0.3em] uppercase mb-3">
              Our Commitment
            </p>
            <h2 className="font-serif text-4xl font-bold text-bark">Why Rosewood</h2>
          </div>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              icon: Leaf,
              title: "Natural Ingredients",
              desc: "Sourced from sustainable farms and ethical suppliers worldwide.",
            },
            {
              icon: Beaker,
              title: "Master Crafted",
              desc: "Each fragrance is carefully blended by expert perfumers.",
            },
            {
              icon: Gift,
              title: "Luxe Packaging",
              desc: "Delivered in premium packaging worthy of gifting.",
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={i * 100}>
                <div className="p-8 rounded-2xl bg-rosewood-50 hover:bg-rosewood-100 transition-colors text-center">
                  <div className="flex justify-center mb-4">
                    <Icon className="w-10 h-10 text-rosewood-600" />
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-bark mb-2">
                    {item.title}
                  </h3>
                  <p className="text-bark/60 text-sm leading-relaxed">{item.desc}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 px-4 max-w-7xl mx-auto">
        <Reveal>
          <div className="text-center mb-14">
            <p className="text-rosewood-600 text-xs font-semibold tracking-[0.3em] uppercase mb-3">
              Customer Stories
            </p>
            <h2 className="font-serif text-4xl font-bold text-bark">What Our Customers Say</h2>
          </div>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((testimonial, i) => (
            <Reveal key={i} delay={i * 100}>
              <div className="p-8 rounded-2xl bg-white border border-rosewood-100">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, j) => (
                    <span key={j} className="text-rosewood-400">★</span>
                  ))}
                </div>
                <p className="text-bark/70 mb-6 italic leading-relaxed">"{testimonial.text}"</p>
                <div>
                  <p className="font-semibold text-bark">{testimonial.author}</p>
                  <p className="text-sm text-bark/60">{testimonial.role}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Newsletter */}
      <section className="py-24 px-4 max-w-4xl mx-auto">
        <NewsletterForm />
      </section>

      {/* Final CTA */}
      <section className="py-24 px-4 max-w-7xl mx-auto text-center">
        <Reveal>
          <h2 className="font-serif text-4xl font-bold text-bark mb-6">
            Ready to find your signature scent?
          </h2>
          <p className="text-bark/70 text-lg mb-10 max-w-2xl mx-auto">
            Explore our complete collection and discover the fragrance that speaks to you.
          </p>
          <Link
            href="/shop"
            className="inline-block bg-rosewood-600 hover:bg-rosewood-700 text-white px-12 py-4 rounded-full font-semibold transition-colors"
          >
            Shop Now
          </Link>
        </Reveal>
      </section>
    </>
  );
}
