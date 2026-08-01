"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, ShoppingBag, Minus, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useCart } from "@/components/cart-context";
import type { PerfumeWithDetails } from "@/lib/types";

interface ProductPageContentProps {
  perfume: PerfumeWithDetails;
  topNotes: typeof perfume.scent_notes;
  midNotes: typeof perfume.scent_notes;
  baseNotes: typeof perfume.scent_notes;
  primaryImage: string | undefined;
}

export function ProductPageContent({
  perfume,
  topNotes,
  midNotes,
  baseNotes,
  primaryImage,
}: ProductPageContentProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const supabase = createClient();

  const [quantity, setQuantity] = useState(1);
  const [isFav, setIsFav] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    async function checkAuth() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data: fav } = await supabase
          .from("user_favorites")
          .select("perfume_id")
          .eq("user_id", user.id)
          .eq("perfume_id", perfume.id)
          .single();
        setIsFav(!!fav);
      }
    }
    checkAuth();
  }, [perfume.id, supabase]);

  const toggleFav = async () => {
    if (!userId) {
      router.push("/login");
      return;
    }
    if (isFav) {
      await supabase.from("user_favorites").delete().eq("user_id", userId).eq("perfume_id", perfume.id);
    } else {
      await supabase.from("user_favorites").insert({ user_id: userId, perfume_id: perfume.id });
    }
    setIsFav(!isFav);
  };

  const handleAddToCart = () => {
    if (perfume.stock_quantity <= 0) return;
    if (quantity > perfume.stock_quantity) {
      setQuantity(perfume.stock_quantity);
      return;
    }
    addItem(perfume, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
      {/* Image */}
      <div className="space-y-4">
        <div className="relative aspect-square rounded-2xl overflow-hidden bg-rosewood-50">
          {primaryImage ? (
            <img src={primaryImage} alt={perfume.name} className="w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-8xl">🌹</div>
          )}
        </div>
        {perfume.image_urls && perfume.image_urls.length > 1 && (
          <div className="grid grid-cols-3 gap-3">
            {perfume.image_urls.slice(1).map((url, index) => (
              <div key={url} className="relative aspect-square overflow-hidden rounded-xl bg-rosewood-50">
                <img src={url} alt={`${perfume.name} image ${index + 2}`} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex flex-col">
        <div className="flex flex-wrap gap-2 mb-4">
          {perfume.categories.map((c) => (
            <span key={c.id} className="text-xs bg-rosewood-100 text-rosewood-700 px-3 py-1 rounded-full font-medium">
              {c.name}
            </span>
          ))}
        </div>

        <h1 className="font-serif text-4xl font-bold text-bark mb-2">{perfume.name}</h1>
        <p className="text-3xl font-bold text-rosewood-700 mb-6">
          ${(perfume.price / 100).toFixed(2)}
        </p>

        {perfume.description && (
          <p className="text-bark/70 leading-relaxed mb-8">{perfume.description}</p>
        )}

        {/* Scent Notes */}
        {(topNotes.length > 0 || midNotes.length > 0 || baseNotes.length > 0) && (
          <div className="bg-rosewood-50 rounded-xl p-5 mb-8">
            <h3 className="font-serif font-semibold text-bark mb-4">Scent Notes</h3>
            <div className="grid grid-cols-3 gap-4 text-sm">
              {[["Top", topNotes], ["Heart", midNotes], ["Base", baseNotes]].map(([label, notes]) => (
                <div key={label as string}>
                  <p className="text-xs text-bark/40 uppercase tracking-wider font-semibold mb-2">{label}</p>
                  {(notes as typeof topNotes).map((n) => (
                    <p key={n.id} className="text-bark/80">{n.name}</p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quantity + Add */}
        <div className="flex items-center gap-4 mb-4">
          <div className="flex items-center border border-bark/20 rounded-full">
            <button
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              className="p-2.5 text-bark/60 hover:text-bark"
              aria-label="Decrease quantity"
              disabled={perfume.stock_quantity <= 0}
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="px-4 text-sm font-semibold">{quantity}</span>
            <button
              onClick={() => setQuantity(Math.min(perfume.stock_quantity, quantity + 1))}
              className="p-2.5 text-bark/60 hover:text-bark disabled:opacity-50"
              aria-label="Increase quantity"
              disabled={quantity >= perfume.stock_quantity || perfume.stock_quantity <= 0}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={handleAddToCart}
            className="btn-primary flex-1 flex items-center justify-center gap-2"
            disabled={perfume.stock_quantity <= 0}
          >
            <ShoppingBag className="w-4 h-4" />
            {added ? "Added to Cart!" : "Add to Cart"}
          </button>
          <button
            onClick={toggleFav}
            className="p-3 border border-bark/20 rounded-full hover:bg-rosewood-50 transition-colors"
            aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
          >
            <Heart className={`w-5 h-5 ${isFav ? "fill-rosewood-600 text-rosewood-600" : "text-bark/50"}`} />
          </button>
        </div>

        <p className="text-xs text-bark/40">
          {perfume.stock_quantity > 0
            ? `${perfume.stock_quantity} in stock`
            : "Out of stock"}
        </p>
      </div>
    </div>
  );
}
