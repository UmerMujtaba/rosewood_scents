"use client";
import { useState, useMemo, useCallback, useEffect } from "react";
import Image from "next/image";
import { formatPrice } from "@/lib/utils";
import type { Perfume } from "@/lib/types";
import { createProductAction, updateProductAction, deleteProductAction, getProductsAction } from "./actions";
import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

interface ProductFormState {
  name: string;
  slug: string;
  description: string;
  price: number;
  image_url: string;
  imageUrls: string[];
  stock_quantity: number;
  is_featured: boolean;
}

export default function ProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Perfume[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Perfume | null>(null);
  const [productForm, setProductForm] = useState<ProductFormState>({
    name: "",
    slug: "",
    description: "",
    price: 0,
    image_url: "",
    imageUrls: [],
    stock_quantity: 0,
    is_featured: false,
  });
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [productMessage, setProductMessage] = useState<string | null>(null);
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getProductsAction();
      setProducts(data);
    } catch (err: any) {
      setError(err?.message ?? String(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const resetProductForm = () => {
    setEditingProduct(null);
    setProductForm({
      name: "",
      slug: "",
      description: "",
      price: 0,
      image_url: "",
      imageUrls: [],
      stock_quantity: 0,
      is_featured: false,
    });
    setProductMessage(null);
    setIsProductFormOpen(false);
  };

  const openNewProduct = () => {
    resetProductForm();
    setIsProductFormOpen(true);
  };

  const editProduct = (product: Perfume) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      slug: product.slug,
      description: product.description ?? "",
      price: product.price,
      image_url: product.image_url ?? "",
      imageUrls:
        product.image_urls && product.image_urls.length > 0
          ? product.image_urls
          : product.image_url
            ? [product.image_url]
            : [],
      stock_quantity: product.stock_quantity,
      is_featured: product.is_featured,
    });
    setProductMessage(null);
    setIsProductFormOpen(true);
  };

  const removeProductImage = (index: number) => {
    setProductForm(prev => ({
      ...prev,
      imageUrls: prev.imageUrls.filter((_, i) => i !== index),
    }));
  };

  const uploadProductImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingImages(true);
    setProductMessage(null);

    const formData = new FormData();
    Array.from(files).forEach(file => {
      formData.append("images", file, file.name);
    });

    try {
      const response = await fetch("/api/admin/upload-images", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const responseText = await response.text();
        setProductMessage(responseText || "Image upload failed.");
        return;
      }

      const result = await response.json();
      if (result.error) {
        setProductMessage(result.error);
        return;
      }

      const newUrls = result.urls as string[];
      setProductForm(prev => ({
        ...prev,
        imageUrls: [...prev.imageUrls, ...newUrls],
        image_url: prev.image_url || newUrls[0] || "",
      }));
    } catch (err: any) {
      setProductMessage(err?.message || "Upload failed");
    } finally {
      setUploadingImages(false);
    }
  };

  const saveProduct = async () => {
    if (!productForm.name || productForm.price === undefined) {
      setProductMessage("Name and price are required.");
      return;
    }

    setSavingProduct(true);
    const imageUrls =
      productForm.imageUrls.length > 0
        ? productForm.imageUrls
        : (editingProduct as any)?.image_urls ?? (productForm.image_url ? [productForm.image_url] : []);

    const payload = {
      name: productForm.name,
      slug: productForm.slug,
      description: productForm.description ?? null,
      price: Number(productForm.price),
      image_url: imageUrls.length > 0 ? imageUrls[0] : null,
      image_urls: imageUrls,
      stock_quantity: Number(productForm.stock_quantity ?? 0),
      is_featured: Boolean(productForm.is_featured),
    };

    try {
      if (editingProduct) {
        await updateProductAction(editingProduct.id, payload);
        setProductMessage("Product updated successfully.");
      } else {
        await createProductAction(payload);
        setProductMessage("Product created successfully.");
        setProductForm({
          name: "",
          slug: "",
          description: "",
          price: 0,
          image_url: "",
          imageUrls: [],
          stock_quantity: 0,
          is_featured: false,
        });
      }
      setEditingProduct(null);
      setIsProductFormOpen(false);
      await loadProducts();
    } catch (err: any) {
      setProductMessage(err?.message ?? String(err));
    }

    setSavingProduct(false);
  };

  const deleteProduct = async (id: number) => {
    if (!confirm("Delete this product? This action cannot be undone.")) return;
    setProductMessage(null);
    try {
      await deleteProductAction(id);
      setProductMessage("Product deleted.");
      await loadProducts();
    } catch (err: any) {
      setProductMessage(err?.message ?? String(err));
    }
  };

  const messageColor = useMemo(() => {
    if (!productMessage) return "";
    return productMessage.includes("successfully") || productMessage.includes("deleted")
      ? "text-green-600"
      : "text-red-600";
  }, [productMessage]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-white">Inventory</h2>
          <p className="text-sm text-gray-300">Manage catalog items, stock levels, and pricing.</p>
        </div>
        <button
          onClick={openNewProduct}
          className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors inline-flex items-center justify-center"
        >
          Add Product
        </button>
      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-700 rounded-lg p-4 text-red-400">
          <p className="text-sm">Error loading products: {error}</p>
        </div>
      )}

      {isProductFormOpen && (
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h3 className="font-serif text-xl font-semibold text-white">
                {editingProduct ? "Edit Product" : "Create Product"}
              </h3>
              <p className="text-sm text-gray-400">Changes save directly to Supabase.</p>
            </div>
            <button
              onClick={resetProductForm}
              className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm font-semibold text-gray-200">Name</span>
              <input
                value={productForm.name ?? ""}
                onChange={e => setProductForm(prev => ({ ...prev, name: e.target.value }))}
                className="mt-2 w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-200">Slug</span>
              <input
                value={productForm.slug ?? ""}
                onChange={e => setProductForm(prev => ({ ...prev, slug: e.target.value }))}
                className="mt-2 w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </label>

            <label className="block lg:col-span-2">
              <span className="text-sm font-semibold text-gray-200">Description</span>
              <textarea
                value={productForm.description ?? ""}
                onChange={e => setProductForm(prev => ({ ...prev, description: e.target.value }))}
                className="mt-2 w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[120px] resize-none"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-200">Price (PKR)</span>
              <input
                type="number"
                step="0.01"
                value={productForm.price ?? 0}
                onChange={e => setProductForm(prev => ({ ...prev, price: Number(e.target.value) }))}
                className="mt-2 w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-gray-200">Stock Quantity</span>
              <input
                type="number"
                value={productForm.stock_quantity ?? 0}
                onChange={e => setProductForm(prev => ({ ...prev, stock_quantity: Number(e.target.value) }))}
                className="mt-2 w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </label>

            <label className="block lg:col-span-2">
              <span className="text-sm font-semibold text-gray-200">Product Images</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={e => uploadProductImages(e.target.files)}
                disabled={uploadingImages}
                className="mt-2 w-full text-sm text-gray-300 disabled:opacity-50"
              />
              <p className="text-xs text-gray-400 mt-2">Upload JPG, PNG, or WebP. Max 5 MB per file.</p>
            </label>

            {productForm.imageUrls.length > 0 && (
              <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
                {productForm.imageUrls.map((url, index) => (
                  <div
                    key={`${url}-${index}`}
                    className="relative rounded-xl overflow-hidden bg-gray-700 border border-gray-600"
                  >
                    <Image
                      src={url}
                      alt={`Image ${index + 1}`}
                      width={400}
                      height={400}
                      className="object-cover h-32 w-full"
                    />
                    <button
                      onClick={() => removeProductImage(index)}
                      type="button"
                      aria-label={`Remove image ${index + 1}`}
                      className="absolute top-2 right-2 h-7 w-7 rounded-full bg-white/90 text-red-600 flex items-center justify-center text-sm hover:bg-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className="flex items-center gap-3 mt-4 lg:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(productForm.is_featured)}
                onChange={e => setProductForm(prev => ({ ...prev, is_featured: e.target.checked }))}
                className="h-4 w-4 rounded border-gray-600 bg-gray-700 text-cyan-600 focus:ring-cyan-500"
              />
              <span className="text-sm text-gray-200">Feature on homepage</span>
            </label>
          </div>

          {productMessage && (
            <p
              className={`mt-4 text-sm ${
                messageColor.includes("red") ? "text-red-400" : "text-green-400"
              }`}
            >
              {productMessage}
            </p>
          )}

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              onClick={saveProduct}
              disabled={savingProduct || uploadingImages}
              className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold py-2 px-5 rounded-lg transition-colors inline-flex items-center justify-center disabled:opacity-50"
            >
              {savingProduct ? "Saving..." : editingProduct ? "Update Product" : "Create Product"}
            </button>
            <button
              onClick={resetProductForm}
              type="button"
              className="border border-gray-600 rounded-lg px-5 py-2 text-sm text-gray-300 hover:bg-gray-700 transition-colors"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      <div className="bg-gray-800 rounded-lg overflow-hidden border border-gray-700">
        <table className="w-full text-sm">
          <thead className="bg-gray-800 text-gray-300 text-xs uppercase tracking-wider border-b border-gray-700">
            <tr>
              {["Product", "Price", "Stock", "Featured", "Action"].map(h => (
                <th key={h} className="px-4 py-3 text-left">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  <div className="flex items-center justify-center">
                    <div className="w-6 h-6 border-2 border-gray-600 border-t-cyan-500 rounded-full animate-spin" />
                  </div>
                </td>
              </tr>
            )}
            {products.length === 0 && !isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  No products yet. Create your first one above.
                </td>
              </tr>
            )}
            {products.map(p => (
              <tr key={p.id} className="hover:bg-gray-700/50 transition-colors">
                <td className="px-4 py-3 font-semibold text-white">{p.name}</td>
                <td className="px-4 py-3 text-gray-300">{formatPrice(p.price)}</td>
                <td className="px-4 py-3">
                  <span className={p.stock_quantity < 5 ? "text-red-400 font-semibold" : "text-gray-300"}>
                    {p.stock_quantity}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {p.is_featured ? (
                    <span className="text-xs bg-cyan-900/40 text-cyan-400 px-2 py-0.5 rounded-full">
                      Featured
                    </span>
                  ) : (
                    <span className="text-gray-500">—</span>
                  )}
                </td>
                <td className="px-4 py-3 flex items-center gap-3">
                  <button
                    onClick={() => editProduct(p)}
                    className="text-cyan-400 hover:text-cyan-300 transition-colors"
                    aria-label={`Edit ${p.name}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteProduct(p.id)}
                    className="text-red-400 hover:text-red-300 transition-colors"
                    aria-label={`Delete ${p.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
