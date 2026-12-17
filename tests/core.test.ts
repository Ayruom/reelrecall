import { it, expect, vi } from "vitest";
import {
  create,
  defaults,
  instagram,
  recipe,
  preview,
  ranked,
  score,
  nextReminder,
  matches,
  preferences,
} from "../lib/core";
import { GenericProcessor, openAI } from "../lib/ai";
const url = "https://www.instagram.com/reel/abc/?igsh=xyz";
const item = create(
  {
    url,
    notes: "Feta pasta",
    category: "Recipes",
    details: { prep: "5", cook: "15" },
  },
  "test",
);
it("normalizes posts and reels", () =>
  expect(instagram.parse(url)).toEqual(
    instagram.parse("https://instagram.com/p/abc"),
  ));
it.each([
  "http://instagram.com/p/X",
  "https://instagram.com.evil.com/p/X",
  "javascript:alert(1)",
  "https://127.0.0.1/p/X",
])("rejects %s", (v) => expect(() => create({ url: v }, "test")).toThrow());
it("validates imports and deduplicates", () => {
  const row = (href: string) => ({ string_map_data: { "Saved on": { href } } });
  expect(
    preview(
      {
        saved_saved_media: [
          row(url),
          row(url + "a"),
          {},
          row(url.replace("abc", "xyz")),
        ],
      },
      [item],
    ),
  ).toEqual({ links: [url.replace("abc", "xyz")], duplicates: 2, invalid: 1 });
  expect(() => preview([], [])).toThrow();
});
it("validates recipe shape", () =>
  expect(() => recipe.parse({ ingredients: 1 })).toThrow());
it("classifies through provider", async () =>
  expect(
    (
      await new GenericProcessor({
        run: async () => ({
          category: "Travel",
          tags: [],
          title: "Weekend",
          creator: null,
          summary: null,
        }),
      }).process("Weekend")
    ).category,
  ).toBe("Travel"));
it("fails closed on missing credentials", async () => {
  vi.stubEnv("OPENAI_API_KEY", "");
  await expect(openAI.run("notes")).rejects.toThrow();
  vi.unstubAllEnvs();
});
it("rejects bad provider output", async () => {
  await expect(
    new GenericProcessor({ run: async () => ({ category: "bad" }) }).process(
      "notes",
    ),
  ).rejects.toThrow();
});
it("searches case-insensitively", () =>
  expect(matches(item, "FETA")).toBe(true));
it("weights a forgotten quick recipe", () =>
  expect(score(item, defaults, item.created + 31 * 86400000, 18)).toBe(100));
it("filters completed and dismissed", () =>
  expect(
    ranked(
      [
        { ...item, status: "Completed" },
        { ...item, until: Date.now() + 99999 },
        item,
      ],
      defaults,
    ),
  ).toEqual([item]));
it("schedules on Mondays", () => {
  expect(
    nextReminder(
      { ...preferences.parse(defaults), frequency: "Weekly" },
      new Date(2026, 11, 17),
    ),
  ).toEqual(new Date(2026, 11, 21, 18));
});

import { NextRequest } from "next/server";
import { POST } from "../app/api/data/route";
it("rejects a missing session on configured deployments", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
  try {
    const response = await POST(
      new NextRequest("https://app.test/api/data", {
        method: "POST",
        headers: {
          host: "app.test",
          origin: "https://app.test",
          "content-type": "application/json",
        },
        body: '{"op":"list"}',
      }),
    );
    expect(response.status).toBe(401);
  } finally {
    vi.unstubAllEnvs();
  }
});
it.each([true, false])(
  "limits shortcut to capture under owner (hashed %s)",
  async (hashed) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
    vi.stubEnv("SHORTCUT_USER_ID", "owner");
    vi.stubEnv("SHORTCUT_SECRET", hashed ? undefined : "a".repeat(48));
    vi.stubEnv(
      "SHORTCUT_SECRET_SHA256",
      hashed
        ? "97daac0ee9998dfcad6c9c0970da5ca411c86233a944c25b47566f6a7bc1ddd5"
        : undefined,
    );
    const mock = vi.fn(
      async (_url: string, options: RequestInit) =>
        new Response(null, { status: 201 }),
    );
    vi.stubGlobal("fetch", mock);
    try {
      const response = await POST(
        new NextRequest("https://app.test/api/data", {
          method: "POST",
          headers: {
            authorization: "Bearer " + "a".repeat(48),
            "content-type": "application/json",
          },
          body: JSON.stringify({ op: "erase", user_id: "attacker", url }),
        }),
      );
      expect(response.status).toBe(200);
      expect(mock.mock.calls[0][0].toString()).toContain("content_items");
      expect(JSON.parse(mock.mock.calls[0][1].body as string).user_id).toBe(
        "owner",
      );
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  },
);

import { sharedInput, extract } from "../lib/capture";
const caption =
  "Anda Garlic Bread Recipe\nIngredients:\n2 eggs\n1 tbsp butter\nMethod:\n1. Beat eggs.\n2. Toast bread.";
it("parses shared text and link without following links", () => {
  const data = sharedInput(caption + "\n" + url);
  expect(data.url).toBe(url);
  const result = extract(create(data, "user"));
  expect(result.title).toBe("Anda Garlic Bread");
  expect(result.category).toBe("Recipes");
  expect(result.details.ingredients).toBe("2 eggs\n1 tbsp butter");
  expect(result.details.steps).toBe("Beat eggs.\nToast bread.");
});
it("keeps URL-only saves unclassified", () =>
  expect(extract(create({ url }, "user")).category).toBe("Other"));
it("keeps manual corrections", () =>
  expect(
    extract(
      create(
        { url, title: "Eggs", notes: caption, details: { steps: "Manual" } },
        "user",
      ),
    ).details.steps,
  ).toBe("Manual"));
it("leaves missing instructions empty", () =>
  expect(
    extract(create({ url, notes: "Soup\nIngredients: salt, water" }, "user"))
      .details.steps,
  ).toBeUndefined());

import { enrich, previewCaption } from "../lib/enrich";
it("reads a public recipe preview without inventing steps from hashtags", async () => {
  const html =
    '<meta property="og:description" content="16K likes, 149 comments - cook on December 13, 2026: &quot;Anda Fried Rice Recipe ASMR\n#EggRecipes &#064;Cook&quot;. " />';
  expect(previewCaption("<html>Login</html>")).toBeUndefined();
  const f = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      new Response(html, { headers: { "Content-Type": "text/html" } }),
    );
  try {
    const result = await enrich(create({ url }, "test"));
    expect(result).toMatchObject({
      title: "Anda Fried Rice",
      category: "Recipes",
      creator: "@cook",
      details: {},
    });
    expect(result.details.steps).toBeUndefined();
    expect(f.mock.calls[0][0]).toBe("https://www.instagram.com/reel/abc/");
  } finally {
    f.mockRestore();
  }
});
it("merges multilingual media results without replacing saved amounts", async () => {
  vi.stubEnv("RR_MEDIA_ORIGIN", "https://example.org");
  vi.stubEnv("RR_MEDIA_KEY", "test");
  vi.stubEnv("RR_GEMINI_KEY", "test");
  const f = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      new Response("fixture", { headers: { "Content-Type": "video/mp4" } }),
    )
    .mockResolvedValueOnce(
      Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    title: "Rice",
                    details: { ingredients: "rice", steps: "Cook rice." },
                  }),
                },
              ],
            },
          },
        ],
      }),
    );
  try {
    const row = create(
      { url, notes: "चावल", details: { ingredients: "1 cup rice" } },
      "test",
    );
    expect(await enrich(row)).toMatchObject({
      title: "Rice",
      details: { ingredients: "1 cup rice", steps: "Cook rice." },
    });
    expect(f).toHaveBeenCalledTimes(2);
  } finally {
    f.mockRestore();
    vi.unstubAllEnvs();
  }
});
