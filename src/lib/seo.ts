import type { Metadata } from "next";

export const journalTitle = "The Curious Engineer";
export const journalDescription = "A mobile engineer’s notebook. Deconstructing abstractions and exploring the first principles of iOS development.";

export const site = {
  name: journalTitle,
  url: "https://blog.anandkumarsingh.dev",
  description: journalDescription,
  author: "Anand",
};

export function baseMetadata(): Metadata {
  return {
    metadataBase: new URL(site.url),
    title: { default: site.name, template: `%s · ${site.name}` },
    description: site.description,
    alternates: { types: { "application/rss+xml": `${site.url}/rss.xml` } },
    openGraph: {
      type: "website",
      url: site.url,
      title: site.name,
      description: site.description,
      siteName: site.name,
    },
    twitter: { card: "summary_large_image", title: site.name, description: site.description },
  };
}

export function postMetadata(opts: { title: string; description?: string; slug: string; date?: string }): Metadata {
  const url = `${site.url}/posts/${opts.slug}`;
  const description = opts.description ?? site.description;
  return {
    title: opts.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, title: opts.title, description, siteName: site.name },
    twitter: { card: "summary_large_image", title: opts.title, description },
  };
}
