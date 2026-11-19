import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import BlogPost from "../pages/BlogPost";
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

describe("BlogPost detail page Supabase integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches and renders published blog post by slug from Supabase with storage image URL", async () => {
    const singleBlog = {
      id: "why-your-brand-needs-a-system",
      slug: "why-your-brand-needs-a-system",
      title: "A Logo Is Just the Beginning of a Brand",
      subtitle: "A strong brand is built through every interaction.",
      categories: { name: "Branding" },
      read_time: "7 min read",
      published: true,
      image_url: "blogs/why-your-brand-needs-a-system.jpg",
      created_at: "2026-09-10T12:00:00Z",
      tags: "#branding, #design-systems",
      content: {
        intro: "Most businesses start with a logo and stop there.",
        sections: [
          {
            heading: "A logo is a signature",
            body: "A logo identifies you.",
          },
        ],
        callout: "Consistency builds trust.",
        conclusion: "Invest in a design system.",
      },
    };

    (supabase.from as any).mockImplementation((table: string) => {
      if (table === "blogs") {
        return {
          select: vi.fn().mockImplementation(() => {
            return {
              eq: vi.fn().mockImplementation(() => {
                return {
                  eq: vi.fn().mockImplementation(() => {
                    return {
                      maybeSingle: vi.fn().mockResolvedValue({
                        data: singleBlog,
                        error: null,
                      }),
                    };
                  }),
                  neq: vi.fn().mockReturnValue({
                    order: vi.fn().mockReturnValue({
                      limit: vi.fn().mockResolvedValue({
                        data: [],
                        error: null,
                      }),
                    }),
                  }),
                };
              }),
            };
          }),
        };
      }
      return {};
    });

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/blog/why-your-brand-needs-a-system"]}>
          <Routes>
            <Route path="/blog/:slug" element={<BlogPost />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByText("A Logo Is Just the Beginning of a Brand")
      ).toBeInTheDocument();
      expect(
        screen.getByText("A strong brand is built through every interaction.")
      ).toBeInTheDocument();
      expect(screen.getByText("A logo is a signature")).toBeInTheDocument();
      expect(screen.getByText("Consistency builds trust.")).toBeInTheDocument();
      expect(screen.getByText("Branding")).toBeInTheDocument();

      const img = screen.getByAltText("A Logo Is Just the Beginning of a Brand");
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute(
        "src",
        "https://gtgkakydsslriunwjcgg.supabase.co/storage/v1/object/public/images/blogs/why-your-brand-needs-a-system.jpg"
      );
    });
  });

  it("renders 404 Not Found state when Supabase returns no matching article", async () => {
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === "blogs") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: null,
                  error: null,
                }),
              }),
              neq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/blog/non-existent-article"]}>
          <Routes>
            <Route path="/blog/:slug" element={<BlogPost />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Article not found")).toBeInTheDocument();
      expect(
        screen.getByText(
          "The article you are looking for does not exist or has not been published yet."
        )
      ).toBeInTheDocument();
      expect(screen.getByText("Back to all articles")).toBeInTheDocument();
    });
  });

  it("renders error state when Supabase fetch fails with error", async () => {
    (supabase.from as any).mockImplementation((table: string) => {
      if (table === "blogs") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: null,
                  error: { message: "Network connection lost" },
                }),
              }),
              neq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({
                    data: [],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/blog/failing-slug"]}>
          <Routes>
            <Route path="/blog/:slug" element={<BlogPost />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Failed to load article")).toBeInTheDocument();
      expect(screen.getByText("Try again")).toBeInTheDocument();
    });
  });
});
