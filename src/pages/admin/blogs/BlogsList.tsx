import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Plus, Pencil, Trash2, UploadCloud, RotateCcw, ImageIcon, CheckCircle2, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { resolveBlogImageUrl } from "@/lib/blogImage";
import { DEFAULT_BLOGS, resolveCategoryUuid, OBSOLETE_BLOG_SLUGS } from "@/lib/portfolioDataSync";
import { getBlogImageIdb } from "@/lib/idbStorage";

type Blog = {
  id: string;
  title: string;
  slug: string;
  subtitle?: string;
  published: boolean;
  category_id: string;
  created_at: string;
  categories: { name: string } | null;
  read_time?: string;
  date?: string;
  image_url?: string;
  author_name?: string;
  author_role?: string;
  tags?: string;
  content?: any;
};

export default function BlogsList() {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [migrating, setMigrating] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchBlogs();
  }, []);

  const fetchBlogs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("blogs")
        .select("*, categories(name)")
        .order("created_at", { ascending: false });

      if (error) {
        throw error;
      }

      // Deduplicate posts by slug and normalized title; ignore obsolete slugs
      const seenSlugs = new Set<string>();
      const seenTitles = new Set<string>();
      const deduped = (data || []).filter((b: any) => {
        if (b.slug === "a-logo-is-just-the-beginning-of-a-brand") return false;
        const normTitle = (b.title || "").trim().toLowerCase();
        if (seenSlugs.has(b.slug) || (normTitle && seenTitles.has(normTitle))) {
          return false;
        }
        seenSlugs.add(b.slug);
        if (normTitle) seenTitles.add(normTitle);
        return true;
      });

      setBlogs(deduped as Blog[]);
    } catch (err: any) {
      console.error("Error fetching blogs from Supabase:", err);
      toast({
        variant: "destructive",
        title: "Error fetching blogs",
        description: err?.message || "Could not load blogs from Supabase.",
      });
      // Fallback empty
      setBlogs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("blogs").delete().eq("id", id);
      if (error) throw error;

      setBlogs((prev) => prev.filter((b) => b.id !== id));
      toast({
        title: "Blog post deleted",
        description: "Post permanently deleted from Supabase.",
      });
    } catch (err: any) {
      console.error("Error deleting blog:", err);
      toast({
        variant: "destructive",
        title: "Delete failed",
        description: err?.message || "Could not delete blog post.",
      });
    }
  };

  /**
   * One-time Migration: Reads localStorage blogs and offline IndexedDB images,
   * uploads images to Supabase Storage ('blog-images' bucket), and inserts/upserts
   * records into the Postgres 'blogs' table.
   */
  const handleMigrateLocalStorage = async () => {
    setMigrating(true);
    try {
      const stored = localStorage.getItem("admin_blogs");
      if (!stored) {
        toast({
          title: "No local blogs found",
          description: "There are no blog posts stored in your browser's localStorage.",
        });
        setMigrating(false);
        return;
      }

      let localBlogs: any[] = [];
      try {
        localBlogs = JSON.parse(stored);
      } catch {
        toast({
          variant: "destructive",
          title: "Invalid data",
          description: "Could not parse localStorage blog data.",
        });
        setMigrating(false);
        return;
      }

      if (!Array.isArray(localBlogs) || localBlogs.length === 0) {
        toast({
          title: "No local blogs",
          description: "No blog posts were found in localStorage.",
        });
        setMigrating(false);
        return;
      }

      toast({
        title: "Migration started",
        description: `Processing ${localBlogs.length} local blog post(s)...`,
      });

      let migratedCount = 0;
      let errorCount = 0;

      for (const post of localBlogs) {
        try {
          if (
            post.slug === "a-logo-is-just-the-beginning-of-a-brand" ||
            OBSOLETE_BLOG_SLUGS.has(post.slug)
          ) {
            continue;
          }

          let imageUrl = post.cover_image_url || post.image_url || "";

          // Check if image is cached in IndexedDB
          if (!imageUrl || imageUrl.startsWith("blob:")) {
            try {
              const idbImg = (await getBlogImageIdb(post.id)) || (await getBlogImageIdb(post.slug));
              if (idbImg) imageUrl = idbImg;
            } catch {}
          }

          // If image is a base64 Data URL, upload it to Supabase Storage 'blog-images' bucket
          if (imageUrl && imageUrl.startsWith("data:")) {
            try {
              const res = await fetch(imageUrl);
              const blob = await res.blob();
              const ext = blob.type.split("/")[1] || "jpg";
              const safeSlug = (post.slug || "migrated").toLowerCase().replace(/[^a-z0-9]+/g, "-");
              const filename = `${safeSlug}-${Date.now()}.${ext}`;

              let bucket = "blog-images";
              let { error: uploadError } = await supabase.storage
                .from(bucket)
                .upload(filename, blob, { contentType: blob.type, upsert: true });

              if (uploadError) {
                // Fallback bucket
                bucket = "images";
                const altPath = `blogs/${filename}`;
                const { error: altErr } = await supabase.storage
                  .from(bucket)
                  .upload(altPath, blob, { contentType: blob.type, upsert: true });
                if (!altErr) {
                  const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(altPath);
                  if (pubData?.publicUrl) imageUrl = pubData.publicUrl;
                }
              } else {
                const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(filename);
                if (pubData?.publicUrl) imageUrl = pubData.publicUrl;
              }
            } catch (imgErr) {
              console.warn("Could not upload base64 image for post:", post.slug, imgErr);
            }
          }

          // Ensure valid category UUID
          const categoryId =
            resolveCategoryUuid(post.category_id) ||
            resolveCategoryUuid(post.cat) ||
            resolveCategoryUuid("Branding");

          // Serialize content
          let serializedContent = post.content;
          if (typeof serializedContent === "object" && serializedContent !== null) {
            serializedContent = JSON.stringify(serializedContent);
          } else if (!serializedContent && post.raw_content) {
            serializedContent = post.raw_content;
          }

          const targetSlug = (post.slug || `post-${Date.now()}`)
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-");

          const blogPayload = {
            title: post.title || "Untitled Article",
            slug: targetSlug,
            category_id: categoryId,
            content: serializedContent || "",
            image_url: imageUrl || "",
            published: post.published ?? true,
          };

          // Check if already exists in Supabase by slug
          const { data: existing } = await supabase
            .from("blogs")
            .select("id")
            .eq("slug", targetSlug)
            .maybeSingle();

          if (existing?.id) {
            await supabase.from("blogs").update(blogPayload).eq("id", existing.id);
          } else {
            await supabase.from("blogs").insert([blogPayload]);
          }

          migratedCount++;
        } catch (postErr) {
          console.error("Error migrating blog post:", post, postErr);
          errorCount++;
        }
      }

      toast({
        title: "Migration Finished",
        description: `Successfully migrated ${migratedCount} post(s) to Supabase.${
          errorCount > 0 ? ` (${errorCount} failed)` : ""
        }`,
      });

      await fetchBlogs();
    } catch (err: any) {
      console.error("Migration failed:", err);
      toast({
        variant: "destructive",
        title: "Migration failed",
        description: err?.message || "An error occurred during migration.",
      });
    } finally {
      setMigrating(false);
    }
  };

  /**
   * Database Seed: Seeds default blogs directly into Supabase (not localStorage).
   */
  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      let seeded = 0;
      for (const db of DEFAULT_BLOGS) {
        const { data: existing } = await supabase
          .from("blogs")
          .select("id")
          .eq("slug", db.slug)
          .maybeSingle();

        if (!existing) {
          const categoryId = resolveCategoryUuid(db.cat || "Branding");
          let serializedContent: any = db.content;
          if (typeof serializedContent === "object") {
            serializedContent = JSON.stringify(serializedContent);
          }

          await supabase.from("blogs").insert([
            {
              title: db.title,
              slug: db.slug,
              category_id: categoryId,
              content: serializedContent || "",
              image_url: db.image_url || "",
              published: true,
            },
          ]);
          seeded++;
        }
      }

      toast({
        title: "Default blogs seeded",
        description: `Seeded ${seeded} default article(s) into Supabase.`,
      });
      await fetchBlogs();
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Seed failed",
        description: err?.message,
      });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Blogs</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your articles, design notes, and published guides synced directly with Supabase.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleMigrateLocalStorage}
            disabled={migrating || loading}
            className="hover:border-[#5cb847]/40 hover:text-[#5cb847]"
          >
            {migrating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
            ) : (
              <UploadCloud className="mr-2 h-4 w-4" />
            )}
            Migrate from LocalStorage
          </Button>

          <Button asChild>
            <Link to="/admin/blogs/new">
              <Plus className="mr-2 h-4 w-4" />
              Add Blog
            </Link>
          </Button>
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12">
                  <div className="flex justify-center items-center text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                </TableCell>
              </TableRow>
            ) : blogs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                  <p className="mb-3 font-medium">No blogs found in Supabase.</p>
                  <p className="text-xs text-muted-foreground mb-4 max-w-md mx-auto">
                    You can migrate your existing browser-stored articles using the button above or seed initial canonical articles into Supabase.
                  </p>
                  <div className="flex justify-center gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSeedDefaults}
                      disabled={seeding}
                    >
                      <RotateCcw className={`mr-2 h-4 w-4 ${seeding ? "animate-spin" : ""}`} />
                      Seed Default Blogs to Database
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              blogs.map((blog) => {
                const resolvedCover = resolveBlogImageUrl(blog.cover_image_url || blog.image_url, blog.slug);
                return (
                  <TableRow key={blog.id} className="group hover:bg-[#5cb847]/5 transition-colors">
                    <TableCell className="font-medium group-hover:text-[#5cb847] transition-colors">
                      <div className="flex items-center gap-3">
                        {resolvedCover ? (
                          <div className="w-10 h-10 rounded-md overflow-hidden bg-muted border shrink-0">
                            <img
                              src={resolvedCover}
                              alt=""
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = "none";
                              }}
                            />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-md bg-muted/60 border shrink-0 flex items-center justify-center text-muted-foreground/60">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                        <span>{blog.title}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs">{blog.slug}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#5cb847]/10 text-[#5cb847] border border-[#5cb847]/30">
                        {blog.categories?.name || "Uncategorized"}
                      </span>
                    </TableCell>
                    <TableCell>
                      {blog.published ? (
                        <Badge className="bg-green-500 hover:bg-green-600">Published</Badge>
                      ) : (
                        <Badge variant="secondary">Draft</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="icon" asChild>
                          <Link to={`/admin/blogs/${blog.id}`}>
                            <Pencil className="h-4 w-4" />
                            <span className="sr-only">Edit</span>
                          </Link>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="h-4 w-4" />
                              <span className="sr-only">Delete</span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This action cannot be undone. This will permanently delete this blog post from Supabase.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(blog.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
