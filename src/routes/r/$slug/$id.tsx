import { createFileRoute, Link } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { ArticleBody } from "@/components/article-body";
import { Shell } from "@/components/shell";
import { SkeletonText } from "@/components/skeleton";
import { catalog } from "@/data/catalog";
import {
  arNum,
  articleInfo,
  countOf,
  excerpt,
  loadBody,
  loadSection,
  NOUN,
  type ArticleInfo,
  type Block,
  type Doc,
} from "@/lib/encyclopedia";
import { useReading, type FontSize } from "@/lib/reading";

const APP_NAME = "موسوعة الكتاب المقدس";

type Loaded = {
  slug: string;
  id: number;
  info: ArticleInfo;
  /** null when the article has no text in this copy. */
  blocks: Block[] | null;
};

/**
 * On the server, the article is loaded before the page is rendered, so the
 * HTML carries its title and text for search engines and link previews. In
 * the browser it returns nothing and the page loads the article itself, so
 * moving between articles shows the page straight away, as before. If the
 * server can't load it, the page also falls back to loading it in the browser.
 */
const loadOnServer = createIsomorphicFn()
  .server(async (slug: string, id: number): Promise<Loaded | null> => {
    try {
      const info = articleInfo(await loadSection(slug), id);
      if (!info) return null;
      const blocks = info.doc.body ? (await loadBody(id)).blocks : null;
      return { slug, id, info, blocks };
    } catch {
      return null;
    }
  })
  .client(async (): Promise<Loaded | null> => null);

export const Route = createFileRoute("/r/$slug/$id")({
  loader: ({ params }) => loadOnServer(params.slug, Number(params.id)),
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const title = `${loaderData.info.doc.title} · ${APP_NAME}`;
    const description = loaderData.blocks ? excerpt(loaderData.blocks) : "";
    const meta: { title?: string; name?: string; property?: string; content?: string }[] = [
      { title },
      { property: "og:type", content: "article" },
      { property: "og:title", content: loaderData.info.doc.title },
      { name: "twitter:title", content: loaderData.info.doc.title },
    ];
    if (description) {
      meta.push(
        { name: "description", content: description },
        { property: "og:description", content: description },
        { name: "twitter:description", content: description },
      );
    }
    return { meta };
  },
  component: ReaderPage,
});

const SIZES: FontSize[] = ["sm", "md", "lg", "xl"];
const SIZE_LABEL: Record<FontSize, string> = {
  sm: "صغير",
  md: "وسط",
  lg: "كبير",
  xl: "أكبر",
};

function ReaderPage() {
  const { slug, id } = Route.useParams();
  const articleId = Number(id);
  const meta = catalog.sections.find((section) => section.slug === slug);
  const size = useReading((state) => state.size);
  const setSize = useReading((state) => state.setSize);
  const remember = useReading((state) => state.remember);
  // Set when the server already loaded this article (the first page load).
  const loaded = Route.useLoaderData();
  const preloaded = loaded && loaded.slug === slug && loaded.id === articleId ? loaded : null;
  const [info, setInfo] = useState<ArticleInfo | null>(preloaded?.info ?? null);
  const [blocks, setBlocks] = useState<Block[] | null>(preloaded?.blocks ?? null);
  const [missingBody, setMissingBody] = useState(
    preloaded ? !preloaded.info.doc.body : false,
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (preloaded) {
      setInfo(preloaded.info);
      setBlocks(preloaded.blocks);
      setMissingBody(!preloaded.info.doc.body);
      setError("");
      remember({ slug, id: articleId, title: preloaded.info.doc.title });
      return;
    }
    let cancel = false;
    setInfo(null);
    setBlocks(null);
    setMissingBody(false);
    setError("");
    loadSection(slug)
      .then((data) => {
        if (cancel) return;
        const found = articleInfo(data, articleId);
        if (!found) {
          setError("هذا العنوان غير موجود في القسم.");
          return;
        }
        setInfo(found);
        remember({ slug, id: articleId, title: found.doc.title });
        if (!found.doc.body) {
          setMissingBody(true);
          return;
        }
        return loadBody(articleId).then((body) => {
          if (!cancel) setBlocks(body.blocks);
        });
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof Error ? err.message : "تعذر الفتح");
      });
    return () => {
      cancel = true;
    };
  }, [slug, articleId, remember, preloaded]);

  const doc = info?.doc ?? null;
  const prev = info?.prev ?? null;
  const next = info?.next ?? null;

  // The tab shows the article's title when moving between articles in the
  // browser too (the server sets it on the first load).
  useEffect(() => {
    if (doc) document.title = `${doc.title} · ${APP_NAME}`;
  }, [doc]);

  // Each crumb opens its folder in the section page (?d=folder/subfolder).
  const crumbs = info
    ? info.trail.map((node, index) => ({
        label: node.label,
        path: info.trail
          .slice(0, index + 1)
          .map((step) => step.name)
          .join("/"),
      }))
    : [];

  return (
    <Shell mark={`/art/topics/${slug}.png`}>
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-8">
        <article className="sheet px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Link to="/" search={{ q: "" }}>
            الفهرس
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/s/$slug" params={{ slug }} search={{ d: "", only: "" }}>
            {meta?.label ?? "القسم"}
          </Link>
          {crumbs.map((crumb) => (
            <span key={crumb.path} className="contents">
              <span aria-hidden="true">/</span>
              <Link to="/s/$slug" params={{ slug }} search={{ d: crumb.path, only: "" }}>
                {crumb.label}
              </Link>
            </span>
          ))}
        </div>

        <h1 className="display mt-4 text-balance">
          {doc?.title ?? (error ? "غير موجود" : <span className="bone mx-auto mt-2 h-9 w-2/3" />)}
        </h1>
        {doc ? (
          <p className="mt-2 text-sm text-muted">{countOf(doc.chars, NOUN.letter)} في أصل المادة</p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="حجم الخط">
          {SIZES.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSize(option)}
              className={
                "min-h-11 rounded-full px-4 text-sm " +
                (size === option
                  ? "bg-ink text-parchment"
                  : "panel text-ink")
              }
              aria-pressed={size === option}
            >
              {SIZE_LABEL[option]}
            </button>
          ))}
        </div>

        {error ? <p className="mt-8 text-crimson">{error}</p> : null}

        {!doc && !error ? <SkeletonText /> : null}

        {doc && missingBody ? (
          <MissingText slug={slug} sectionLabel={meta?.label ?? ""} bodies={meta?.bodies ?? 0} />
        ) : null}

        {doc && !missingBody && !blocks && !error ? <SkeletonText /> : null}

        {blocks ? (
          <div className="mt-8">
            <ArticleBody blocks={blocks} size={size} />
          </div>
        ) : null}

        {prev || next ? (
          <nav className="mt-10 grid gap-3 sm:grid-cols-2">
            <Neighbor slug={slug} doc={prev} label="السابق" />
            <Neighbor slug={slug} doc={next} label="التالي" />
          </nav>
        ) : null}
        </article>
      </main>
    </Shell>
  );
}

function MissingText({
  slug,
  sectionLabel,
  bodies,
}: {
  slug: string;
  sectionLabel: string;
  bodies: number;
}) {
  return (
    <div className="mt-8 rounded-lg bg-paper px-5 py-5">
      <p className="font-serif text-xl">النص غير مرفوع</p>
      <p className="mt-2 leading-relaxed text-muted">
        العنوان في الفهرس، لكن ملفه لم يصل مع هذه النسخة. المتاح للقراءة الآن{" "}
        {countOf(catalog.bodyCount, NOUN.article)}
        {bodies > 0 ? `، منها ${arNum(bodies)} في ${sectionLabel}` : ""}. يمكن تصفح بقية العناوين والعودة
        عندما يُرفع النص.
      </p>
      {bodies > 0 ? (
        <Link
          to="/s/$slug"
          params={{ slug }}
          search={{ d: "", only: "1" }}
          className="mt-4 inline-flex min-h-11 items-center text-crimson"
        >
          النصوص المتاحة في {sectionLabel}
        </Link>
      ) : (
        <Link to="/" search={{ q: "" }} className="mt-4 inline-flex min-h-11 items-center text-crimson">
          العودة للفهرس
        </Link>
      )}
    </div>
  );
}

function Neighbor({ slug, doc, label }: { slug: string; doc: Doc | null; label: string }) {
  if (!doc) return <span />;
  return (
    <Link
      to="/r/$slug/$id"
      params={{ slug, id: String(doc.id) }}
      className="panel block px-4 py-3"
    >
      <span className="block text-xs text-muted">{label}</span>
      <span className="mt-1 block font-serif text-lg leading-snug">{doc.title}</span>
    </Link>
  );
}
