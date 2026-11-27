import { supabase } from "@/lib/supabase";
import blogLogoBeginning from "@/assets/blog-logo-beginning.jpg";

/**
 * Resolves a blog cover image reference into a fully accessible public URL.
 * Handles:
 * 1. Full URLs (http://, https://, data:)
 * 2. Absolute/local site paths (e.g. /blog-logo-beginning.jpg)
 * 3. Supabase Storage relative URLs (/storage/v1/object/public/...)
 * 4. Supabase Storage bucket paths in 'blog-images' or 'images'
 *    (e.g. "blogs/xxx.jpg", "xxx.jpg", "blog-images/xxx.jpg")
 * 5. Fallback for canonical articles when database image_url is missing
 */
export function resolveBlogImageUrl(
  imageUrl: string | null | undefined,
  slug?: string
): string {
  if (imageUrl && typeof imageUrl === "string") {
    const trimmed = imageUrl.trim();
    if (trimmed) {
      // 1. Data URI or blob URL
      if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
        return trimmed;
      }

      // 2. Full HTTP / HTTPS URL
      if (/^(https?:)?\/\//i.test(trimmed)) {
        return trimmed;
      }

      // 3. Supabase Storage relative URL (/storage/v1/object/public/...)
      if (trimmed.includes("/storage/v1/object/public/")) {
        const supabaseUrl =
          import.meta.env.VITE_SUPABASE_URL ||
          "https://gtgkakydsslriunwjcgg.supabase.co";
        const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
        return `${supabaseUrl}${path}`;
      }

      // 4. Absolute path on the current site (e.g. /blog-logo-beginning.jpg)
      if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return trimmed;
      }

      // 5. Supabase Storage path in 'blog-images' or 'images' bucket
      let cleanPath = trimmed.replace(/^\/+/, "");
      let bucket = "blog-images";

      if (cleanPath.startsWith("blog-images/")) {
        cleanPath = cleanPath.slice("blog-images/".length);
        bucket = "blog-images";
      } else if (cleanPath.startsWith("images/blogs/")) {
        cleanPath = cleanPath.slice("images/".length);
        bucket = "images";
      } else if (cleanPath.startsWith("images/")) {
        cleanPath = cleanPath.slice("images/".length);
        bucket = "images";
      } else if (cleanPath.startsWith("public/")) {
        cleanPath = cleanPath.slice("public/".length);
      }

      try {
        const { data } = supabase.storage
          .from(bucket)
          .getPublicUrl(cleanPath);
        if (data?.publicUrl) {
          return data.publicUrl;
        }
      } catch (err) {
        console.warn(`Error getting public URL from Supabase storage (${bucket}):`, err);
      }

      return trimmed;
    }
  }

  // Fallback for canonical articles if database image_url happens to be empty
  const CANONICAL_COVERS: Record<string, string> = {
    "why-your-brand-needs-a-system": blogLogoBeginning,
    "designing-for-clarity": "/blog-clarity.svg",
    "how-to-build-brand-systems-that-scale": "/blog-brand-systems.svg",
    "freelancing-client-communication-problems": "/blog-freelancing.svg",
  };

  if (slug && CANONICAL_COVERS[slug]) {
    return CANONICAL_COVERS[slug];
  }

  return "";
}
