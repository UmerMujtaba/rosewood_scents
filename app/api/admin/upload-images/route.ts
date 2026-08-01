import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { randomUUID } from "crypto";

const BUCKET_NAME = process.env.SUPABASE_IMAGE_BUCKET ?? "perfume-images";
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES_PER_REQUEST = 10;
const ALLOWED_MIMES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

function getExtension(mimeType: string): string {
  const ext: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
  };
  return ext[mimeType] || "";
}

export async function POST(request: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createServiceClient();
  const formData = await request.formData();
  const files = formData
    .getAll("images")
    .filter((item): item is File => item instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "No images provided" }, { status: 400 });
  }

  if (files.length > MAX_FILES_PER_REQUEST) {
    return NextResponse.json(
      { error: `Maximum ${MAX_FILES_PER_REQUEST} files per request` },
      { status: 400 }
    );
  }

  // Validate files before processing
  for (const file of files) {
    if (!ALLOWED_MIMES.includes(file.type)) {
      return NextResponse.json(
        { error: `File type not allowed: ${file.type}` },
        { status: 400 }
      );
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large: ${file.name} (max ${MAX_FILE_SIZE / 1024 / 1024}MB)` },
        { status: 400 }
      );
    }
  }

  // Ensure bucket exists with proper config
  const bucketList = await supabase.storage.listBuckets();
  if (bucketList.error) {
    console.error("Bucket list error:", bucketList.error);
    return NextResponse.json({ error: "Storage error" }, { status: 500 });
  }

  const bucketExists = bucketList.data?.some((bucket) => bucket.name === BUCKET_NAME);
  if (!bucketExists) {
    const createBucketRes = await supabase.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: MAX_FILE_SIZE,
      allowedMimeTypes: ALLOWED_MIMES,
    });

    if (createBucketRes.error) {
      console.error("Create bucket error:", createBucketRes.error);
      return NextResponse.json({ error: "Storage error" }, { status: 500 });
    }
  }

  const urls: string[] = [];

  try {
    // Upload all files in parallel
    const uploadPromises = files.map(async (file) => {
      const ext = getExtension(file.type);
      const fileName = `${randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(fileName, file, { cacheControl: "3600", upsert: false });

      if (uploadError) {
        throw new Error(`Upload failed for ${file.name}: ${uploadError.message}`);
      }

      const { data: urlData } = await supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(fileName);

      if (!urlData?.publicUrl) {
        throw new Error(`Failed to get public URL for ${file.name}`);
      }

      return urlData.publicUrl;
    });

    const uploadedUrls = await Promise.all(uploadPromises);
    urls.push(...uploadedUrls);

    return NextResponse.json({ urls });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
