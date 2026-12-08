import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { Element, Root } from "hast";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";

const POSTS_DIR = path.join(process.cwd(), "src", "content", "posts");
const PUBLIC_DIR = path.join(process.cwd(), "public");

// const postsDirectory = path.join(
//   process.cwd(),
//   "src/content/posts"
// );

// export function getAllPosts() {
//   return fs.readdirSync(postsDirectory);
// }

export type PostMeta = {
  slug: string;
  title: string;
  date: string; // ISO-ish
  tags: string[];
  summary?: string;
  featured?: boolean;
  icon?: string;
};

function normalizeTag(tag: string) {
  return tag.trim().toLowerCase();
}

function slugFromFilename(filename: string) {
  return filename.replace(/\.md$/, "");
}

function resolvePostIcon(value: unknown) {
  if (typeof value !== "string") return;

  const segments = value.trim().replace(/^\//, "").split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === ".." || segment.includes("\\"))) return;

  try {
    const file = fs.statSync(path.join(PUBLIC_DIR, ...segments), { throwIfNoEntry: false });
    if (file?.isFile()) return `/${segments.map(encodeURIComponent).join("/")}`;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOTDIR") throw error;
  }
}

function readPostMeta(slug: string, data: Record<string, unknown>): PostMeta {
  return {
    slug,
    title: String(data.title ?? ""),
    date: String(data.date ?? ""),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    summary: data.summary ? String(data.summary) : undefined,
    featured: data.featured === "Y",
    icon: resolvePostIcon(data.icon),
  };
}

export function getAllPostsMeta(): PostMeta[] {
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith(".md"));
  const metas = files.map((file) => {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), "utf8");
    const { data } = matter(raw);
    return readPostMeta(slugFromFilename(file), data);
  });
  // newest first
  metas.sort((a, b) => (a.date < b.date ? 1 : -1));
  return metas;
}

export function getPostBySlug(slug: string) {
  const raw = fs.readFileSync(path.join(POSTS_DIR, `${slug}.md`), "utf8");
  const { data, content } = matter(raw);
  return { meta: readPostMeta(slug, data), content };
}

function markdownProcessor() {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype);
}

export async function markdownToHtml(markdown: string) {
  const file = await markdownProcessor()
    .use(rehypeStringify)
    .process(markdown);
  return String(file);
}

export type PostHeading = { id: string; title: string; level: number };

function headingText(node: Element): string {
  return node.children.map((child) => {
    if (child.type === "text") return child.value;
    if (child.type !== "element") return "";
    if (child.tagName === "img") return String(child.properties.alt ?? "");
    return headingText(child);
  }).join("");
}

export async function renderPost(markdown: string) {
  const processor = markdownProcessor().use(rehypeStringify);
  const tree = await processor.run(processor.parse(markdown));
  const headings: PostHeading[] = [];
  const ids = new Set<string>();

  function addHeadingIds(node: Root | Element) {
    for (const child of node.children) {
      if (child.type !== "element") continue;
      if (!/^h[1-6]$/.test(child.tagName)) {
        addHeadingIds(child);
        continue;
      }
      if (child.properties.id === "footnote-label") continue;

      const title = headingText(child).trim() || "Section";
      const slug = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
      const base = `section-${slug || "heading"}`;
      let id = base;
      for (let suffix = 2; ids.has(id); suffix++) id = `${base}-${suffix}`;
      ids.add(id);
      child.properties.id = id;
      headings.push({ id, title, level: Number(child.tagName[1]) });
    }
  }

  addHeadingIds(tree);
  return { html: processor.stringify(tree), headings };
}

function imageSources(node: Root | Element): string[] {
  return node.children.flatMap((child) => {
    if (child.type !== "element") return [];
    if (child.tagName !== "img") return imageSources(child);
    const { src } = child.properties;
    return typeof src === "string" && src ? [src] : [];
  });
}

export async function getFeaturedImage(slug: string) {
  const { content } = getPostBySlug(slug);
  const processor = markdownProcessor();
  const base = new URL(`https://local.invalid/posts/${encodeURIComponent(slug)}`);
  const images = imageSources(await processor.run(processor.parse(content)))
    .filter((src) => URL.canParse(src, base))
    .map((src) => new URL(src, base))
    .filter(({ protocol }) => protocol === "https:" || protocol === "http:");
  const image = images.find(({ pathname }) => /-featured(?:\.[^./]+)?$/i.test(pathname)) ?? images[0];
  if (!image) return undefined;

  return image.origin === base.origin ? `${image.pathname}${image.search}${image.hash}` : image.href;
}

export function getAllTags() {
  const posts = getAllPostsMeta();
  const map = new Map<string, { tag: string; count: number }>();
  for (const p of posts) {
    for (const t of p.tags) {
      const key = normalizeTag(t);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { tag: t, count: 1 });
      }
    }
  }
  return Array.from(map.entries())
    .map(([, value]) => value)
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function getPostsByTag(tag: string) {
  const key = normalizeTag(tag);
  return getAllPostsMeta().filter((p) => p.tags.some((t) => normalizeTag(t) === key));
}

export function getPageContent(pageName: string) {
  const pagesDir = path.join(process.cwd(), "src", "content", "pages");
  const raw = fs.readFileSync(path.join(pagesDir, `${pageName}.md`), "utf8");
  return raw;
}
