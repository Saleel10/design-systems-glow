import { supabase } from "@/lib/supabase";
import blogLogoBeginning from "@/assets/blog-logo-beginning.jpg";

/**
 * Resolves a blog cover image reference into a fully accessible URL.
 * Handles:
 * 1. Full URLs (http://, https://, data:)
 * 2. Absolute/local paths (e.g. /blog-logo-beginning.jpg)
 * 3. Supabase Storage relative paths (e.g. /storage/v1/object/public/images/...)
 * 4. Supabase Storage bucket paths (e.g. "blogs/xxx.jpg", "xxx.jpg", "images/blogs/xxx.jpg")
 *    converting them using supabase.storage.from('images').getPublicUrl()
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

      // 3. Supabase Storage relative URL (/storage/v1/object/public/images/...)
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

      // 5. Supabase Storage path in the 'images' bucket
      // Examples: "blogs/cover.jpg", "images/blogs/cover.jpg", "cover.jpg"
      let cleanPath = trimmed.replace(/^\/+/, "");
      if (cleanPath.startsWith("images/")) {
        cleanPath = cleanPath.slice("images/".length);
      } else if (cleanPath.startsWith("public/")) {
        cleanPath = cleanPath.slice("public/".length);
      }

      if (!cleanPath.includes("/")) {
        cleanPath = `blogs/${cleanPath}`;
      }

      try {
        const { data } = supabase.storage
          .from("images")
          .getPublicUrl(cleanPath);
        if (data?.publicUrl) {
          return data.publicUrl;
        }
      } catch (err) {
        console.warn("Error getting public URL from Supabase storage:", err);
      }

      return trimmed;
    }
  }

  // Fallback for featured article if database image_url happens to be empty
  if (slug === "why-your-brand-needs-a-system") {
    return blogLogoBeginning;
  }

  return "";
}
