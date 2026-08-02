import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/require-admin";

const BUCKET_NAME = process.env.SUPABASE_IMAGE_BUCKET ?? "perfume-images";
const ALLOWED_MIMES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES = 10;

export async function POST(request: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = await createServiceClient();
  const formData = await request.formData();
  const files = formData.getAll("images").filter((item): item is File => item instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "No images provided." }, { status: 400 });
  }

  if (files.length > MAX_FILES) {
    return NextResponse.json({ error: `Maximum ${MAX_FILES} files allowed per upload.` }, { status: 400 });
  }

  // Validate each file
  for (const file of files) {
    if (!ALLOWED_MIMES.includes(file.type)) {
      return NextResponse.json(
        { error: `Invalid file type: ${file.type}. Only JPEG, PNG, WebP, and AVIF allowed.` },
        { status: 400 }
      );
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large: ${file.name}. Maximum ${MAX_FILE_SIZE / 1024 / 1024}MB per file.` },
        { status: 400 }
      );
    }
  }

  try {
    const bucketList = await supabase.storage.listBuckets();
    if (bucketList.error) {
      console.error("Bucket list error:", bucketList.error);
      return NextResponse.json({ error: "Failed to access storage" }, { status: 500 });
    }

    const bucketExists = bucketList.data?.some((bucket) => bucket.name === BUCKET_NAME);
    if (!bucketExists) {
      const { error: createError } = await supabase.storage.createBucket(BUCKET_NAME, {
        public: true,
        allowedMimeTypes: ALLOWED_MIMES,
        fileSizeLimit: MAX_FILE_SIZE,
      });
      if (createError) {
        console.error("Bucket create error:", createError);
        return NextResponse.json({ error: "Failed to create storage bucket" }, { status: 500 });
      }
    }

    const urls: string[] = [];
    const uploadErrors: string[] = [];

    await Promise.all(
      files.map(async (file) => {
        try {
          const ext = file.name.split(".").pop() || "jpg";
          const fileName = `${crypto.randomUUID()}.${ext}`;

          const { error: uploadError } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(fileName, file, { cacheControl: "3600", upsert: false });

          if (uploadError) {
            uploadErrors.push(uploadError.message);
            return;
          }

          const { data: urlData } = await supabase.storage.from(BUCKET_NAME).getPublicUrl(fileName);
          if (urlData?.publicUrl) {
            urls.push(urlData.publicUrl);
          }
        } catch (err) {
          uploadErrors.push(String(err));
        }
      })
    );

    if (uploadErrors.length > 0 && urls.length === 0) {
      console.error("Upload errors:", uploadErrors);
      return NextResponse.json({ error: "Failed to upload images" }, { status: 500 });
    }

    return NextResponse.json({ urls });
  } catch (err) {
    console.error("Upload POST error:", err);
    return NextResponse.json({ error: "Failed to upload images" }, { status: 500 });
  }
}
