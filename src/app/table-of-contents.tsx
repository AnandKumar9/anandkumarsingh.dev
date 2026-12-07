"use client";

import { useEffect, useState } from "react";
import type { PostHeading } from "@/lib/posts";
import styles from "./home.module.css";

export default function TableOfContents({ headings }: { headings: PostHeading[] }) {
  const [activeId, setActiveId] = useState<string>();
  const firstLevel = Math.min(...headings.map(({ level }) => level));

  useEffect(() => {
    const elements = headings.map(({ id }) => document.getElementById(id)).reverse();
    let frame: number | undefined;

    function update() {
      frame = undefined;
      const readingLine = window.innerHeight * .2;
      const current = elements.find((element) => element && element.getBoundingClientRect().top <= readingLine);
      const atBottom = window.scrollY > 0
        && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      setActiveId(atBottom ? elements[0]?.id : current?.id);
    }

    function scheduleUpdate() {
      frame ??= window.requestAnimationFrame(update);
    }

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [headings]);

  return (
    <aside className={`${styles.rail} ${styles.contentsRail}`}>
      <nav aria-labelledby="contents-heading">
        <h2 className={styles.heading} id="contents-heading">Table of contents</h2>
        <ul>
          {headings.map(({ id, title, level }) => (
            <li key={id} style={{ paddingInlineStart: `${(level - firstLevel) * .75}rem` }}>
              <a href={`#${encodeURIComponent(id)}`} aria-current={activeId === id ? "location" : undefined}>{title}</a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
