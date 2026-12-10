"use client";

import { useEffect, useState } from "react";
import styles from "./home.module.css";

export default function ScrollPercentage() {
  const [percentage, setPercentage] = useState<number | null>(null);

  useEffect(() => {
    const scroller = document.scrollingElement;
    if (!scroller) return;

    const update = () => {
      const distance = scroller.scrollHeight - scroller.clientHeight;
      const position = scroller.scrollTop;
      if (distance <= 0) {
        setPercentage(null);
      } else if (position > 0 && distance - position < 1) {
        setPercentage(100);
      } else {
        setPercentage(Math.max(0, Math.floor(100 * position / distance)));
      }
    };

    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true });
    update();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update);
    };
  }, []);

  if (percentage === null) return null;

  return (
    <div className={styles.scrollPercentage} role="progressbar" aria-label="Page scroll position" aria-valuenow={percentage}>
      {percentage}%
    </div>
  );
}
