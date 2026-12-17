import { enrich } from "../../../lib/enrich";
export const maxDuration = 60;
import { extract, sharedInput } from "../../../lib/capture";
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import {
  create,
  defaults,
  link,
  input,
  Item,
  preferences,
  Pref,
} from "../../../lib/core";
import { seed } from "../../../lib/demo";
import { GenericProcessor, openAI } from "../../../lib/ai";
const env = process.env;
const rates = new Map<string, number[]>();
function limit(key: string, max: number) {
  const now = Date.now(),
    times = (rates.get(key) || []).filter((t) => now - t < 60000);
  if (times.length >= max)
    throw Error("Too many requests. Try again in a minute.");
  rates.set(key, [...times, now]);
}
const allowed = [
  "Duplicate link",
  "Item unavailable",
  "AI unavailable",
  "Too many requests. Try again in a minute.",
  "Saved. AI processing failed.",
];
const error = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });
type State = { items: Item[]; prefs: Pref };
let queue = Promise.resolve();
async function local<T>(fn: (s: State) => T) {
  const task = queue.then(async () => {
    await mkdir(".data", { recursive: true });
    let s: State;
    try {
      s = JSON.parse(await readFile(".data/demo.json", "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      s = { items: seed(), prefs: defaults };
    }
    const value = fn(s);
    await writeFile(".data/demo.tmp", JSON.stringify(s), { mode: 0o600 });
    await rename(".data/demo.tmp", ".data/demo.json");
    return value;
  });
  queue = task.then(
    () => {},
    () => {},
  );
  return task;
}
export async function POST(req: NextRequest) {
  const plain = req.nextUrl.searchParams.get("reply") === "text";
  const response = await handle(req, plain);
  if (!plain) return response;
  const result = await response.json();
  if (result.error === "Duplicate link")
    return new Response("Already saved to ReelRecall ✓");
  if (result.error)
    return new Response(
      response.status === 401
        ? "ReelRecall needs a new Shortcut key."
        : "Couldn’t save. Share an Instagram reel or post link.",
    );
  return new Response(
    result.category === "Recipes"
      ? "Saved to ReelRecall ✓" +
          (result.title === "Untitled reel" ? "" : " " + result.title) +
          (result.details?.ingredients && result.details?.steps
            ? " · Review recipe"
            : " · Recipe incomplete")
      : "Saved to ReelRecall ✓" +
          (result.notes ? "" : " Open Edit to add a caption or screenshot."),
  );
}
async function handle(req: NextRequest, plain: boolean) {
  try {
    const url = env.NEXT_PUBLIC_SUPABASE_URL;
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
    const shortcut =
      !!token &&
      token.length >= 32 &&
      (env.SHORTCUT_SECRET_SHA256
        ? /^[a-f0-9]{64}$/i.test(env.SHORTCUT_SECRET_SHA256) &&
          timingSafeEqual(
            createHash("sha256").update(token).digest(),
            Buffer.from(env.SHORTCUT_SECRET_SHA256, "hex"),
          )
        : token === env.SHORTCUT_SECRET);
    if (plain && !shortcut) return error("Unauthorized", 401);
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      (!shortcut &&
        req.headers.get("origin") !==
          req.nextUrl.protocol + "//" + req.headers.get("host"))
    )
      return error("Unauthorized", 401);
    if (
      !url &&
      (env.VERCEL ||
        env.SUPABASE_SERVICE_ROLE_KEY ||
        !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(
          req.headers.get("host") || "",
        ))
    )
      return error("Demo is local only", 403);
    const db = url
      ? createClient(url, env.SUPABASE_SERVICE_ROLE_KEY!, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;
    const user = db
      ? shortcut
        ? env.SHORTCUT_USER_ID
        : token
          ? (await db.auth.getUser(token)).data.user?.id
          : null
      : "demo";
    if (!user) return error("Sign in again", 401);
    limit(user, 180);
    if (Number(req.headers.get("content-length")) > 100000)
      return error("Request too large", 413);
    const reader = req.body?.getReader();
    if (!reader) return error("Missing body");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 100000) {
        await reader.cancel();
        return error("Request too large", 413);
      }
      chunks.push(part.value);
    }
    const b = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!b || typeof b !== "object") return error("Invalid request");
    const op = shortcut ? "save" : b.op;
    const ok = NextResponse.json.bind(NextResponse);
    if (op === "list") {
      if (!db) return ok(await local((s) => s));
      const { data, error: e } = await db
        .from("user_preferences")
        .select("body")
        .eq("user_id", user)
        .maybeSingle();
      if (e) throw e;
      const items: Item[] = [];
      for (;;) {
        const page = await db
          .from("content_items")
          .select("body")
          .eq("user_id", user)
          .order("id")
          .range(items.length, items.length + 499);
        if (page.error) throw page.error;
        items.push(...page.data.map((x) => x.body));
        if (page.data.length < 500) break;
      }
      return ok({ items, prefs: data?.body || defaults });
    }
    if (op === "prefs") {
      const prefs = preferences.parse(b.prefs);
      if (db)
        await db
          .from("user_preferences")
          .upsert({ user_id: user, body: prefs })
          .throwOnError();
      else await local((s) => (s.prefs = prefs));
      return ok(prefs);
    }
    if (op === "erase") {
      if (db) {
        const r = await db.auth.admin.deleteUser(user);
        if (r.error) throw r.error;
      } else
        await local((s) => {
          s.items = [];
          s.prefs = defaults;
        });
      return ok(true);
    }
    if (op === "import") {
      const links = z.array(link).min(1).max(40).parse(b.links);
      const batch = links.map((url) => ({
        ...create({ url }, user),
        provenance: "Import",
      }));
      if (db) {
        const r = await db
          .from("content_items")
          .upsert(
            batch.map((body) => ({ body, id: body.id, user_id: user })),
            { onConflict: "user_id,canonical", ignoreDuplicates: true },
          )
          .select("body")
          .throwOnError();
        return ok(r.data.map((x) => x.body));
      }
      return ok(
        await local((s) => {
          const seen = new Set(s.items.map((x) => x.canonical));
          const added = batch.filter((x) => {
            if (seen.has(x.canonical)) return false;
            seen.add(x.canonical);
            return true;
          });
          s.items.unshift(...added);
          return added;
        }),
      );
    }
    const id = op === "save" ? null : z.uuid().parse(b.id);
    if (op === "delete") {
      if (db)
        await db
          .from("content_items")
          .delete()
          .eq("user_id", user)
          .eq("id", id!)
          .throwOnError();
      else await local((s) => (s.items = s.items.filter((i) => i.id !== id)));
      return ok(true);
    }
    const old: Item | undefined = !id
      ? undefined
      : db
        ? (
            await db
              .from("content_items")
              .select("body")
              .eq("user_id", user)
              .eq("id", id)
              .single()
              .throwOnError()
          ).data?.body
        : await local((s) => s.items.find((i) => i.id === id));
    if (id && !old) throw Error("Item unavailable");
    let item: Item;
    if (op === "process" && old) {
      limit(user + "ai", 8);
      if (!db || !env.OPENAI_API_KEY || !old.notes.trim())
        throw Error("AI unavailable");
      try {
        const data = await new GenericProcessor(openAI).process(old.notes);
        item = {
          ...old,
          ...data,
          title: data.title || old.title,
          modified: Date.now(),
          processing: "AI · review",
        };
      } catch {
        item = { ...old, modified: Date.now(), processing: "Failed" };
      }
    } else if (op === "edit" && old) {
      const updated = create(input.parse({ ...old, ...b.data }), user);
      item = {
        ...old,
        ...updated,
        id: old.id,
        created: old.created,
        photo: old.photo,
        provenance: old.provenance,
      };
    } else if (op === "save") {
      const shared = shortcut ? sharedInput(b.url) : null;
      const data = shared
        ? {
            ...b,
            url: shared.url,
            notes: [shared.notes, b.caption, b.notes]
              .filter((t) => typeof t === "string" && t.trim())
              .join("\n")
              .slice(0, 8000),
          }
        : b.data;
      item = create(
        { ...data, processing: data.title ? "Manual" : "Needs review" },
        user,
      );
      item.provenance = shortcut
        ? "Shortcut"
        : b.imported
          ? "Import"
          : "Manual";
    } else return error("Unsupported action");
    if (op === "save" || (op === "edit" && old && old.notes !== item.notes))
      item = extract(item);
    if (db) {
      const table = db.from("content_items");
      const result = old
        ? await table
            .update({ body: item })
            .eq("user_id", user)
            .eq("id", id!)
            .eq("body->>modified", String(old.modified))
            .select("id")
            .single()
        : await table.insert({ body: item, user_id: user, id: item.id });
      const duplicate = result.error?.code === "23505";
      if (shortcut && (duplicate || !result.error)) {
        // Persist first. On re-share only retry untouched, blank Shortcut captures.
        if (duplicate) {
          const previous = await table
            .select("body")
            .eq("user_id", user)
            .eq("canonical", item.canonical)
            .maybeSingle();
          const row = previous.data?.body as Item | undefined;
          if (
            !row ||
            row.provenance !== "Shortcut" ||
            row.status !== "Saved" ||
            row.title !== "Untitled reel" ||
            row.notes ||
            row.category !== "Other" ||
            row.modified !== row.created
          )
            throw Error("Duplicate link");
          item = row;
        }
        try {
          limit(user + "preview", 12);
          const next = await enrich(item);
          if (next !== item) {
            next.modified = Date.now();
            const saved = await table
              .update({ body: next })
              .eq("user_id", user)
              .eq("id", item.id)
              .eq("body->>modified", String(item.modified))
              .select("id")
              .single();
            if (!saved.error) return ok(next);
          }
        } catch {
          /* The initial link remains usable when enrichment is unavailable. */
        }
      }
      if (duplicate) throw Error("Duplicate link");
      if (result.error) throw result.error;
    } else
      await local((s) => {
        if (
          s.items.some(
            (i) => i.canonical === item.canonical && i.id !== item.id,
          )
        )
          throw Error("Duplicate link");
        if (old && !s.items.some((i) => i.id === item.id))
          throw Error("Item unavailable");
        s.items = [item, ...s.items.filter((i) => i.id !== item.id)];
      });
    return ok(item);
  } catch (e) {
    return error(
      e instanceof z.ZodError
        ? "Check your link and field lengths"
        : e instanceof Error && allowed.includes(e.message)
          ? e.message
          : "Request failed. Check server configuration and retry.",
    );
  }
}
