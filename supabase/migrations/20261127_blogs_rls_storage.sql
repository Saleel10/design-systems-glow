-- ====================================================================
-- SUPABASE MIGRATION: Blogs Row-Level Security, Unique Slugs & Storage
-- ====================================================================

-- 1. Ensure cover_image_url column exists and stays synced with image_url
ALTER TABLE blogs ADD COLUMN IF NOT EXISTS cover_image_url text;
UPDATE blogs SET cover_image_url = image_url WHERE cover_image_url IS NULL AND image_url IS NOT NULL;

-- 2. Ensure slug uniqueness constraint on the 'blogs' table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'unique_blog_slug'
  ) THEN
    ALTER TABLE blogs ADD CONSTRAINT unique_blog_slug UNIQUE (slug);
  END IF;
END $$;

-- 2. Enable Row-Level Security (RLS) on the 'blogs' table
ALTER TABLE blogs ENABLE ROW LEVEL SECURITY;

-- Policy 1: Public visitors can only READ published blogs
DROP POLICY IF EXISTS "Allow public read access to published blogs" ON blogs;
CREATE POLICY "Allow public read access to published blogs"
ON blogs FOR SELECT
TO public
USING (published = true);

-- Policy 2: Authenticated admin users can view ALL blogs (drafts and published)
DROP POLICY IF EXISTS "Allow authenticated users full select access" ON blogs;
CREATE POLICY "Allow authenticated users full select access"
ON blogs FOR SELECT
TO authenticated
USING (true);

-- Policy 3: Authenticated admin users can insert blogs
DROP POLICY IF EXISTS "Allow authenticated users to insert blogs" ON blogs;
CREATE POLICY "Allow authenticated users to insert blogs"
ON blogs FOR INSERT
TO authenticated
WITH CHECK (true);

-- Policy 4: Authenticated admin users can update blogs
DROP POLICY IF EXISTS "Allow authenticated users to update blogs" ON blogs;
CREATE POLICY "Allow authenticated users to update blogs"
ON blogs FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Policy 5: Authenticated admin users can delete blogs
DROP POLICY IF EXISTS "Allow authenticated users to delete blogs" ON blogs;
CREATE POLICY "Allow authenticated users to delete blogs"
ON blogs FOR DELETE
TO authenticated
USING (true);

-- 3. Storage bucket setup for 'blog-images'
-- Creates the public bucket 'blog-images' if it doesn't already exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'blog-images',
  'blog-images',
  true,
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Storage Policy 1: Public read access to all objects in 'blog-images'
DROP POLICY IF EXISTS "Public can view blog images" ON storage.objects;
CREATE POLICY "Public can view blog images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'blog-images');

-- Storage Policy 2: Authenticated admin can upload images to 'blog-images'
DROP POLICY IF EXISTS "Authenticated users can upload blog images" ON storage.objects;
CREATE POLICY "Authenticated users can upload blog images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'blog-images');

-- Storage Policy 3: Authenticated admin can update/delete images in 'blog-images'
DROP POLICY IF EXISTS "Authenticated users can update/delete blog images" ON storage.objects;
CREATE POLICY "Authenticated users can update/delete blog images"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'blog-images');
