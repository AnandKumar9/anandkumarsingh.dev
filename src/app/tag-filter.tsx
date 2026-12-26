"use client";

import { useSearchParams } from "next/navigation";
import { Fragment, Suspense, useState, type ReactNode } from "react";
import styles from "./home.module.css";

type TagFilterProps = {
  tags: { tag: string; count: number }[];
  posts: { slug: string; tags: string[]; row: ReactNode }[];
};

function normalizeTag(tag: string) {
  return tag.trim().toLowerCase();
}

export default function TagFilter(props: TagFilterProps) {
  return (
    <Suspense fallback={<TagFilterResults {...props} />}>
      <LinkedTagFilter {...props} />
    </Suspense>
  );
}

function LinkedTagFilter(props: TagFilterProps) {
  const searchParams = useSearchParams();
  const requestedTag = normalizeTag(searchParams.get("tag") ?? "");
  const initialTag = props.tags.find(({ tag }) => normalizeTag(tag) === requestedTag)?.tag;

  return <TagFilterResults key={requestedTag} {...props} initialTag={initialTag} />;
}

function TagFilterResults({ tags, posts, initialTag }: TagFilterProps & { initialTag?: string }) {
  const [selected, setSelected] = useState<string[]>(initialTag ? [normalizeTag(initialTag)] : []);
  const matches = selected.length === 0
    ? posts
    : posts.filter((post) => post.tags.some((tag) => selected.includes(normalizeTag(tag))));

  function toggleTag(tag: string) {
    setSelected((current) => current.includes(tag)
      ? current.filter((value) => value !== tag)
      : [...current, tag]);
  }

  return (
    <>
      <section id="tags" aria-labelledby="tags-heading">
        <h2 className={styles.heading} id="tags-heading">All Tags</h2>
        <ul className={`${styles.chips} ${styles.topics}`}>
          {tags.map(({ tag, count }) => {
            const key = normalizeTag(tag);
            return (
              <li key={key}>
                <button type="button" aria-pressed={selected.includes(key)} onClick={() => toggleTag(key)}>
                  {tag} ({count})
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section className={styles.tagResults} aria-labelledby="tag-results-heading">
        <h2 className={styles.heading} id="tag-results-heading">Articles and Asides</h2>
        <p role="status">{matches.length === 0 ? "No matching posts." : `${matches.length} ${matches.length === 1 ? "post" : "posts"}`}</p>
        <ul className={styles.articles}>
          {matches.map(({ slug, row }) => <Fragment key={slug}>{row}</Fragment>)}
        </ul>
      </section>
    </>
  );
}
