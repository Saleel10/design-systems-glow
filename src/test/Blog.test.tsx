import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Blog from "../pages/Blog";
import { supabase } from "@/lib/supabase";

vi.mock("@/lib/supabase", () => {
  return {
    supabase: {
      from: vi.fn(),
      storage: {
        from: vi.fn().mockReturnValue({
          getPublicUrl: vi.fn().mockImplementation((path: string) => ({
            data: {
              publicUrl: `https://gtgkakydsslriunwjcgg.supabase.co/storage/v1/object/public/images/${path}`,
            },
          })),
        }),
      },
    },
    isSupabaseConfigured: true,
  };
});

describe("Blog page live Supabase data rendering", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders cover image on the featured post when image_url is provided from Supabase", async () => {
    const testBlogs = [
      {
        id: "a-logo-is-just-the-beginning",
        slug: "a-logo-is-just-the-beginning",
        title: "A Logo Is Just the Beginning of a Brand",
        subtitle: "A strong brand is built through every interaction.",
        categories: { name: "Branding" },
        read_time: "7 min read",
        published: true,
        image_url: "https://example.com/cover-saleel.jpg",
        created_at: "2026-09-10T12:00:00Z",
      },
      {
        id: "designing-for-clarity",
        slug: "designing-for-clarity",
        title: "Designing for clarity: lessons from 800+ projects",
        subtitle: "How removing visual noise accelerates decision-making.",
        categories: { name: "Process" },
        read_time: "5 min read",
        published: true,
        image_url: "https://example.com/clarity.jpg",
        created_at: "2026-08-15T12:00:00Z",
      },
    ];

    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: testBlogs,
            error: null,
          }),
        }),
      }),
    });

    render(
      <HelmetProvider>
        <MemoryRouter>
          <Blog />
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      // Check that the featured post title appears
      expect(
        screen.getByText("A Logo Is Just the Beginning of a Brand")
      ).toBeInTheDocument();

      // Check that the featured cover image is rendered with correct src and alt
      const featuredImg = screen.getByAltText(
        "A Logo Is Just the Beginning of a Brand"
      );
      expect(featuredImg).toBeInTheDocument();
      expect(featuredImg).toHaveAttribute(
        "src",
        "https://example.com/cover-saleel.jpg"
      );

      // Check that the grid post image is rendered with correct src and alt
      const gridImg = screen.getByAltText(
        "Designing for clarity: lessons from 800+ projects"
      );
      expect(gridImg).toBeInTheDocument();
      expect(gridImg).toHaveAttribute("src", "https://example.com/clarity.jpg");
    });
  });

  it("converts Supabase Storage relative paths to public URLs using getPublicUrl", async () => {
    const testBlogs = [
      {
        id: "stored-image-blog",
        slug: "stored-image-blog",
        title: "Article with Storage Path",
        subtitle: "Using a storage file path in Supabase.",
        categories: { name: "Branding" },
        read_time: "4 min read",
        published: true,
        image_url: "blogs/0.18185838877613691.jpg",
        created_at: "2026-08-16T12:00:00Z",
      },
    ];

    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: testBlogs,
            error: null,
          }),
        }),
      }),
    });

    render(
      <HelmetProvider>
        <MemoryRouter>
          <Blog />
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Article with Storage Path")).toBeInTheDocument();
      const img = screen.getByAltText("Article with Storage Path");
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute(
        "src",
        "https://gtgkakydsslriunwjcgg.supabase.co/storage/v1/object/public/images/blogs/0.18185838877613691.jpg"
      );
    });
  });

  it("falls back gracefully when blog post has no cover image", async () => {
    const testBlogs = [
      {
        id: "no-image-blog",
        slug: "no-image-blog",
        title: "Design Principles Without Cover",
        subtitle: "A blog post without an uploaded cover image.",
        categories: { name: "Strategy" },
        read_time: "3 min read",
        published: true,
        image_url: "",
        created_at: "2026-07-01T12:00:00Z",
      },
    ];

    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: testBlogs,
            error: null,
          }),
        }),
      }),
    });

    render(
      <HelmetProvider>
        <MemoryRouter>
          <Blog />
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByText("Design Principles Without Cover")
      ).toBeInTheDocument();
      // Should show the fallback badge with category
      expect(screen.getAllByText("Strategy").length).toBeGreaterThanOrEqual(1);
    });
  });

  it("renders empty state when Supabase returns no published blogs", async () => {
    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      }),
    });

    render(
      <HelmetProvider>
        <MemoryRouter>
          <Blog />
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("No published articles yet")).toBeInTheDocument();
      expect(
        screen.getByText(
          "We haven't published any articles yet. Check back soon for thoughts on branding, systems, and design."
        )
      ).toBeInTheDocument();
      expect(screen.getByText("Return to Home")).toBeInTheDocument();
    });
  });

  it("renders error state when Supabase returns an error", async () => {
    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "Database error" },
          }),
        }),
      }),
    });

    render(
      <HelmetProvider>
        <MemoryRouter>
          <Blog />
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Failed to load blog posts")).toBeInTheDocument();
      expect(screen.getByText("Try again")).toBeInTheDocument();
    });
  });

  it("deduplicates post when 'A Logo Is Just the Beginning of a Brand' appears twice with different slugs", async () => {
    const duplicateBlogs = [
      {
        id: "post-1",
        slug: "why-your-brand-needs-a-system",
        title: "A Logo Is Just the Beginning of a Brand",
        subtitle: "A strong brand is built through every interaction.",
        categories: { name: "Branding" },
        read_time: "7 min read",
        published: true,
        image_url: "/blog-logo-beginning.jpg",
        created_at: "2026-09-10T12:00:00Z",
      },
      {
        id: "post-2",
        slug: "a-logo-is-just-the-beginning-of-a-brand",
        title: "A Logo Is Just the Beginning of a Brand",
        subtitle: "Duplicate entry with auto-generated slug.",
        categories: { name: "Branding" },
        read_time: "7 min read",
        published: true,
        image_url: "/blog-logo-beginning.jpg",
        created_at: "2026-09-09T12:00:00Z",
      },
      {
        id: "post-3",
        slug: "designing-for-clarity",
        title: "Designing for clarity: lessons from 800+ projects",
        subtitle: "How removing visual noise accelerates decisions.",
        categories: { name: "Process" },
        read_time: "5 min read",
        published: true,
        cover_image_url: "/blog-clarity.svg",
        created_at: "2026-08-15T12:00:00Z",
      },
    ];

    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: duplicateBlogs,
            error: null,
          }),
        }),
      }),
    });

    render(
      <HelmetProvider>
        <MemoryRouter>
          <Blog />
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      // "A Logo Is Just the Beginning of a Brand" must appear exactly once as the featured post
      const titleMatches = screen.getAllByText("A Logo Is Just the Beginning of a Brand");
      expect(titleMatches).toHaveLength(1);

      // And the second non-duplicate post must be in the list
      expect(screen.getByText("Designing for clarity: lessons from 800+ projects")).toBeInTheDocument();
    });
  });

  it("renders cover images for all 4 canonical articles and supports cover_image_url", async () => {
    const canonical4 = [
      {
        id: "b1",
        slug: "why-your-brand-needs-a-system",
        title: "A Logo Is Just the Beginning of a Brand",
        categories: { name: "Branding" },
        cover_image_url: "/blog-logo-beginning.jpg",
        published: true,
      },
      {
        id: "b2",
        slug: "designing-for-clarity",
        title: "Designing for clarity: lessons from 800+ projects",
        categories: { name: "Process" },
        image_url: "/blog-clarity.svg",
        published: true,
      },
      {
        id: "b3",
        slug: "how-to-build-brand-systems-that-scale",
        title: "How to Build Brand Systems That Scale",
        categories: { name: "Branding" },
        cover_image_url: "/blog-brand-systems.svg",
        published: true,
      },
      {
        id: "b4",
        slug: "freelancing-client-communication-problems",
        title: "Freelancing: Solving Client Communication Problems",
        categories: { name: "Freelancing" },
        image_url: "/blog-freelancing.svg",
        published: true,
      },
    ];

    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: canonical4,
            error: null,
          }),
        }),
      }),
    });

    render(
      <HelmetProvider>
        <MemoryRouter>
          <Blog />
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(screen.getByAltText("A Logo Is Just the Beginning of a Brand")).toBeInTheDocument();
      expect(screen.getByAltText("Designing for clarity: lessons from 800+ projects")).toBeInTheDocument();
      expect(screen.getByAltText("How to Build Brand Systems That Scale")).toBeInTheDocument();
      expect(screen.getByAltText("Freelancing: Solving Client Communication Problems")).toBeInTheDocument();
    });
  });
});
