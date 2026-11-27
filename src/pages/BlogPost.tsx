import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { ArrowLeft, ImageIcon, AlertCircle, RefreshCw } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import SEO from "@/components/SEO";
import { supabase } from "@/lib/supabase";
import profileDark from "@/assets/profile-dark.png";
import { resolveBlogImageUrl } from "@/lib/blogImage";

interface PostData {
  id: string;
  title: string;
  slug: string;
  cat: string;
  read: string;
  content: string;
  subtitle?: string;
  date?: string;
  coverImage?: string;
  tags?: string[];
  authorName?: string;
  authorRole?: string;
}

interface RelatedPost {
  id: string;
  slug: string;
  title: string;
  cat: string;
  read: string;
  image_url?: string;
}

const extractIntro = (content: any): string => {
  if (!content) return "";
  if (typeof content === "string") {
    const trimmed = content.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        return parsed.intro || parsed.subtitle || parsed.excerpt || "";
      } catch {
        return "";
      }
    }
    return "";
  }
  if (typeof content === "object") {
    return content.intro || content.subtitle || content.excerpt || "";
  }
  return "";
};

const formatContent = (rawContent: any): string => {
  if (!rawContent) return "";
  let parsed = rawContent;
  if (typeof rawContent === "string") {
    const trimmed = rawContent.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return rawContent;
      }
    } else {
      return rawContent;
    }
  }

  if (typeof parsed === "object" && parsed !== null) {
    let result = "";
    if (parsed.intro) {
      result += `${parsed.intro}\n\n`;
    }
    if (Array.isArray(parsed.sections)) {
      parsed.sections.forEach((sec: any) => {
        if (sec.heading) result += `### ${sec.heading}\n\n`;
        if (sec.body) result += `${sec.body}\n\n`;
      });
    }
    if (parsed.callout) {
      result += `> **${parsed.callout}**\n\n`;
    }
    if (parsed.conclusion) {
      result += `${parsed.conclusion}\n\n`;
    }
    return result.trim();
  }

  return String(rawContent);
};

const parseTags = (rawTags: any): string[] => {
  if (!rawTags) return [];
  if (Array.isArray(rawTags)) return rawTags;
  if (typeof rawTags === "string") {
    return rawTags
      .split(",")
      .map((t: string) => t.trim())
      .filter(Boolean);
  }
  return [];
};

export default function BlogPost() {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<PostData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [failedRelatedImages, setFailedRelatedImages] = useState<Record<string, boolean>>({});
  const [relatedPosts, setRelatedPosts] = useState<RelatedPost[]>([]);

  const fetchPost = async () => {
    const targetSlug =
      slug === "a-logo-is-just-the-beginning-of-a-brand"
        ? "why-your-brand-needs-a-system"
        : slug;

    if (!targetSlug) {
      setLoading(false);
      setPost(null);
      return;
    }

    setLoading(true);
    setError(null);
    setImageFailed(false);

    try {
      // 1. Fetch the published blog by slug directly from Supabase
      const { data, error: sbError } = await supabase
        .from("blogs")
        .select("*, categories(name)")
        .eq("slug", targetSlug)
        .eq("published", true)
        .maybeSingle();

      if (sbError) {
        console.error("Error fetching blog post from Supabase:", sbError);
        setError("Unable to load article. Please check your connection and try again.");
        setPost(null);
      } else if (!data) {
        setPost(null);
      } else {
        const formattedTags = parseTags(data.tags);
        const formattedBody = formatContent(data.content);

        setPost({
          id: data.id,
          title: data.title,
          slug: data.slug,
          cat: data.categories?.name || "Uncategorized",
          read: data.read_time || "5 min read",
          subtitle: data.subtitle || extractIntro(data.content),
          date: data.created_at
            ? new Date(data.created_at).toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
              })
            : "",
          coverImage: resolveBlogImageUrl(data.cover_image_url || data.image_url, data.slug),
          tags: formattedTags,
          content: formattedBody,
          authorName: data.author_name || "Muhammed Saleel CP",
          authorRole: data.author_role || "Creative & UI/UX Designer",
        });
      }

      // 2. Fetch related published posts directly from Supabase
      const { data: relatedData } = await supabase
        .from("blogs")
        .select("id, slug, title, image_url, created_at, read_time, categories(name)")
        .eq("published", true)
        .neq("slug", targetSlug)
        .order("created_at", { ascending: false });

      if (Array.isArray(relatedData)) {
        const seenRelatedTitles = new Set<string>();
        const filteredRelated = relatedData
          .filter((b: any) => {
            if (b.slug === "a-logo-is-just-the-beginning-of-a-brand" || b.slug === targetSlug) {
              return false;
            }
            const normTitle = (b.title || "").trim().toLowerCase();
            if (seenRelatedTitles.has(normTitle)) return false;
            seenRelatedTitles.add(normTitle);
            return true;
          })
          .slice(0, 3)
          .map((b: any) => ({
            id: b.id,
            slug: b.slug,
            title: b.title,
            cat: b.categories?.name || "Uncategorized",
            read: b.read_time || "5 min read",
            image_url: resolveBlogImageUrl(b.cover_image_url || b.image_url, b.slug),
          }));
        setRelatedPosts(filteredRelated);
      } else {
        setRelatedPosts([]);
      }
    } catch (err: any) {
      console.error("Unexpected error loading blog post:", err);
      setError("Unable to load article. Please try again.");
      setPost(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPost();
    window.addEventListener("portfolio_data_updated", fetchPost);
    return () => window.removeEventListener("portfolio_data_updated", fetchPost);
  }, [slug]);

  if (loading) {
    return (
      <PageContainer>
        <div className="max-w-4xl mx-auto w-full px-4 sm:px-8 md:px-12 py-24 sm:py-32 text-center">
          <div className="inline-block w-8 h-8 border-2 border-[#5cb847] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-sm sm:text-base text-[var(--muted)]">Loading article...</p>
        </div>
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer>
        <div className="max-w-4xl mx-auto w-full px-4 sm:px-8 md:px-12 py-24 sm:py-32 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[var(--ink)] mb-2">
            Failed to load article
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted)] max-w-md mx-auto mb-6">
            {error}
          </p>
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={fetchPost}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent)] text-black text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <RefreshCw size={15} />
              <span>Try again</span>
            </button>
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[var(--line)] bg-[var(--card)] text-sm font-medium text-[var(--ink)] hover:border-[#5cb847] hover:text-[#5cb847] transition-all"
            >
              <span>Back to blog</span>
            </Link>
          </div>
        </div>
      </PageContainer>
    );
  }

  if (!post) {
    return (
      <PageContainer>
        <div className="max-w-4xl mx-auto w-full px-4 sm:px-8 md:px-12 py-24 sm:py-32 text-center">
          <h1 className="text-3xl sm:text-4xl font-heading font-semibold text-[var(--ink)] mb-3">
            Article not found
          </h1>
          <p className="text-sm sm:text-base text-[var(--muted)] max-w-md mx-auto mb-6">
            The article you are looking for does not exist or has not been published yet.
          </p>
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[var(--line)] bg-[var(--card)] text-sm font-medium text-[var(--ink)] hover:border-[#5cb847] hover:text-[#5cb847] transition-all"
          >
            <ArrowLeft size={16} />
            <span>Back to all articles</span>
          </Link>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer showCta={false}>
      <SEO
        title={`${post.title} | Muhammed Saleel CP`}
        description={post.subtitle || (post.content ? post.content.slice(0, 160) : "")}
        url={`https://saleeldesigns.com/blog/${post.slug}`}
      />

      <article className="max-w-4xl mx-auto w-full px-4 sm:px-8 md:px-12 pt-6 sm:pt-12 pb-16 sm:pb-24">
        {/* Back Link */}
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 text-xs sm:text-sm text-[var(--muted)] hover:text-[var(--ink)] transition-colors mb-5 sm:mb-7"
        >
          <ArrowLeft size={15} />
          <span>Back to blog</span>
        </Link>

        {/* Category Pill & Read Time */}
        <div className="flex items-center gap-2.5 sm:gap-3 mb-4 sm:mb-5">
          <span className="px-3 sm:px-3.5 py-0.5 sm:py-1 rounded-full bg-[#1b3826] text-[#5cb847] text-[11px] sm:text-xs font-semibold tracking-wide border border-[#5cb847]/20">
            {post.cat}
          </span>
          <span className="text-[11px] sm:text-xs text-[var(--muted2)] font-medium">
            {post.date ? `${post.date} · ` : ""}{post.read}
          </span>
        </div>

        {/* Main Heading */}
        <h1 className="font-heading font-semibold text-2xl sm:text-4xl md:text-[48px] leading-[1.15] sm:leading-[1.1] tracking-tight text-[var(--ink)]">
          {post.title}
        </h1>

        {/* Subtitle */}
        {post.subtitle && (
          <p className="mt-3 sm:mt-4 text-sm sm:text-base md:text-lg text-[var(--muted)] leading-relaxed max-w-3xl">
            {post.subtitle}
          </p>
        )}

        {/* Author Bar */}
        <div className="flex items-center gap-3 sm:gap-3.5 py-4 sm:py-6 mt-4 sm:mt-6 border-b border-[var(--line)]">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-[var(--soft)] border border-[var(--line)] shrink-0 flex items-center justify-center">
            <img
              src={profileDark}
              alt={post.authorName || "Muhammed Saleel CP"}
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-semibold text-[var(--ink)] tracking-tight">
              {post.authorName || "Muhammed Saleel CP"}
            </div>
            <div className="text-[11px] sm:text-xs text-[var(--muted)]">
              {post.authorRole || "Creative & UI/UX Designer"}
            </div>
          </div>
        </div>

        {/* Article Cover Image Container */}
        {post.coverImage && !imageFailed ? (
          <div className="my-6 sm:my-10 w-full aspect-[1024/562] rounded-2xl sm:rounded-[32px] overflow-hidden border border-[var(--line)] bg-black shadow-lg">
            <img
              src={post.coverImage}
              alt={post.title}
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          </div>
        ) : null}

        {/* Article Body Content */}
        <div className="prose-content text-[15px] sm:text-[16.5px] leading-[1.8] text-[var(--body)] space-y-6">
          <ReactMarkdown
            components={{
              h3: ({ node, ...props }) => (
                <h3
                  className="font-heading font-semibold text-2xl sm:text-[28px] text-[var(--ink)] tracking-tight mt-10 mb-4 pt-2"
                  {...props}
                />
              ),
              p: ({ node, ...props }) => (
                <p className="leading-[1.8] text-[var(--body)]" {...props} />
              ),
              blockquote: ({ node, ...props }) => (
                <div
                  className="my-8 p-6 sm:p-7 rounded-[20px] bg-[#142318] border border-[#5cb847]/40 text-[#4ade80] shadow-[0_12px_32px_-12px_rgba(92,184,71,0.2)] text-base sm:text-lg font-medium leading-snug"
                  {...props}
                />
              ),
              ul: ({ node, ...props }) => (
                <ul className="space-y-2 pl-5 list-disc" {...props} />
              ),
            }}
          >
            {post.content}
          </ReactMarkdown>
        </div>

        {/* Hashtags Row */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mt-12 pt-6">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="px-3.5 py-1.5 rounded-full bg-[var(--card)] border border-[var(--line)] text-xs font-medium text-[var(--muted)] hover:border-[var(--line2)] hover:text-[var(--ink)] transition-colors"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Bottom Divider */}
        {relatedPosts.length > 0 && (
          <>
            <div className="mt-14 pt-14 border-t border-[var(--line)]" />

            {/* Keep reading section */}
            <div className="mt-4">
              <h2 className="font-heading font-semibold text-3xl sm:text-4xl text-[var(--ink)] tracking-tight mb-8">
                Keep{" "}
                <span className="font-serif-italic font-medium text-[#5cb847]">
                  reading
                </span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {relatedPosts.map((rel) => (
                  <Link
                    key={rel.slug}
                    to={`/blog/${rel.slug}`}
                    className="group flex flex-col bg-[var(--card)] border border-[var(--line)] rounded-[22px] p-4 sm:p-5 hover:border-[var(--line2)] hover:-translate-y-1 transition-all shadow-sm"
                  >
                    <div className="w-full aspect-[16/9] rounded-[16px] overflow-hidden border border-[var(--line)] bg-[var(--soft)] flex items-center justify-center mb-4 relative">
                      {rel.image_url && !failedRelatedImages[rel.slug] ? (
                        <img
                          src={rel.image_url}
                          alt={rel.title}
                          onError={() => setFailedRelatedImages((prev) => ({ ...prev, [rel.slug]: true }))}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center p-4">
                          <ImageIcon className="w-5 h-5 stroke-[1.4] text-[var(--muted2)] mb-1" />
                          <span className="text-xs font-medium text-[var(--ink)]">{rel.cat}</span>
                        </div>
                      )}
                    </div>

                    <div className="text-[11px] font-medium text-[var(--muted2)] mb-2">
                      <span className="text-[#5cb847] font-semibold">{rel.cat}</span> · {rel.read}
                    </div>
                    <h3 className="font-heading font-semibold text-sm sm:text-base text-[var(--ink)] tracking-tight leading-snug group-hover:text-[var(--accent)] transition-colors">
                      {rel.title}
                    </h3>
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}
      </article>
    </PageContainer>
  );
}
