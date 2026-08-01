"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logger } from "@/lib/logger";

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
  if (
    Array.isArray(p.image_urls) &&
    p.image_urls.every((x) => typeof x === "string")
  ) {
    result.image_urls = p.image_urls;
  }
  if (
    typeof p.stock_quantity === "number" &&
    Number.isInteger(p.stock_quantity) &&
    p.stock_quantity >= 0
  ) {
    result.stock_quantity = p.stock_quantity;
  }
  if (typeof p.is_featured === "boolean") result.is_featured = p.is_featured;

  return Object.keys(result).length > 0 ? result : null;
}

export async function createProductAction(payload: unknown) {
  const started = Date.now();
  const user = await requireAdmin();

  if (!user) {
    logger.error("admin.products.create.unauthorized", {
      route: "products/actions",
      userId: null,
    });
    throw new Error("Unauthorized");
  }

  const supabase = await createServiceClient();

  try {
    logger.info("admin.products.create.request", {
      route: "products/actions",
      userId: user.id,
    });

    const validatedPayload = validateProductPayload(payload);
    if (!validatedPayload) {
      logger.error("admin.products.create.invalid_payload", {
        route: "products/actions",
        userId: user.id,
      });
      throw new Error("Invalid product data");
    }

    const { data, error } = await supabase
      .from("perfumes")
      .insert(validatedPayload)
      .select()
      .single();

    if (error) {
      const msg = error.code ?? "unknown";
      if (msg === "42703" && error.message?.includes("image_urls")) {
        const legacy = { ...validatedPayload };
        delete (legacy as unknown as Record<string, unknown>).image_urls;
        const { data: d2, error: e2 } = await supabase
          .from("perfumes")
          .insert(legacy)
          .select()
          .single();
        if (e2) {
          logger.error("admin.products.create.fallback_failed", {
            route: "products/actions",
            userId: user.id,
            errorCode: e2.code,
            errorMessage: e2.message,
          });
          throw new Error("Failed to create product");
        }
        logger.info("admin.products.create.success_legacy", {
          route: "products/actions",
          userId: user.id,
          productId: d2.id,
          durationMs: Date.now() - started,
        });
        revalidatePath("/");
        revalidatePath("/shop");
        return d2;
      }
      logger.error("admin.products.create.db_error", {
        route: "products/actions",
        userId: user.id,
        errorCode: error.code,
        errorMessage: error.message,
      });
      throw new Error("Failed to create product");
    }

    logger.info("admin.products.create.success", {
      route: "products/actions",
      userId: user.id,
      productId: data.id,
      durationMs: Date.now() - started,
    });
    revalidatePath("/");
    revalidatePath("/shop");
    return data;
  } catch (err) {
    logger.error("admin.products.create.error", {
      route: "products/actions",
      userId: user.id,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - started,
    });
    throw err;
  }
}

export async function updateProductAction(
  id: number,
  payload: unknown
) {
  const started = Date.now();
  const user = await requireAdmin();

  if (!user) {
    logger.error("admin.products.update.unauthorized", {
      route: "products/actions",
      userId: null,
      productId: id,
    });
    throw new Error("Unauthorized");
  }

  if (!id || typeof id !== "number") {
    logger.error("admin.products.update.invalid_id", {
      route: "products/actions",
      userId: user.id,
      productId: id,
    });
    throw new Error("Invalid product id");
  }

  const supabase = await createServiceClient();

  try {
    logger.info("admin.products.update.request", {
      route: "products/actions",
      userId: user.id,
      productId: id,
    });

    const rawPayload = payload as Record<string, unknown>;
    if (rawPayload) delete rawPayload.id;

    const validatedPayload = validateProductPayload(rawPayload);
    if (!validatedPayload) {
      logger.error("admin.products.update.invalid_payload", {
        route: "products/actions",
        userId: user.id,
        productId: id,
      });
      throw new Error("Invalid product data");
    }

    const { data, error } = await supabase
      .from("perfumes")
      .update(validatedPayload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      const msg = error.code ?? "unknown";
      if (msg === "42703" && error.message?.includes("image_urls")) {
        const legacy = { ...validatedPayload };
        delete (legacy as unknown as Record<string, unknown>).image_urls;
        const { data: d2, error: e2 } = await supabase
          .from("perfumes")
          .update(legacy)
          .eq("id", id)
          .select()
          .single();
        if (e2) {
          logger.error("admin.products.update.fallback_failed", {
            route: "products/actions",
            userId: user.id,
            productId: id,
            errorCode: e2.code,
            errorMessage: e2.message,
          });
          throw new Error("Failed to update product");
        }
        logger.info("admin.products.update.success_legacy", {
          route: "products/actions",
          userId: user.id,
          productId: id,
          durationMs: Date.now() - started,
        });
        revalidatePath("/");
        revalidatePath("/shop");
        return d2;
      }
      logger.error("admin.products.update.db_error", {
        route: "products/actions",
        userId: user.id,
        productId: id,
        errorCode: error.code,
        errorMessage: error.message,
      });
      throw new Error("Failed to update product");
    }

    logger.info("admin.products.update.success", {
      route: "products/actions",
      userId: user.id,
      productId: id,
      durationMs: Date.now() - started,
    });
    revalidatePath("/");
    revalidatePath("/shop");
    return data;
  } catch (err) {
    logger.error("admin.products.update.error", {
      route: "products/actions",
      userId: user.id,
      productId: id,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - started,
    });
    throw err;
  }
}

export async function deleteProductAction(id: number) {
  const started = Date.now();
  const user = await requireAdmin();

  if (!user) {
    logger.error("admin.products.delete.unauthorized", {
      route: "products/actions",
      userId: null,
      productId: id,
    });
    throw new Error("Unauthorized");
  }

  if (!id || typeof id !== "number") {
    logger.error("admin.products.delete.invalid_id", {
      route: "products/actions",
      userId: user.id,
      productId: id,
    });
    throw new Error("Invalid product id");
  }

  const supabase = await createServiceClient();

  try {
    logger.info("admin.products.delete.request", {
      route: "products/actions",
      userId: user.id,
      productId: id,
    });

    const { data, error } = await supabase
      .from("perfumes")
      .delete()
      .eq("id", id)
      .select()
      .single();

    if (error) {
      logger.error("admin.products.delete.db_error", {
        route: "products/actions",
        userId: user.id,
        productId: id,
        errorCode: error.code,
        errorMessage: error.message,
      });
      throw new Error("Failed to delete product");
    }

    logger.info("admin.products.delete.success", {
      route: "products/actions",
      userId: user.id,
      productId: id,
      durationMs: Date.now() - started,
    });
    revalidatePath("/");
    revalidatePath("/shop");
    return data;
  } catch (err) {
    logger.error("admin.products.delete.error", {
      route: "products/actions",
      userId: user.id,
      productId: id,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - started,
    });
    throw err;
  }
}

export async function getProductsAction() {
  const started = Date.now();
  const user = await requireAdmin();

  if (!user) {
    logger.error("admin.products.get.unauthorized", {
      route: "products/actions",
      userId: null,
    });
    throw new Error("Unauthorized");
  }

  const supabase = await createServiceClient();

  try {
    logger.info("admin.products.get.request", {
      route: "products/actions",
      userId: user.id,
    });

    const selectCols =
      "id,name,slug,description,price,image_urls,image_url,stock_quantity,is_featured,created_at";
    const { data, error } = await supabase
      .from("perfumes")
      .select(selectCols)
      .order("name");

    if (error) {
      const msg = error.code ?? "unknown";
      if (msg === "42703" && error.message?.includes("image_urls")) {
        const fallback =
          "id,name,slug,description,price,image_url,stock_quantity,is_featured,created_at";
        const { data: d2, error: e2 } = await supabase
          .from("perfumes")
          .select(fallback)
          .order("name");
        if (e2) {
          logger.error("admin.products.get.fallback_failed", {
            route: "products/actions",
            userId: user.id,
            errorCode: e2.code,
            errorMessage: e2.message,
          });
          throw new Error("Failed to fetch products");
        }
        const normalized = (d2 ?? []).map((p: any) => ({
          ...p,
          image_urls: p.image_url ? [p.image_url] : [],
        }));
        logger.info("admin.products.get.success_legacy", {
          route: "products/actions",
          userId: user.id,
          count: normalized.length,
          durationMs: Date.now() - started,
        });
        return normalized;
      }
      logger.error("admin.products.get.db_error", {
        route: "products/actions",
        userId: user.id,
        errorCode: error.code,
        errorMessage: error.message,
      });
      throw new Error("Failed to fetch products");
    }

    logger.info("admin.products.get.success", {
      route: "products/actions",
      userId: user.id,
      count: (data ?? []).length,
      durationMs: Date.now() - started,
    });
    return data ?? [];
  } catch (err) {
    logger.error("admin.products.get.error", {
      route: "products/actions",
      userId: user.id,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - started,
    });
    throw err;
  }
}
