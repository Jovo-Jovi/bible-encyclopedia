import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestUrl } from "@tanstack/react-start/server";

export type Doc = {
  id: number;
  title: string;
  chars: number;
  body: boolean;
};

export type TreeNode = {
  name: string;
  label: string;
  count: number;
  bodies: number;
  dirs: TreeNode[];
  docs: Doc[];
};

export type SectionFile = {
  slug: string;
  name: string;
  label: string;
  count: number;
  bodies: number;
  tree: TreeNode;
};

export type Block =
  | { t: "ar" | "en"; x: string }
  | { t: "pair"; en: string; ar: string };

export type BodyFile = { blocks: Block[] };

export type SearchRow = [string, number, string, number];

export type FlatDoc = Doc & { trail: string[] };

const sectionCache = new Map<string, Promise<SectionFile>>();
let searchPromise: Promise<SearchRow[]> | null = null;

/**
 * Where a file under public/ is fetched from. The browser uses the path as
 * is; during server rendering fetch() needs a full address, and public/ is
 * CDN output on Vercel (not on the function's disk), so it is fetched from
 * the site itself.
 */
const fetchData = createIsomorphicFn()
  .server((path: string) => {
    const url = new URL(path, getRequestUrl({ xForwardedHost: true })).href;
    // The visitor's own cookies go along, so a preview behind Vercel's
    // sign-in can read its own files too. The request stays on this site.
    const cookie = getRequestHeader("cookie");
    return fetch(url, cookie ? { headers: { cookie } } : undefined);
  })
  .client((path: string) => fetch(path));

export function loadSection(slug: string): Promise<SectionFile> {
  let pending = sectionCache.get(slug);
  if (!pending) {
    pending = fetchData(`/data/sections/${slug}.json`).then((res) => {
      if (!res.ok) throw new Error("تعذر فتح هذا القسم");
      return res.json() as Promise<SectionFile>;
    });
    // A failed load is not kept, so a later visit can try again.
    pending.catch(() => sectionCache.delete(slug));
    sectionCache.set(slug, pending);
  }
  return pending;
}

/** Article files live in folders of 100: id 18800 → /data/bodies/188/18800.json. */
export function bodyPath(id: number): string {
  return `/data/bodies/${Math.floor(id / 100)}/${id}.json`;
}

export function loadBody(id: number): Promise<BodyFile> {
  return fetchData(bodyPath(id)).then((res) => {
    if (!res.ok) throw new Error("النص غير متاح");
    return res.json() as Promise<BodyFile>;
  });
}

export function loadSearch(): Promise<SearchRow[]> {
  if (!searchPromise) {
    searchPromise = fetch("/data/search.json").then((res) => {
      if (!res.ok) throw new Error("تعذر فتح الفهرس");
      return res.json() as Promise<SearchRow[]>;
    });
  }
  return searchPromise;
}

export function normalizeAr(input: string): string {
  return input
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function arNum(value: number): string {
  return value.toLocaleString("ar-EG");
}

/** A noun's forms after a number: 1, 2, 3–10, 11–99, and 100 and up. */
export type CountNoun = {
  one: string;
  two: string;
  few: string;
  many: string;
  other: string;
};

export const NOUN = {
  title: { one: "عنوان واحد", two: "عنوانان", few: "عناوين", many: "عنواناً", other: "عنوان" },
  text: { one: "نص واحد", two: "نصان", few: "نصوص", many: "نصاً", other: "نص" },
  letter: { one: "حرف واحد", two: "حرفان", few: "أحرف", many: "حرفاً", other: "حرف" },
  article: { one: "مقال واحد", two: "مقالان", few: "مقالات", many: "مقالاً", other: "مقال" },
} satisfies Record<string, CountNoun>;

const arPlural = new Intl.PluralRules("ar");

/**
 * A number with its noun in the right Arabic form: "عنوان واحد"، "عنوانان"،
 * "٥ عناوين"، "٣٢٠ عنواناً"، "١٠٠ عنوان". The rules (on the last two
 * digits) are the standard Arabic plural categories.
 */
export function countOf(value: number, noun: CountNoun): string {
  const kind = arPlural.select(value);
  if (kind === "one") return noun.one;
  if (kind === "two") return noun.two;
  if (kind === "few") return `${arNum(value)} ${noun.few}`;
  if (kind === "many") return `${arNum(value)} ${noun.many}`;
  return `${arNum(value)} ${noun.other}`;
}

export function findNode(tree: TreeNode, path: string[]): TreeNode | null {
  let node = tree;
  for (const part of path) {
    const next = node.dirs.find((dir) => dir.name === part);
    if (!next) return null;
    node = next;
  }
  return node;
}

export function locateDoc(
  tree: TreeNode,
  id: number,
  trail: TreeNode[] = [],
): { node: TreeNode; index: number; trail: TreeNode[] } | null {
  const index = tree.docs.findIndex((doc) => doc.id === id);
  if (index >= 0) return { node: tree, index, trail };
  for (const dir of tree.dirs) {
    const found = locateDoc(dir, id, trail.concat(dir));
    if (found) return found;
  }
  return null;
}

/** What the reader page shows around one article, taken from its section. */
export type ArticleInfo = {
  doc: Doc;
  /** Folders from the section down to the article, for the breadcrumb. */
  trail: { name: string; label: string }[];
  prev: Doc | null;
  next: Doc | null;
};

export function articleInfo(section: SectionFile, id: number): ArticleInfo | null {
  const located = locateDoc(section.tree, id);
  if (!located) return null;
  const docs = located.node.docs;
  return {
    doc: docs[located.index],
    trail: located.trail.map((node) => ({ name: node.name, label: node.label })),
    prev: located.index > 0 ? docs[located.index - 1] : null,
    next: located.index < docs.length - 1 ? docs[located.index + 1] : null,
  };
}

/** The opening words of an article, for the page description. */
export function excerpt(blocks: Block[], max = 160): string {
  const parts: string[] = [];
  let length = 0;
  for (const block of blocks) {
    const text = (block.t === "pair" ? block.ar : block.t === "ar" ? block.x : "").trim();
    if (!text) continue;
    parts.push(text);
    length += text.length + 1;
    if (length >= max) break;
  }
  const joined = parts.join(" ").replace(/\s+/g, " ").trim();
  return joined.length > max ? `${joined.slice(0, max - 1).trimEnd()}…` : joined;
}

export function flattenDocs(node: TreeNode, trail: string[] = []): FlatDoc[] {
  const here: FlatDoc[] = node.docs.map((doc) => ({ ...doc, trail }));
  return node.dirs.reduce<FlatDoc[]>(
    (all, dir) => all.concat(flattenDocs(dir, trail.concat(dir.label))),
    here,
  );
}

/** How a section's lists are ordered. "" keeps the source order. */
export type SortMode = "" | "az";

const collator = new Intl.Collator("ar", { sensitivity: "base", numeric: true });

/** Sort key: normalized, without a leading "ال" as in Arabic indexes. */
export function sortKey(label: string): string {
  return normalizeAr(label.replace(/^\d+-/, "")).replace(/^ال(?=\S{2})/, "");
}

/** The letter a label is filed under in an alphabetical list. */
export function letterOf(label: string): string {
  const first = sortKey(label).charAt(0);
  return /[ء-ي]/.test(first) ? first : "#";
}

// Matched against normalizeAr() output (no hamza forms, ى→ي, ة→ه). JavaScript's
// \b doesn't see Arabic letters, so word ends are spelled out as (?=\s|\d|$).
const SEQUENCE_WORD =
  /^(?:(?:ال)?(?:اصحاح|فصل|باب|جزء|مزمور|رد|مقاله|درس|محاضره|حلقه|مناظره|ملحق)|chapter|part|book)(?=\s|\d|$)/i;
const ORDINAL =
  /(?:^|\s)(?:الاول|الاولي|الثاني|الثانيه|الثالث|الثالثه|الرابع|الرابعه|الخامس|الخامسه|السادس|السادسه|السابع|السابعه|الثامن|الثامنه|التاسع|التاسعه|العاشر|العاشره|عشر|عشره|العشرون|الثلاثون|الاربعون|الخمسون|الستون|السبعون|الثمانون|التسعون|المئه|المائه|اولا|ثانيا|ثالثا|رابعا|خامسا)(?=\s|$)/;
// "12-…", "(3)…", "(ب)…", "… 7", "… سنة 230م"
const NUMBERED = /^\(?\s*\d|^\(\s*[ء-ي]\s*\)|\d\s*م?\s*$/;

/**
 * True when most labels in a list are numbered or ordinal ("01-…", "الفصل
 * الأول", "الإصحاح الثاني"), so the source order is the reading order.
 */
export function isSequence(labels: string[]): boolean {
  if (labels.length < 3) return false;
  const hits = labels.filter((label) => {
    const raw = label.trim();
    const key = normalizeAr(raw);
    return NUMBERED.test(raw) || SEQUENCE_WORD.test(key) || ORDINAL.test(key);
  }).length;
  return hits / labels.length >= 0.5;
}

const OLD_TESTAMENT = /^(?:ال)?عهد (?:ال)?قديم/;
const NEW_TESTAMENT = /^(?:ال)?عهد (?:ال)?جديد/;

/** Puts the Old Testament before the New where a source listed them the other way. */
export function testamentOrder<T extends { label: string }>(items: T[]): T[] {
  const oldAt = items.findIndex((item) => OLD_TESTAMENT.test(normalizeAr(item.label)));
  const newAt = items.findIndex((item) => NEW_TESTAMENT.test(normalizeAr(item.label)));
  if (oldAt < 0 || newAt < 0 || oldAt < newAt) return items;
  const result = items.slice();
  [result[oldAt], result[newAt]] = [result[newAt], result[oldAt]];
  return result;
}

/**
 * Orders one list for display. In "az" mode a numbered or ordinal list keeps
 * its source order; `kept` tells the page so it can say why.
 */
export function arrange<T>(
  items: T[],
  label: (item: T) => string,
  mode: SortMode,
  // Folder labels drop their "01-" prefix, so folders are checked by name.
  sequenceText: (item: T) => string = label,
): { items: T[]; kept: boolean } {
  if (mode !== "az" || items.length < 2) return { items, kept: false };
  if (isSequence(items.map(sequenceText))) return { items, kept: true };
  const sorted = items
    .map((item) => ({ item, key: sortKey(label(item)) }))
    .sort((a, b) => collator.compare(a.key, b.key))
    .map((entry) => entry.item);
  return { items: sorted, kept: false };
}

export const GROUPS: { id: string; title: string; slugs: string[] }[] = [
  {
    id: "text",
    title: "النص والتفسير",
    slugs: ["bible", "02", "05", "07", "19", "06"],
  },
  {
    id: "faith",
    title: "العقيدة",
    slugs: ["22", "21", "18", "30", "25", "15", "16", "23", "32"],
  },
  {
    id: "church",
    title: "الكنيسة والتاريخ",
    slugs: ["14", "17", "09", "20", "29", "28", "27", "24", "12"],
  },
  {
    id: "dialogue",
    title: "حوار وردّ",
    slugs: ["11", "33", "13", "26", "31"],
  },
];
