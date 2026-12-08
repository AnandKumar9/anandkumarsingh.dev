import { getAllPostsMeta, getPostBySlug, renderPost } from "@/lib/posts";
import { baseMetadata, journalTitle, postMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import Journal from "../../journal";

export async function generateStaticParams() {
  return getAllPostsMeta().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = getAllPostsMeta();
  const meta = all.find((p) => p.slug === slug);
  if (!meta) return {};
  const defaults = baseMetadata();
  const metadata = postMetadata({ title: meta.title, description: meta.summary, slug: meta.slug, date: meta.date });
  return {
    ...defaults,
    ...metadata,
    title: `${meta.title} · ${journalTitle}`,
    alternates: { ...defaults.alternates, ...metadata.alternates },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = getAllPostsMeta();
  if (!all.some((p) => p.slug === slug)) notFound();

  const { meta, content } = getPostBySlug(slug);
  const rendered = await renderPost(content);

  return <Journal view="articles" post={{ meta, ...rendered }} />;
}
