import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";

interface ProductPayload {
  name?: string;
  slug?: string;
  description?: string;
  price?: number;
  image_url?: string;
  image_urls?: string[];
  stock_quantity?: number;
  is_featured?: boolean;
}

function validateProductPayload(payload: unknown): ProductPayload | null {
  if (!payload || typeof payload !== "object") return null;

  const p = payload as Record<string, unknown>;
  const result: ProductPayload = {};

  if (typeof p.name === "string" && p.name.trim()) result.name = p.name.trim();
  if (typeof p.slug === "string" && p.slug.trim()) result.slug = p.slug.trim();
  if (typeof p.description === "string") result.description = p.description;
  if (typeof p.price === "number" && p.price >= 0) result.price = p.price;
  if (typeof p.image_url === "string") result.image_url = p.image_url;
  if (Array.isArray(p.image_urls) && p.image_urls.every((x) => typeof x === "string")) {
    result.image_urls = p.image_urls;
  }
  if (typeof p.stock_quantity === "number" && Number.isInteger(p.stock_quantity) && p.stock_quantity >= 0) {
    result.stock_quantity = p.stock_quantity;
  }
  if (typeof p.is_featured === "boolean") result.is_featured = p.is_featured;

  return Object.keys(result).length > 0 ? result : null;
}

export async function POST(request: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createServiceClient();
  try {
    const body = await request.json();
    const payload = validateProductPayload(body?.payload ?? body);

    if (!payload) {
      return NextResponse.json({ error: "Invalid product data" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("perfumes")
      .insert(payload)
      .select()
      .single();

    if (error) {
      const msg = error.code ?? "unknown error";
      // Check for missing column using the PostgREST error code 42703
      if (msg === "42703" && error.message?.includes("image_urls")) {
        const legacy = { ...payload };
        delete (legacy as unknown as Record<string, unknown>).image_urls;
        const { data: d2, error: e2 } = await supabase
          .from("perfumes")
          .insert(legacy)
          .select()
          .single();
        if (e2) {
          console.error("Product insert error:", e2);
          return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
        }
        revalidatePath("/");
        revalidatePath("/shop");
        return NextResponse.json({ data: d2 });
      }
      console.error("Product insert error:", error);
      return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
    }
    revalidatePath("/");
    revalidatePath("/shop");
    return NextResponse.json({ data });
  } catch (err) {
    console.error("Product POST error:", err);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

export async function GET() {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createServiceClient();
  try {
    const selectCols = "id,name,slug,description,price,image_urls,image_url,stock_quantity,is_featured,created_at";
    const { data, error } = await supabase
      .from("perfumes")
      .select(selectCols)
      .order("name");

    if (error) {
      const msg = error.code ?? "unknown";
      if (msg === "42703" && error.message?.includes("image_urls")) {
        const fallback = "id,name,slug,description,price,image_url,stock_quantity,is_featured,created_at";
        const { data: d2, error: e2 } = await supabase
          .from("perfumes")
          .select(fallback)
          .order("name");
        if (e2) {
          console.error("Product fetch error:", e2);
          return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
        }
        const normalized = (d2 ?? []).map((p: any) => ({
          ...p,
          image_urls: p.image_url ? [p.image_url] : [],
        }));
        return NextResponse.json({ data: normalized });
      }
      console.error("Product fetch error:", error);
      return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
    }
    return NextResponse.json({ data });
  } catch (err) {
    console.error("Product GET error:", err);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createServiceClient();
  try {
    const body = await request.json();
    const id = body?.id ?? body?.payload?.id;
    const rawPayload = body?.payload ?? body;

    if (!id || typeof id !== "number") {
      return NextResponse.json({ error: "Invalid product id" }, { status: 400 });
    }

    // Remove id from payload before validating
    if (typeof rawPayload === "object" && rawPayload !== null) {
      delete (rawPayload as Record<string, unknown>).id;
    }

    const payload = validateProductPayload(rawPayload);
    if (!payload) {
      return NextResponse.json({ error: "Invalid product data" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("perfumes")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      const msg = error.code ?? "unknown";
      if (msg === "42703" && error.message?.includes("image_urls")) {
        const legacy = { ...payload };
        delete (legacy as unknown as Record<string, unknown>).image_urls;
        const { data: d2, error: e2 } = await supabase
          .from("perfumes")
          .update(legacy)
          .eq("id", id)
          .select()
          .single();
        if (e2) {
          console.error("Product update error:", e2);
          return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
        }
        revalidatePath("/");
        revalidatePath("/shop");
        return NextResponse.json({ data: d2 });
      }
      console.error("Product update error:", error);
      return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
    }
    revalidatePath("/");
    revalidatePath("/shop");
    return NextResponse.json({ data });
  } catch (err) {
    console.error("Product PUT error:", err);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createServiceClient();
  try {
    const body = await request.json();
    const id = body?.id;

    if (!id || typeof id !== "number") {
      return NextResponse.json({ error: "Invalid product id" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("perfumes")
      .delete()
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Product delete error:", error);
      return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
    }
    revalidatePath("/");
    revalidatePath("/shop");
    return NextResponse.json({ data });
  } catch (err) {
    console.error("Product DELETE error:", err);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
