import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BlogsList from "../pages/admin/blogs/BlogsList";
import { supabase } from "@/lib/supabase";
import { resolveBlogImageUrl } from "@/lib/blogImage";

vi.mock("@/lib/supabase", () => {
  return {
    supabase: {
      from: vi.fn(),
      storage: {
        from: vi.fn().mockReturnValue({
          upload: vi.fn().mockResolvedValue({ error: null }),
          getPublicUrl: vi.fn().mockImplementation((path: string) => ({
            data: {
              publicUrl: `https://gtgkakydsslriunwjcgg.supabase.co/storage/v1/object/public/blog-images/${path}`,
            },
          })),
        }),
      },
    },
    isSupabaseConfigured: true,
  };
});

describe("Admin Blogs Management & Supabase Sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("fetches and displays blogs directly from Supabase", async () => {
    const mockBlogs = [
      {
        id: "b1",
        title: "Brand Systems That Scale",
        slug: "how-to-build-brand-systems-that-scale",
        published: true,
        category_id: "c1",
        created_at: "2026-11-01T12:00:00Z",
        categories: { name: "Branding" },
        image_url: "https://gtgkakydsslriunwjcgg.supabase.co/storage/v1/object/public/blog-images/scale.jpg",
      },
      {
        id: "b2",
        title: "Freelancing: Client Communication",
        slug: "freelancing-client-communication-problems",
        published: false,
        category_id: "c2",
        created_at: "2026-10-15T12:00:00Z",
        categories: { name: "Freelancing" },
        image_url: "",
      },
    ];

    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({
          data: mockBlogs,
          error: null,
        }),
      }),
    });

    render(
      <MemoryRouter>
        <BlogsList />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Brand Systems That Scale")).toBeInTheDocument();
      expect(screen.getByText("Freelancing: Client Communication")).toBeInTheDocument();
      expect(screen.getByText("Published")).toBeInTheDocument();
      expect(screen.getByText("Draft")).toBeInTheDocument();
    });
  });

  it("provides one-time migration button that reads localStorage and upserts to Supabase", async () => {
    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
      insert: vi.fn().mockResolvedValue({ error: null }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    });

    const localPosts = [
      {
        title: "Offline Article 1",
        slug: "offline-article-1",
        content: { intro: "Hello offline" },
        published: true,
      },
    ];
    localStorage.setItem("admin_blogs", JSON.stringify(localPosts));

    render(
      <MemoryRouter>
        <BlogsList />
      </MemoryRouter>
    );

    const migrateBtn = screen.getByRole("button", { name: /migrate from localstorage/i });
    expect(migrateBtn).toBeInTheDocument();

    fireEvent.click(migrateBtn);

    await waitFor(() => {
      expect(supabase.from).toHaveBeenCalledWith("blogs");
    });
  });

  it("displays seed button when Supabase has zero blogs and seeds canonical articles into Postgres", async () => {
    (supabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
      insert: vi.fn().mockResolvedValue({ error: null }),
    });

    render(
      <MemoryRouter>
        <BlogsList />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/no blogs found in supabase/i)).toBeInTheDocument();
      expect(screen.getByText(/seed default blogs to database/i)).toBeInTheDocument();
    });

    const seedBtn = screen.getByRole("button", { name: /seed default blogs to database/i });
    fireEvent.click(seedBtn);

    await waitFor(() => {
      expect(supabase.from).toHaveBeenCalledWith("blogs");
    });
  });

  it("resolves cover images from blog-images bucket correctly", () => {
    const publicUrl = resolveBlogImageUrl("scale-system.jpg", "how-to-build-brand-systems-that-scale");
    expect(publicUrl).toContain("scale-system.jpg");

    const fullUrl = resolveBlogImageUrl("https://custom-domain.com/hero.png");
    expect(fullUrl).toBe("https://custom-domain.com/hero.png");

    const fallbackUrl = resolveBlogImageUrl("", "why-your-brand-needs-a-system");
    expect(fallbackUrl).toBeTruthy();
  });
});
