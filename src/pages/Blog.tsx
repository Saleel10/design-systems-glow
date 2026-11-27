import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, AlertCircle, RefreshCw } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import SEO from "@/components/SEO";
import { supabase } from "@/lib/supabase";
import { resolveBlogImageUrl } from "@/lib/blogImage";

interface BlogPostItem {
  id: string;
  slug: string;
  title: string;
  cat: string;
  read: string;
  ex: string;
  image_url: string;
  date: string;
}

const getExcerpt = (b: any): string => {
  if (b.subtitle && typeof b.subtitle === "string") return b.subtitle;
  if (b.excerpt && typeof b.excerpt === "string") return b.excerpt;
  if (typeof b.content === "string") {
    const trimmed = b.content.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        return parsed.intro || parsed.subtitle || parsed.excerpt || "";
      } catch {
        return b.content.slice(0, 160);
      }
    }
    return b.content.slice(0, 160);
  }
  if (b.content && typeof b.content === "object") {
    return b.content.intro || b.content.subtitle || b.content.excerpt || "";
  }
  return "";
};

const Blog = () => {
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const handleImageError = (slug: string) => {
    setFailedImages((prev) => ({ ...prev, [slug]: true }));
  };

  const fetchBlogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: sbError } = await supabase
        .from("blogs")
        .select("*, categories(name)")
        .eq("published", true)
        .order("created_at", { ascending: false });

      if (sbError) {
        console.error("Error fetching published blogs from Supabase:", sbError);
        setError("Unable to load blog posts. Please check your connection and try again.");
        setPosts([]);
        return;
      }

      if (Array.isArray(data)) {
        // Deduplicate posts by slug and normalized title so "A Logo Is Just the Beginning of a Brand" never appears twice
        const seenSlugs = new Set<string>();
        const seenTitles = new Set<string>();

        const formatted: BlogPostItem[] = data
          .filter((b: any) => {
            if (b.published !== true && b.published !== undefined) return false;
            // Filter obsolete duplicate slug
            if (b.slug === "a-logo-is-just-the-beginning-of-a-brand") return false;
            const normTitle = (b.title || "").trim().toLowerCase();
            if (seenSlugs.has(b.slug) || (normTitle && seenTitles.has(normTitle))) {
              return false;
            }
            seenSlugs.add(b.slug);
            if (normTitle) seenTitles.add(normTitle);
            return true;
          })
          .map((b: any) => ({
            id: b.id,
            slug: b.slug,
            title: b.title,
            cat: b.categories?.name || "Uncategorized",
            read: b.read_time || "5 min read",
            ex: getExcerpt(b),
            image_url: resolveBlogImageUrl(b.cover_image_url || b.image_url, b.slug),
            date: b.created_at
              ? new Date(b.created_at).toLocaleDateString("en-US", {
                  month: "short",
                  year: "numeric",
                })
              : "",
          }));
        setPosts(formatted);
      } else {
        setPosts([]);
      }
    } catch (err: any) {
      console.error("Unexpected error fetching blogs from Supabase:", err);
      setError("Unable to load blog posts. Please try again.");
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlogs();
    window.addEventListener("portfolio_data_updated", fetchBlogs);
    return () => window.removeEventListener("portfolio_data_updated", fetchBlogs);
  }, []);

  const featured =
    posts.find((p) => p.slug === "why-your-brand-needs-a-system") ||
    posts[0] ||
    null;
  const restPosts = featured
    ? posts.filter((p) => p.id !== featured.id && p.slug !== featured.slug)
    : posts;

  return (
    <PageContainer>
      <SEO
        title="Notes on Design | Saleel Designs"
        description="Thoughts on branding, systems, and building things people connect with. Articles by Muhammed Saleel CP."
        url="https://saleeldesigns.com/blog"
      />

      <main className="max-w-7xl mx-auto w-full px-5 sm:px-8 lg:px-12 pt-8 sm:pt-12 pb-24">
        <div className="font-heading text-xs tracking-[0.14em] uppercase text-[#5cb847] hover:text-[#76d65e] transition-colors font-semibold">
          Blog
        </div>

        <h1 className="font-heading font-semibold text-4xl sm:text-6xl md:text-7xl lg:text-[76px] leading-[1.05] tracking-tight mt-3 text-[var(--ink)]">
          Notes on{" "}
          <span className="font-serif-italic brand-gradient-text">
            design.
          </span>
        </h1>

        <p className="mt-4 sm:mt-5 max-w-xl text-base sm:text-lg text-[var(--muted)] leading-relaxed">
          Thoughts on branding, systems, and building things people connect with.
        </p>

        {/* Loading State */}
        {loading && (
          <div className="mt-8 sm:mt-14 space-y-12 animate-pulse">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 p-4 sm:p-6 lg:p-7 rounded-[24px] sm:rounded-[32px] border border-[var(--line)] bg-[var(--card)]/20">
              <div className="lg:col-span-7 aspect-[1024/562] rounded-[18px] sm:rounded-[24px] bg-[var(--soft)]/50" />
              <div className="lg:col-span-5 flex flex-col justify-center space-y-4">
                <div className="h-4 w-32 bg-[var(--soft)]/60 rounded" />
                <div className="h-8 w-3/4 bg-[var(--soft)]/60 rounded" />
                <div className="h-4 w-full bg-[var(--soft)]/40 rounded" />
                <div className="h-4 w-5/6 bg-[var(--soft)]/40 rounded" />
                <div className="h-10 w-36 bg-[var(--soft)]/60 rounded-full mt-4" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 pt-8 sm:pt-10 border-t border-[var(--line)]">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex flex-col gap-3.5 p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-[var(--line)] bg-[var(--card)]/20"
                >
                  <div className="w-full aspect-[1.8/1] rounded-xl sm:rounded-2xl bg-[var(--soft)]/50" />
                  <div className="h-3 w-24 bg-[var(--soft)]/60 rounded" />
                  <div className="h-6 w-5/6 bg-[var(--soft)]/60 rounded" />
                  <div className="h-3 w-full bg-[var(--soft)]/40 rounded" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="mt-12 sm:mt-16 p-8 sm:p-12 text-center border border-red-500/20 rounded-[28px] bg-red-950/10 flex flex-col items-center justify-center">
            <AlertCircle className="w-12 h-12 text-red-400 mb-3" />
            <h3 className="font-heading font-semibold text-xl sm:text-2xl text-[var(--ink)] mb-2">
              Failed to load blog posts
            </h3>
            <p className="text-sm sm:text-base text-[var(--muted)] max-w-md mx-auto mb-6">
              {error}
            </p>
            <button
              onClick={fetchBlogs}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-black text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <RefreshCw size={15} />
              <span>Try again</span>
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && posts.length === 0 && (
          <div className="mt-12 sm:mt-16 p-12 sm:p-16 text-center border border-[var(--line)] rounded-[28px] bg-[var(--card)]/30 flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-[var(--soft)] border border-[var(--line)] flex items-center justify-center text-[var(--muted2)] mb-4">
              <BookOpen className="w-7 h-7 stroke-[1.5]" />
            </div>
            <h3 className="font-heading font-semibold text-xl sm:text-2xl text-[var(--ink)] mb-2">
              No published articles yet
            </h3>
            <p className="text-sm sm:text-base text-[var(--muted)] max-w-md mx-auto mb-6">
              We haven't published any articles yet. Check back soon for thoughts on branding, systems, and design.
            </p>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[var(--line)] bg-[var(--card)] text-sm font-medium text-[var(--ink)] hover:border-[#5cb847] hover:text-[#5cb847] transition-all"
            >
              <span>Return to Home</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        )}

        {/* Content State: Featured Post */}
        {!loading && !error && featured && (
          <Link
            to={`/blog/${featured.slug}`}
            className="group grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 mt-8 sm:mt-14 items-center no-underline text-inherit p-3.5 sm:p-6 lg:p-7 rounded-[24px] sm:rounded-[32px] border border-[var(--line)] bg-[var(--card)]/40 hover:border-[#5cb847]/50 hover:bg-[var(--card)]/70 transition-all duration-300"
          >
            <div className="lg:col-span-7 relative w-full aspect-[1024/562] rounded-[18px] sm:rounded-[24px] overflow-hidden bg-black flex items-center justify-center shadow-md border border-[var(--line)]/40">
              {featured.image_url && !failedImages[featured.slug] ? (
                <img
                  src={featured.image_url}
                  alt={featured.title}
                  onError={() => handleImageError(featured.slug)}
                  className="w-full h-full object-cover object-center group-hover:scale-[1.015] transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center relative bg-[radial-gradient(ellipse_at_50%_50%,rgba(92,184,71,0.12)_0%,transparent_70%)]">
                  <div className="font-heading text-xs uppercase tracking-wider text-[var(--accent)] bg-[var(--card)] px-4 py-2 rounded-full border border-[var(--line)] font-medium">
                    {featured.cat || "Featured Article"}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 flex flex-col justify-center">
              <div className="font-heading text-xs text-[var(--muted2)] flex items-center gap-2">
                <span className="text-[#5cb847] font-semibold">Featured</span>
                <span>·</span>
                <span>{featured.cat}</span>
                <span>·</span>
                <span>{featured.read}</span>
                {featured.date && (
                  <>
                    <span>·</span>
                    <span>{featured.date}</span>
                  </>
                )}
              </div>

              <h2 className="font-heading font-semibold text-2xl sm:text-3xl lg:text-[34px] leading-tight mt-3 text-[var(--ink)] group-hover:text-primary transition-colors tracking-tight">
                {featured.title}
              </h2>

              {featured.ex && (
                <p className="text-sm sm:text-base text-[var(--muted)] leading-relaxed mt-3 line-clamp-3">
                  {featured.ex}
                </p>
              )}

              <div className="inline-flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full border border-[var(--line)] bg-[var(--card)] text-xs sm:text-sm font-medium text-[var(--ink)] shadow-sm group-hover:border-[#5cb847] group-hover:text-[#5cb847] group-hover:bg-[#5cb847]/10 group-hover:shadow-[0_0_16px_rgba(92,184,71,0.25)] group-hover:scale-[1.02] transition-all duration-200 w-fit mt-4 sm:mt-5">
                <span>Read article</span>
                <span className="text-base leading-none">→</span>
              </div>
            </div>
          </Link>
        )}

        {/* Content State: Post Grid */}
        {!loading && !error && restPosts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 mt-12 sm:mt-16 pt-8 sm:pt-10 border-t border-[var(--line)]">
            {restPosts.map((p) => (
              <Link
                key={p.slug}
                to={`/blog/${p.slug}`}
                className="group flex flex-col gap-3.5 no-underline text-inherit p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-[var(--line)] bg-[var(--card)]/30 hover:border-[#5cb847]/40 hover:bg-[var(--card)]/60 transition-all duration-300"
              >
                <div className="relative w-full aspect-[1.8/1] rounded-xl sm:rounded-2xl overflow-hidden bg-[var(--soft)] border border-[var(--line)]/50 flex items-center justify-center shadow-sm">
                  {p.image_url && !failedImages[p.slug] ? (
                    <img
                      src={p.image_url}
                      alt={p.title}
                      onError={() => handleImageError(p.slug)}
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center relative bg-[radial-gradient(circle_at_center,rgba(92,184,71,0.08)_0%,transparent_70%)]">
                      <span className="font-heading text-xs uppercase tracking-wider text-[var(--muted2)] bg-[var(--card)] px-3 py-1.5 rounded-full border border-[var(--line)] font-medium">
                        {p.cat}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 p-1">
                  <div className="font-heading text-xs text-[var(--muted2)] flex items-center gap-1.5">
                    <span className="text-[#5cb847] font-semibold">{p.cat}</span>
                    <span>·</span>
                    <span>{p.read}</span>
                  </div>

                  <h3 className="font-heading font-medium text-lg sm:text-xl leading-snug tracking-tight text-[var(--ink)] group-hover:text-[#5cb847] transition-colors line-clamp-2">
                    {p.title}
                  </h3>

                  {p.ex && (
                    <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed line-clamp-2 mt-0.5">
                      {p.ex}
                    </p>
                  )}

                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] text-xs font-medium text-[var(--ink)] shadow-sm group-hover:border-[#5cb847] group-hover:text-[#5cb847] group-hover:bg-[#5cb847]/10 group-hover:shadow-[0_0_14px_rgba(92,184,71,0.25)] group-hover:scale-[1.02] transition-all duration-200 w-fit mt-2">
                    <span>Read article</span>
                    <span className="text-sm leading-none">→</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </PageContainer>
  );
};

export default Blog;
