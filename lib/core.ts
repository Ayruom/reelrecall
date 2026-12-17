import { z } from "zod";
export const categories = [
  "Recipes",
  "Travel",
  "Restaurants",
  "Fitness",
  "Education",
  "Business",
  "Finance",
  "Fashion",
  "Technology",
  "Home and lifestyle",
  "Other",
] as const;
export interface SourceAdapter {
  parse: (url: string) => {
    canonical: string;
    platform: string;
    sourceId: string | null;
  };
}
export const instagram: SourceAdapter = {
  parse(raw) {
    const u = new URL(raw);
    const id = /^\/(?:reels?|p|tv)\/([\w-]{1,80})\/?$/.exec(u.pathname)?.[1];
    if (
      !id ||
      !["instagram.com", "www.instagram.com", "m.instagram.com"].includes(
        u.hostname,
      ) ||
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port
    )
      throw Error("Use an Instagram reel or post HTTPS link.");
    return {
      canonical: "https://www.instagram.com/reel/" + id + "/",
      sourceId: id,
      platform: "Instagram",
    };
  },
};
export const link = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => {
    try {
      return !!instagram.parse(v);
    } catch {
      return false;
    }
  }, "Enter a valid Instagram reel or post link");
const short = z.string().trim().max(200);
export const fields = [
  "cuisine",
  "ingredients",
  "steps",
  "prep",
  "cook",
  "servings",
  "meal",
  "diet",
] as const;
export const recipe = z.object({
  cuisine: short.nullable(),
  ingredients: z.string().max(5000).nullable(),
  steps: z.string().max(8000).nullable(),
  prep: short.nullable(),
  cook: short.nullable(),
  servings: short.nullable(),
  meal: short.nullable(),
  diet: short.nullable(),
});
export const extracted = z.object({
  category: z.enum(categories),
  title: short.nullable(),
  summary: z.string().max(2000).nullable(),
  creator: short.nullable(),
  tags: z.array(short).max(30),
  details: recipe.partial().default({}),
});
export const input = extracted
  .partial()
  .extend({
    url: link,
    notes: z.string().max(8000).default(""),
    collection: short.default(""),
    status: z.enum(["Saved", "Completed", "Archived"]).default("Saved"),
    until: z.number().default(0),
    lastRediscovered: z.number().nullable().default(null),
    processing: z
      .enum([
        "Needs review",
        "Manual",
        "AI · review",
        "Demo · simulated",
        "Processing",
        "Failed",
      ])
      .default("Needs review"),
  });
export type Draft = z.input<typeof input>;
export function create(data: Draft, userId: string) {
  const d = input.parse(data);
  return {
    ...d,
    ...instagram.parse(d.url),
    userId,
    id: crypto.randomUUID(),
    title: d.title || "Untitled reel",
    category: d.category || "Other",
    tags: d.tags || [],
    details: d.details || {},
    created: Date.now(),
    modified: Date.now(),
    version: 1,
    photo: 0,
    provenance: "User submission",
  };
}
export type Item = ReturnType<typeof create>;
export const preferences = z.object({
  theme: z.enum(["Light", "Dark"]),
  favorite: z.enum([...categories, "All"]),
  frequency: z.enum(["Daily", "Weekly", "Off"]),
  time: z.iso.time({ precision: -1 }),
  includeCompleted: z.boolean(),
  context: short,
});
export type Pref = z.infer<typeof preferences>;
export const defaults: Pref = {
  theme: "Light",
  favorite: "Recipes",
  frequency: "Daily",
  time: "18:00",
  includeCompleted: false,
  context: "",
};
export function matches(i: Item, q: string) {
  return [
    i.category,
    i.title,
    i.creator,
    i.summary,
    i.notes,
    i.collection,
    ...i.tags,
    ...Object.values(i.details),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q.trim().toLowerCase());
}
export function score(i: Item, p: Pref, now: number, hour: number) {
  const age = Math.min(
    1,
    Math.max(0, (now - (i.lastRediscovered || i.created)) / 2592000000),
  );
  const quick =
    parseInt(i.details.prep || "0") + parseInt(i.details.cook || "999") <= 30;
  const context = p.context
    ? Number(matches(i, p.context))
    : Number(i.category === "Recipes" && quick);
  const meal = hour < 11 ? "breakfast" : hour < 16 ? "lunch" : "dinner";
  const suitable = i.details.meal?.toLowerCase().includes(meal) || quick;
  return Math.round(
    age * 25 +
      context * 25 +
      (suitable ? 20 : 0) +
      (p.favorite === "All" || p.favorite === i.category ? 20 : 0) +
      (quick ? 10 : 0),
  );
}
export function ranked(items: Item[], p: Pref, now = Date.now()) {
  const hour = new Date(now).getHours();
  return items
    .filter(
      (i) =>
        i.until <= now &&
        (i.status === "Saved" ||
          (p.includeCompleted && i.status === "Completed")),
    )
    .sort(
      (a, b) =>
        Number(b.until > 0) - Number(a.until > 0) ||
        score(b, p, now, hour) - score(a, p, now, hour) ||
        a.created - b.created,
    );
}
export function nextReminder(p: Pref, now = new Date()) {
  if (p.frequency === "Off") return null;
  const d = new Date(now),
    [h, m] = p.time.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  if (d <= now) d.setDate(d.getDate() + 1);
  if (p.frequency === "Weekly") d.setDate(d.getDate() + ((8 - d.getDay()) % 7));
  return d;
}
export function preview(raw: unknown, existing: Item[]) {
  const rows = z
    .object({ saved_saved_media: z.array(z.unknown()).max(5000) })
    .parse(raw).saved_saved_media;
  const seen = new Set(existing.map((i) => i.sourceId));
  let invalid = 0,
    duplicates = 0;
  const links: string[] = [];
  for (const row of rows) {
    const result = z
      .object({
        string_map_data: z.object({ "Saved on": z.object({ href: link }) }),
      })
      .safeParse(row);
    if (!result.success) {
      invalid++;
      continue;
    }
    const url = result.data.string_map_data["Saved on"].href,
      id = instagram.parse(url).sourceId;
    if (seen.has(id)) duplicates++;
    else {
      links.push(url);
      seen.add(id);
    }
  }
  return { links, invalid, duplicates };
}
