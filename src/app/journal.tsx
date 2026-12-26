import ExitPartyGraph from "./exit-party-graph";
import Image from "next/image";
import CopyEmail from "./copy-email";
import Link from "next/link";
import { getAllPostsMeta, getAllTags, getFeaturedImage, type PostHeading, type PostMeta } from "@/lib/posts";
import { journalTitle, journalDescription } from "@/lib/seo";
import TagFilter from "./tag-filter";
import PostContent from "./post-content";
import ScrollPercentage from "./scroll-percentage";
import TableOfContents from "./table-of-contents";
import styles from "./home.module.css";

const icons = {
  home: "M3 11l9-8 9 8M5 10v11h5v-6h4v6h5V10",
  article: "M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6",
  aside: "M5 4h14v16H5zM8 8h8m-8 4h8m-8 4h5",
  tag: "M3 4h8l10 10-7 7L3 10zM7 8h.01",
  about: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v6m0-10h.01",
  location: "M12 22s7-7 7-13a7 7 0 1 0-14 0c0 6 7 13 7 13zM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  mountain: "M2 19 9 7l4 7 3-5 6 10H2zM7 11l2 2 2-2",
  layers: "m3 9 9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5",
  email: "M3 5h18v14H3zM3 6l9 7 9-7",
  linkedin: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 10v7m0-10h.01M12 17v-7m0 3a2.5 2.5 0 0 1 5 0v4",
  appStore: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 17l6-10m-4 0 6 10M7 14h10",
} as const;

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg className={styles.icon} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  );
}

const navigation = [
  ["Home", "/", "home"],
  ["Articles", "/articles", "article"],
  ["Asides", "/asides", "aside"],
  ["Tags", "/tags", "tag"],
  ["About", "#about", "about"],
] as const;

function PostDate({ date }: { date: string }) {
  const parsed = new Date(date);
  const label = Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
  return <time className={styles.date} dateTime={date}>{label}</time>;
}

function isAsidesTag(tag: string) {
  return tag.trim().toLowerCase() === "asides";
}

function tagHref(tag: string) {
  return isAsidesTag(tag) ? "/asides" : `/tags/${encodeURIComponent(tag)}`;
}

function PostTags({ post }: { post: PostMeta }) {
  return (
    <ul className={styles.chips} aria-label="Topics">
      {post.tags.map((tag) => (
        <li key={tag}><Link href={tagHref(tag)}>{tag}</Link></li>
      ))}
    </ul>
  );
}

function ArticleRow({ post }: { post: PostMeta }) {
  return (
    <li className={styles.article}>
      <span className={styles.tile}>
        {post.icon
          ? <span aria-hidden="true" className={styles.customIcon} style={{ maskImage: `url("${post.icon}")` }} />
          : <Icon name={post.tags.includes("ai") ? "layers" : "article"} />}
      </span>
      <div>
        <h3><Link href={`/posts/${post.slug}`}>{post.title}</Link></h3>
        {post.summary && <p>{post.summary}</p>}
        <PostTags post={post} />
      </div>
      <PostDate date={post.date} />
    </li>
  );
}

function TagList({ tags }: { tags: ReturnType<typeof getAllTags> }) {
  return (
    <ul className={`${styles.chips} ${styles.topics}`}>
      {tags.map(({ tag, count }) => (
        <li key={tag}><Link href={{ pathname: "/tags", query: { tag } }}>{tag} ({count})</Link></li>
      ))}
    </ul>
  );
}

const journalPages = {
  home: { href: "/", title: journalTitle },
  articles: { href: "/articles", title: "Articles" },
  asides: { href: "/asides", title: "Asides" },
  tags: { href: "/tags", title: "Tags" },
};

export default async function Journal({ view = "home", post }: {
  view?: keyof typeof journalPages;
  post?: { meta: PostMeta; html: string; headings: PostHeading[] };
}) {
  const page = journalPages[view];
  const activeNavHref = post?.meta.tags.some(isAsidesTag) ? journalPages.asides.href : page.href;
  const hasExitPartyGraph = post?.meta.slug === "mandelverse-exit-party";
  const [introHtml, afterGraphHtml] = hasExitPartyGraph
    ? post.html.split("<p>[exit-party-graph]</p>")
    : [post?.html ?? ""];
  const posts = getAllPostsMeta();
  const tags = getAllTags();
  const asides = posts.filter((post) => post.tags.some(isAsidesTag));
  const articles = posts.filter((post) => !asides.includes(post));
  const featured = view === "home" ? articles.find((article) => article.featured) ?? articles[0] : undefined;
  const listedPosts = view === "asides" ? asides : view === "articles" ? articles
    : articles.filter((article) => article !== featured).slice(0, 5);
  const listId = view === "asides" ? "asides" : "articles";
  const listTitle = view === "asides" ? "All Asides" : view === "articles" ? "All Articles" : "Latest Articles";
  const showTags = view !== "tags" && view !== "asides";
  const showLatestAsides = view !== "articles" && view !== "asides";
  const railLabel = ["Author", showTags && "topics", showLatestAsides && "latest asides"].filter(Boolean).join(", ");
  const featuredImage = featured && await getFeaturedImage(featured.slug);

  return (
    <div className={styles.home}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarContent}>
          <Link className={styles.identity} href="/" aria-label="Anand Kumar Singh, home">
            <span>AKS</span>
            <strong>Anand Kumar Singh</strong>
            <small>blog.anandkumarsingh.dev</small>
          </Link>
          <nav className={styles.nav} aria-label="Site navigation">
            {navigation.map(([label, href, icon]) => href === "#about" ? (
              <a key={label} href={href}>
                <Icon name={icon} />{label}
              </a>
            ) : (
              <Link key={label} href={href} aria-current={href === activeNavHref ? (post ? "location" : "page") : undefined}>
                <Icon name={icon} />{label}
              </Link>
            ))}
          </nav>
        </div>
        <nav className={styles.sidebarLinks} aria-label="Contact and apps">
          <a href="https://www.linkedin.com/in/anandkumarsingh9" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn (opens in a new tab)" title="LinkedIn"><Icon name="linkedin" /></a>
          <a href="https://apps.apple.com/us/app/chronomark/id6767932533" target="_blank" rel="noopener noreferrer" aria-label="Apple App Store (opens in a new tab)" title="Apple App Store"><Icon name="appStore" /></a>
          <div className={styles.emailContact}>
            <details>
              <summary aria-label="Show email address" aria-describedby="sidebar-email"><Icon name="email" /></summary>
            </details>
            <div className={styles.emailTooltip}>
              <span id="sidebar-email">write2anand.kumar@gmail.com</span>
              <CopyEmail email="write2anand.kumar@gmail.com" />
            </div>
          </div>
        </nav>
      </aside>

      <main className={styles.main}>
        {!post && <header className={styles.masthead}>
          <h1>{page.title}<span aria-hidden="true">_</span></h1>
          <p>{view === "asides" ? "Random musings and pursuits. Not much tech here." : journalDescription}</p>
        </header>}
        <div className={styles.columns}>
          <div className={styles.feed}>
            {post ? (
              <article className={`post ${styles.post}`}>
                <header className={styles.masthead}>
                  <h1>{post.meta.title}</h1>
                  <PostDate date={post.meta.date} />
                  <PostTags post={post.meta} />
                </header>
                <PostContent html={introHtml} />
                {hasExitPartyGraph && <ExitPartyGraph />}
                {afterGraphHtml && <PostContent html={afterGraphHtml} />}
                <ScrollPercentage />
              </article>
            ) : view === "tags" ? (
              <TagFilter
                tags={tags}
                posts={posts.map((post) => ({
                  slug: post.slug,
                  tags: post.tags,
                  row: <ArticleRow post={post} />,
                }))}
              />
            ) : (
              <>
                {featured && (
                  <section className={styles.feature} aria-label="Featured article">
                    <Link className={styles.featureImage} href={`/posts/${featured.slug}`} aria-hidden="true" tabIndex={-1}>
                      {featuredImage ? (
                        <Image src={featuredImage} alt="" width={320} height={320} />
                      ) : <Icon name="layers" />}
                    </Link>
                    <div className={styles.featureCopy}>
                      <div className={styles.featureMeta}>
                        <span className={styles.eyebrow}>Featured</span>
                        <PostDate date={featured.date} />
                      </div>
                      <h2><Link href={`/posts/${featured.slug}`}>{featured.title}</Link></h2>
                      {featured.summary && <p>{featured.summary}</p>}
                      <PostTags post={featured} />
                    </div>
                    <Link className={styles.arrow} href={`/posts/${featured.slug}`} aria-label={`Read ${featured.title}`}>→</Link>
                  </section>
                )}
                <section id={listId} aria-labelledby={`${listId}-heading`}>
                  <h2 className={styles.heading} id={`${listId}-heading`}>{listTitle}</h2>
                  <ul className={styles.articles}>
                    {listedPosts.map((post) => (
                      <ArticleRow key={post.slug} post={post} />
                    ))}
                  </ul>
                </section>
              </>
            )}
          </div>

          {post && post.headings.length > 1 ? <TableOfContents headings={post.headings} /> : (
          <aside className={styles.rail} aria-label={railLabel}>
            <section id="about" aria-labelledby="about-heading">
              <h2 className={styles.heading} id="about-heading">About Me</h2>
              <div className={styles.about}>
                <Image
                  className={styles.profilePhoto}
                  src="/anand-kumar-singh.png"
                  alt="Anand Kumar Singh overlooking a mountain range"
                  width={1536}
                  height={1024}
                />
                <div>
                  <h3>Anand Kumar Singh</h3>
                  <p>I write about mobile development, software architecture, and practical uses of AI.</p>
                </div>
              </div>
              <p className={styles.aboutRole}>I work as a Staff Mobile Engineer at Capital One.</p>
              <ul className={styles.aboutDetails} aria-label="Interests and location">
                <li><Icon name="mountain" />Hiker · Runner · Explorer</li>
                <li><Icon name="location" />Northern Virginia</li>
              </ul>
              <div className={styles.mottos}>
                <h3>Lines to live by</h3>
                <ul>
                  <li>
                    <figure>
                      <blockquote>“Play your song the way you would if that one song could save the whole world”</blockquote>
                      <figcaption><cite>Walk the Line</cite></figcaption>
                    </figure>
                  </li>
                  <li><blockquote>“You should be the greatest critic of your work”</blockquote></li>
                </ul>
              </div>
            </section>
            {showTags && (
              <section id="tags" aria-labelledby="tags-heading">
                <h2 className={styles.heading} id="tags-heading">Tags</h2>
                <TagList tags={tags} />
              </section>
            )}
            {showLatestAsides && (
              <section id="asides" aria-labelledby="asides-heading">
                <h2 className={styles.heading} id="asides-heading">Latest Asides</h2>
                <ul className={styles.asides}>
                  {asides.slice(0, 3).map((post) => (
                    <li key={post.slug}>
                      <Icon name="aside" />
                      <Link href={`/posts/${post.slug}`}>{post.title}</Link>
                      <PostDate date={post.date} />
                    </li>
                  ))}
                </ul>
                {asides.length > 0 && <Link className={styles.allAsides} href="/asides">View all asides →</Link>}
              </section>
            )}
          </aside>
          )}
        </div>
      </main>
    </div>
  );
}
