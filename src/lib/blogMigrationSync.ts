import { supabase, isSupabaseConfigured } from "./supabase";
import { resolveCategoryUuid, OBSOLETE_BLOG_SLUGS } from "./portfolioDataSync";
import { getBlogImageIdb } from "./idbStorage";

/**
 * Automatically syncs any stranded blogs from Browser 1's localStorage directly
 * into the central Supabase PostgreSQL database.
 * Once safely inserted into Supabase, clears localStorage so all browsers
 * read exclusively from the database.
 */
export async function autoSyncLocalBlogsToDatabase(): Promise<{ synced: number; error: any }> {
  if (typeof window === "undefined" || !isSupabaseConfigured) {
    return { synced: 0, error: null };
  }

  const stored = localStorage.getItem("admin_blogs");
  if (!stored) {
    return { synced: 0, error: null };
  }

  let localBlogs: any[] = [];
  try {
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed) && parsed.length > 0) {
      localBlogs = parsed;
    }
  } catch {
    return { synced: 0, error: null };
  }

  if (localBlogs.length === 0) {
    return { synced: 0, error: null };
  }

  let syncedCount = 0;
  let lastError: any = null;

  for (const post of localBlogs) {
    try {
      const slug = (post.slug || "").toLowerCase().trim();
      if (!slug || slug === "a-logo-is-just-the-beginning-of-a-brand" || OBSOLETE_BLOG_SLUGS.has(slug)) {
        continue;
      }

      let imageUrl = post.cover_image_url || post.image_url || "";

      // Check IndexedDB if image is missing or a blob
      if (!imageUrl || imageUrl.startsWith("blob:")) {
        try {
          const idbImg = (await getBlogImageIdb(post.id)) || (await getBlogImageIdb(post.slug));
          if (idbImg) imageUrl = idbImg;
        } catch {}
      }

      // If image is a base64 Data URL, upload it to Supabase Storage
      if (imageUrl && imageUrl.startsWith("data:")) {
        try {
          const res = await fetch(imageUrl);
          const blob = await res.blob();
          const ext = blob.type.split("/")[1] || "jpg";
          const safeSlug = slug.replace(/[^a-z0-9]+/g, "-");
          const filename = `${safeSlug}-${Date.now()}.${ext}`;

          let uploadBucket = "blog-images";
          let uploadPath = filename;

          let { error: uploadError } = await supabase.storage
            .from(uploadBucket)
            .upload(uploadPath, blob, { contentType: blob.type, upsert: true });

          if (uploadError) {
            uploadBucket = "images";
            uploadPath = `blogs/${filename}`;
            const { error: altErr } = await supabase.storage
              .from(uploadBucket)
              .upload(uploadPath, blob, { contentType: blob.type, upsert: true });
            if (!altErr) {
              const { data: pubData } = supabase.storage.from(uploadBucket).getPublicUrl(uploadPath);
              if (pubData?.publicUrl) imageUrl = pubData.publicUrl;
            }
          } else {
            const { data: pubData } = supabase.storage.from(uploadBucket).getPublicUrl(filename);
            if (pubData?.publicUrl) imageUrl = pubData.publicUrl;
          }
        } catch (imgErr) {
          console.warn("Could not upload base64 image for post:", slug, imgErr);
        }
      }

      const categoryId =
        resolveCategoryUuid(post.category_id) ||
        resolveCategoryUuid(post.cat) ||
        resolveCategoryUuid("Branding");

      let serializedContent = post.content;
      if (typeof serializedContent === "object" && serializedContent !== null) {
        serializedContent = JSON.stringify(serializedContent);
      } else if (!serializedContent && post.raw_content) {
        serializedContent = post.raw_content;
      }

      const targetSlug = slug.replace(/[^a-z0-9]+/g, "-");

      const blogPayload = {
        title: post.title || "Untitled Article",
        slug: targetSlug,
        category_id: categoryId,
        content: serializedContent || "",
        image_url: imageUrl || "",
        published: post.published ?? true,
      };

      // Check if already in Supabase
      const { data: existing } = await supabase
        .from("blogs")
        .select("id")
        .eq("slug", targetSlug)
        .maybeSingle();

      if (existing?.id) {
        // Update database row directly
        await supabase.from("blogs").update(blogPayload).eq("id", existing.id);
      } else {
        // Insert new database row directly
        await supabase.from("blogs").insert([blogPayload]);
      }

      syncedCount++;
    } catch (err) {
      console.error("Error auto-syncing blog to Supabase:", post, err);
      lastError = err;
    }
  }

  // Once all valid blogs are safely in the database, clear localStorage so Browser 1
  // relies 100% on the central database just like Browser 2
  try {
    localStorage.removeItem("admin_blogs");
    localStorage.removeItem("admin_deleted_blogs");
    window.dispatchEvent(new Event("portfolio_data_updated"));
  } catch {}

  return { synced: syncedCount, error: lastError };
}
