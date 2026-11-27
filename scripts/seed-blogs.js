#!/usr/bin/env node
/**
 * Standalone Database Seeder for Supabase Blogs Table.
 * Usage:
 *   node scripts/seed-blogs.js
 *   npm run seed:blogs
 *
 * Seeds the canonical initial blog posts into the Supabase 'blogs' table
 * without overwriting existing articles or using browser localStorage.
 */

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Load environment variables from .env
const envPath = path.resolve(__dirname, "../.env");
let supabaseUrl = process.env.VITE_SUPABASE_URL;
let supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("VITE_SUPABASE_URL=") && !supabaseUrl) {
      supabaseUrl = trimmed.split("=")[1].trim();
    }
    if (trimmed.startsWith("VITE_SUPABASE_ANON_KEY=") && !supabaseKey) {
      supabaseKey = trimmed.split("=")[1].trim();
    }
    if (trimmed.startsWith("SUPABASE_SERVICE_ROLE_KEY=")) {
      // Service role key takes precedence if available
      supabaseKey = trimmed.split("=")[1].trim();
    }
  }
}

if (!supabaseUrl || !supabaseKey) {
  console.error("❌ Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in environment or .env file.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 2. Canonical Default Blogs
const DEFAULT_BLOGS = [
  {
    title: "A Logo Is Just the Beginning of a Brand",
    slug: "why-your-brand-needs-a-system",
    category: "Branding",
    image_url: "/blog-logo-beginning.jpg",
    published: true,
    content: {
      intro:
        "Most businesses start with a logo and stop there. But a logo on its own can't carry a brand across a website, a social feed, packaging and a pitch deck. What carries it is the system around the logo.",
      sections: [
        {
          heading: "A logo is a signature, not a language",
          body:
            "A logo identifies you. A brand system lets you speak — consistently — in every place your customers meet you. Colour, typography, layout, imagery and tone are the vocabulary.\n\nWithout those rules, every new asset is designed from scratch, and small differences pile up until the brand feels like five different companies.",
        },
        {
          heading: "What a brand system actually includes",
          body:
            "At minimum: a logo suite, a colour palette with clear usage, a type hierarchy, spacing and layout principles, and a set of ready-made templates for the things you make most often.\n\nThe goal isn't a thick PDF nobody reads. It's a toolkit that makes the right choice the easy choice.",
        },
        {
          heading: "Why it pays off",
          body:
            "Consistency builds recognition, and recognition builds trust. A system also saves time and money: your team stops reinventing layouts and starts shipping.",
        },
      ],
      callout: "Consistency isn't boring. It's what makes a brand recognisable at a glance.",
      conclusion:
        "If your brand feels scattered, the fix is rarely a new logo. It's usually a system that ties everything you already have together.",
    },
  },
  {
    title: "Designing for clarity: lessons from 800+ projects",
    slug: "designing-for-clarity",
    category: "Process",
    image_url: "/blog-clarity.svg",
    published: true,
    content: {
      intro:
        "After delivering hundreds of design projects across branding and interfaces, one pattern repeats: clarity wins over cleverness every single time.",
      sections: [
        {
          heading: "The cost of ambiguity",
          body:
            "When users or customers can't immediately understand what you do and why it matters, they leave. Clever copy and dense layouts feel smart in the design file, but they leak trust in the real world.",
        },
        {
          heading: "Ruthless hierarchy",
          body:
            "Every layout needs one obvious primary action, one clear secondary path, and nothing else competing for equal attention. If everything is shouting, nothing is heard.",
        },
        {
          heading: "Design for the scan, not the read",
          body:
            "People don't read web pages linearly. They scan headers, anchor visuals, and bold concepts. If your core value isn't obvious in three seconds of scanning, simplify it.",
        },
      ],
      callout: "Simplicity is not the lack of clutter; it is the presence of purpose.",
      conclusion:
        "When in doubt, simplify. Your users and your conversion metrics will thank you.",
    },
  },
  {
    title: "How to Build Brand Systems That Scale",
    slug: "how-to-build-brand-systems-that-scale",
    category: "Branding",
    image_url: "/blog-brand-systems.svg",
    published: true,
    content: {
      intro:
        "A logo is not a brand. A color palette is not a brand. A brand is a system — a structured set of rules, tokens, and assets that allow an identity to express itself consistently across any medium, at any scale.",
      sections: [
        {
          heading: "Why Most Brand Identities Break Down",
          body:
            "Most brand identities look brilliant in the initial presentation deck. But six months later, across social media, marketing collateral, product packaging, and software interfaces, the coherence dissolves. Why? Because the designers delivered an artifact, not an operating system.",
        },
        {
          heading: "The Anatomy of a Scalable Brand System",
          body:
            "A scalable brand system consists of Core Identity Tokens (color, typography, grid), Flexible Components (patterns, iconography, illustration style), and Implementation Guidelines that explain not just what to use, but why and when.",
        },
        {
          heading: "Building for Non-Designers",
          body:
            "The real test of a brand system is whether someone who isn't a designer can use it to create something on-brand. If your system requires a senior art director to approve every Instagram story, the system has failed.",
        },
      ],
      callout: "A brand system is an operating system for perception.",
      conclusion:
        "Invest early in systems. The return on investment is consistency, speed, and lasting brand equity that compounds over time.",
    },
  },
  {
    title: "Freelancing: Solving Client Communication Problems",
    slug: "freelancing-client-communication-problems",
    category: "Freelancing",
    image_url: "/blog-freelancing.svg",
    published: true,
    content: {
      intro:
        "After 4+ years of freelancing and 500+ projects, I've learned that most project failures aren't design failures — they're communication failures. The work was good; the alignment was broken.",
      sections: [
        {
          heading: "The Root of All Scope Creep",
          body:
            "Scope creep doesn't happen because clients are malicious. It happens because both parties enter the project with different unwritten assumptions about what 'done' looks like. The fix is radical clarity in onboarding.",
        },
        {
          heading: "The Three-Check-in Rule",
          body:
            "Never disappear for two weeks to 'work on the design.' Check in at 20% (direction), 50% (structure), and 80% (refinement). Catching misalignment at 20% takes 15 minutes to fix. Catching it at 95% means starting over.",
        },
        {
          heading: "Presenting Work Instead of Sending Files",
          body:
            "Never email a Figma link or a PDF without context. Always record a 3-minute Loom walkthrough explaining the rationale behind key decisions. When clients understand why you made a choice, they review against the goals rather than personal preference.",
        },
      ],
      callout: "Over-communication is the cheapest insurance policy in freelancing.",
      conclusion:
        "Master the craft of design, but master the craft of communication first. It's the highest-leverage skill you can develop as an independent designer.",
    },
  },
];

async function seed() {
  console.log("🌱 Starting Supabase blogs seed script...");
  console.log(`📡 Connecting to: ${supabaseUrl}`);

  // Fetch categories to map category_id
  const { data: categories, error: catError } = await supabase.from("categories").select("id, name, slug");
  if (catError) {
    console.warn("⚠️ Warning: Could not fetch categories from Supabase:", catError.message);
  }

  const categoryMap = new Map();
  (categories || []).forEach((c) => {
    categoryMap.set(c.name.toLowerCase(), c.id);
    categoryMap.set(c.slug.toLowerCase(), c.id);
  });

  let insertedCount = 0;
  let existingCount = 0;

  for (const blog of DEFAULT_BLOGS) {
    const { data: existing, error: checkError } = await supabase
      .from("blogs")
      .select("id, title")
      .eq("slug", blog.slug)
      .maybeSingle();

    if (checkError) {
      console.error(`❌ Error checking slug '${blog.slug}':`, checkError.message);
      continue;
    }

    if (existing) {
      console.log(`ℹ️ Blog already exists: "${blog.title}" (${blog.slug})`);
      existingCount++;
      continue;
    }

    const matchedCatId =
      categoryMap.get(blog.category.toLowerCase()) ||
      categoryMap.get("branding") ||
      null;

    const payload = {
      title: blog.title,
      slug: blog.slug,
      category_id: matchedCatId,
      content: JSON.stringify(blog.content),
      image_url: blog.image_url,
      published: blog.published,
    };

    const { error: insertError } = await supabase.from("blogs").insert([payload]);
    if (insertError) {
      console.error(`❌ Failed to insert "${blog.title}":`, insertError.message);
    } else {
      console.log(`✅ Inserted: "${blog.title}" (${blog.slug})`);
      insertedCount++;
    }
  }

  console.log("\n=================================");
  console.log(`🏁 Seed complete!`);
  console.log(`   - Newly inserted: ${insertedCount}`);
  console.log(`   - Already existing: ${existingCount}`);
  console.log("=================================\n");
}

seed().catch((err) => {
  console.error("❌ Fatal error in seed script:", err);
  process.exit(1);
});
