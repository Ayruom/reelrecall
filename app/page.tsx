"use client";
import { useState, useEffect, useRef } from "react";
import { createClient, Session } from "@supabase/supabase-js";
import {
  House,
  Bookmark,
  Upload,
  Plus,
  ArrowRight,
  Clock3,
  CheckCircle2,
  Sun,
  Settings,
  LayoutGrid,
  List,
  X,
  ChefHat,
  Leaf,
  AlarmClock,
  ChevronRight,
  ChevronLeft,
  Bell,
  Trash2,
  Pencil,
  ExternalLink,
} from "lucide-react";
import {
  categories,
  fields,
  defaults,
  Item,
  Pref,
  Draft,
  ranked,
  preview,
  nextReminder,
  matches,
} from "../lib/core";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const auth = url
  ? createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  : null;
const labels = {
  ingredients: "Ingredients with amounts, one per line",
  steps: "Instructions, one per line",
  prep: "Prep (min)",
  cook: "Cook (min)",
  meal: "Meal",
  diet: "Dietary tags",
  servings: "Servings",
  cuisine: "Cuisine",
};
function Info({ item: i }: { item: Item }) {
  const mins = Number(i.details.prep) + Number(i.details.cook);
  return (
    <span className="meta">
      {!!mins && (
        <>
          <Clock3 />
          {mins} min
        </>
      )}
      {i.details.cuisine && (
        <>
          <ChefHat />
          {i.details.cuisine}
        </>
      )}
      {i.tags[0] && (
        <>
          <Leaf />
          {i.tags[0]}
        </>
      )}
    </span>
  );
}
function Form({
  item,
  submit,
}: {
  item?: Item;
  submit: (data: Draft, ai: boolean) => void;
}) {
  const [notes, setNotes] = useState(item?.notes || "");
  const [reading, read] = useState(false);
  const [notice, report] = useState("");
  const [cat, set] = useState<string>(item?.category || "Other");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (reading || notes.length > 8000) return;
        const f = new FormData(e.currentTarget),
          v = (k: string) => String(f.get(k) || "").trim();
        submit(
          {
            url: v("url"),
            title: v("title"),
            category: cat as Item["category"],
            notes: v("notes"),
            collection: v("collection"),
            creator: v("creator"),
            summary: v("summary"),
            tags: v("tags")
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean),
            details:
              cat === "Recipes"
                ? Object.fromEntries(fields.map((k) => [k, v(k) || null]))
                : {},
            processing: v("title") ? "Manual" : "Needs review",
          },
          !!f.get("ai"),
        );
      }}
    >
      <h2>{item ? "Edit save" : "Save a reel"}</h2>
      <label>
        Instagram link
        <input
          autoFocus
          type="url"
          required
          name="url"
          defaultValue={item?.url}
          placeholder="https://www.instagram.com/reel/…"
        />
      </label>
      <label>
        Caption or notes
        <textarea
          name="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={8000}
          placeholder="Paste the recipe caption here"
        />
      </label>
      <details>
        <summary>Read recipe from screenshots</summary>
        <p>
          Choose cropped English captions in recipe order. Images stay on this
          device. Check the text before saving.
        </p>
        <label>
          Caption images
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            disabled={reading}
            onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              if (!files.length) return;
              if (files.length > 5 || files.some((f) => f.size > 12000000)) {
                report("Choose up to five images under 12 MB each.");
                return;
              }
              read(true);
              report("Loading text recognition…");
              try {
                const { createWorker } = await import("tesseract.js");
                const root = location.origin + "/ocr";
                const worker = await createWorker("eng", 1, {
                  workerPath: root + "/worker.min.js",
                  corePath: root + "/tesseract-core-lstm.wasm.js",
                  langPath: root,
                });
                try {
                  let result = "";
                  for (const [k, file] of files.entries()) {
                    report(
                      "Reading image " + (k + 1) + " of " + files.length + "…",
                    );
                    result += (await worker.recognize(file)).data.text + "\n";
                  }
                  if (!result.trim()) throw Error();
                  setNotes((old) => (old + "\n" + result).trim());
                  report(
                    "Text added to the caption. Check quantities and units.",
                  );
                } finally {
                  await worker.terminate();
                }
              } catch {
                report(
                  "Couldn’t read the image. Try a clearer crop or paste the caption.",
                );
              } finally {
                read(false);
              }
            }}
          />
        </label>
        <div role="status">{notice}</div>
      </details>
      <p>
        Saving fills missing recipe fields from your caption. Check any
        extracted details before cooking.
      </p>
      {notes.length > 8000 && (
        <p role="alert">Shorten the caption to 8,000 characters.</p>
      )}
      <label>
        Title
        <input name="title" defaultValue={item?.title} />
      </label>
      <label>
        Category
        <select value={cat} onChange={(e) => set(e.target.value)}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Collection
        <input
          list="collections"
          name="collection"
          placeholder="Choose or create a collection"
          defaultValue={item?.collection}
        />
      </label>
      {auth && (
        <label className="row">
          <input name="ai" type="checkbox" />
          Send notes to OpenAI to replace descriptive fields after saving
        </label>
      )}
      <details open={!!item || cat === "Recipes"}>
        <summary>More details</summary>
        <label>
          Creator
          <input name="creator" defaultValue={item?.creator || ""} />
        </label>
        <label>
          Summary
          <textarea name="summary" defaultValue={item?.summary || ""} />
        </label>
        <label>
          Tags (comma separated)
          <input name="tags" defaultValue={item?.tags.join(", ")} />
        </label>
        {cat === "Recipes" &&
          fields.map((k) => (
            <label key={k}>
              {labels[k]}
              {["ingredients", "steps"].includes(k) ? (
                <textarea name={k} defaultValue={item?.details[k] || ""} />
              ) : (
                <input name={k} defaultValue={item?.details[k] || ""} />
              )}
            </label>
          ))}
      </details>
      <button className="primary" disabled={reading || notes.length > 8000}>
        {item ? "Save changes" : "Save to library"}
      </button>
    </form>
  );
}
function Importer({
  items,
  save,
}: {
  items: Item[];
  save: (links: string[]) => Promise<string>;
}) {
  const [data, set] = useState<ReturnType<typeof preview>>(),
    [selected, pick] = useState<string[]>([]),
    [msg, say] = useState("");
  return (
    <>
      <h1>Import saves</h1>
      <p>
        Choose the saved media JSON file from your Instagram export. Up to 5 MB
        and 5,000 entries.
      </p>
      <label>
        Saved media JSON
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            set(undefined);
            say("");
            if (!file) return;
            try {
              if (file.size > 5000000) throw Error();
              const d = preview(JSON.parse(await file.text()), items);
              set(d);
              pick(d.links);
            } catch {
              say(
                "Unsupported file. Expected saved_saved_media JSON within the size limits.",
              );
            }
          }}
        />
      </label>
      <p role="status">{msg}</p>
      {data && (
        <>
          <p>
            {data.links.length} new · {data.duplicates} duplicates ·{" "}
            {data.invalid} invalid
          </p>
          <button onClick={() => pick(selected.length ? [] : data.links)}>
            {selected.length ? "Clear selection" : "Select all"}
          </button>
          <button
            className="primary"
            disabled={!selected.length}
            onClick={async () => {
              say(await save(selected));
              set(undefined);
            }}
          >
            Import {selected.length}
          </button>
          {data.links.map((u) => (
            <label className="row" key={u}>
              <input
                type="checkbox"
                checked={selected.includes(u)}
                onChange={(e) =>
                  pick(
                    e.target.checked
                      ? [...selected, u]
                      : selected.filter((x) => x !== u),
                  )
                }
              />
              {u}
            </label>
          ))}
        </>
      )}
    </>
  );
}
export default function Page() {
  const [session, setSession] = useState<Session | null>(null),
    [items, setItems] = useState<Item[]>([]),
    [p, pref] = useState(defaults),
    [page, go] = useState("Home"),
    [modal, show] = useState(""),
    [id, select] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(""),
    [loaded, ready] = useState(false),
    [q, search] = useState(""),
    [cat, filter] = useState("All"),
    [group, collection] = useState(""),
    [status, state] = useState("All"),
    [sort, order] = useState("Newest"),
    [list, layout] = useState(false),
    [index, slide] = useState(0),
    [now, tick] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  async function api(op: string, args: object = {}) {
    const r = await fetch("/api/data", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: "Bearer " + session.access_token } : {}),
      },
      body: JSON.stringify({ op, ...args }),
    });
    const json = await r.json();
    if (!r.ok) throw Error(json.error);
    return json;
  }
  async function run(fn: () => Promise<void>) {
    say("");
    wait("Working…");
    try {
      await fn();
    } catch (e) {
      say(e instanceof Error ? e.message : "Try again");
    } finally {
      wait("");
    }
  }
  useEffect(() => {
    const sub = auth?.auth.onAuthStateChange((_, s) => setSession(s));
    tick(Date.now());
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => {
      sub?.data.subscription.unsubscribe();
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    if (auth && !session) {
      setItems([]);
      ready(false);
      pref(defaults);
      navigate("Home");
      return;
    }
    run(async () => {
      const s = await api("list");
      setItems(s.items);
      pref(s.prefs);
      ready(true);
    });
  }, [session?.user.id]);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (!msg) return;
    const timer = setTimeout(() => say(""), 6000);
    return () => clearTimeout(timer);
  }, [msg]);
  const sorted = [...items].sort((a, b) => b.created - a.created);
  const picks = ranked(items, p, now),
    pick = picks[index % picks.length],
    i = items.find((x) => x.id === id);
  const groups = Array.from(
    new Set(items.map((x) => x.collection).filter(Boolean)),
  );
  const visible = sorted.filter(
    (x) =>
      (matches(x, q) || x.url.toLowerCase().includes(q.toLowerCase())) &&
      (cat === "All" || cat === x.category) &&
      (!group || group === x.collection) &&
      (status === "All" || x.status === status),
  );
  if (sort === "Oldest") visible.reverse();
  if (sort === "Title") visible.sort((a, b) => a.title.localeCompare(b.title));
  function navigate(name: string, c = "All") {
    go(name);
    filter(c);
    state("All");
    search("");
    collection("");
    show("");
    window.scrollTo(0, 0);
  }
  function open(x: Item, rediscovered = false) {
    select(x.id);
    show("detail");
    if (rediscovered)
      run(async () => {
        put(
          await api("edit", {
            id: x.id,
            data: { lastRediscovered: Date.now(), until: 0 },
          }),
        );
      });
  }
  function put(x: Item) {
    setItems((s) => [x, ...s.filter((y) => y.id !== x.id)]);
  }
  function change(x: Item, data: Partial<Item>, message: string) {
    run(async () => {
      put(await api("edit", { id: x.id, data }));
      show("");
      slide(0);
      say(message);
    });
  }
  function later(x: Item, days: number) {
    change(
      x,
      { until: Date.now() + days * 86400000, lastRediscovered: Date.now() },
      days === 7 ? "Dismissed for a week" : "Snoozed for " + days + " day(s)",
    );
  }
  function photo(x: Item) {
    return x.photo ? (
      <img
        src={"/" + x.photo + ".jpg"}
        alt=""
        loading={x === pick ? "eager" : "lazy"}
      />
    ) : (
      <span className="placeholder">
        <Bookmark />
        {x.category}
      </span>
    );
  }
  const message = (
    <div role="status" className={busy || msg ? "toast" : ""}>
      {busy || msg}
    </div>
  );
  const name = session?.user.email?.split("@")[0] || "Mourya";
  const next = nextReminder(p, new Date(now));
  const today = new Date(now);
  const due =
    p.frequency !== "Off" &&
    (p.frequency === "Daily" || today.getDay() === 1) &&
    today.toTimeString().slice(0, 5) >= p.time;
  const cards = (arr: Item[]) =>
    arr.length ? (
      <div className={page === "Library" && list ? "rows" : "cards"}>
        {arr.map((x) => (
          <button key={x.id} onClick={() => open(x)} className="card">
            <span className="thumb">
              {photo(x)}
              <span className="flag">
                {x.status === "Completed" ? (
                  <CheckCircle2 />
                ) : (
                  <Bookmark fill="currentColor" />
                )}
              </span>
            </span>
            <span>
              <small>
                {x.category}
                {x.processing !== "Manual" &&
                x.processing !== "Demo · simulated"
                  ? " · " + x.processing
                  : ""}
                {x.status !== "Saved" ? " · " + x.status : ""}
              </small>
              <strong>{x.title}</strong>
              <Info item={x} />
            </span>
          </button>
        ))}
      </div>
    ) : (
      <p>No saves here yet. Try another filter or save a reel.</p>
    );
  return (
    <div className={p.theme === "Dark" ? "app dark" : "app"}>
      {!modal && message}
      {auth && !session ? (
        <main className="login">
          <h1>ReelRecall</h1>
          <p>Stop saving. Start doing.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                signup =
                  (e.nativeEvent as SubmitEvent).submitter?.textContent ===
                  "Create account";
              run(async () => {
                const credentials = {
                  email: String(f.get("email")),
                  password: String(f.get("password")),
                };
                const r = signup
                  ? await auth.auth.signUp(credentials)
                  : await auth.auth.signInWithPassword(credentials);
                if (r.error) throw r.error;
                if (!r.data.session)
                  say("Check your email to confirm your account.");
              });
            }}
          >
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <label>
              Password
              <input name="password" type="password" required minLength={8} />
            </label>
            <button className="primary">Sign in</button>
            <button>Create account</button>
          </form>
        </main>
      ) : !loaded ? (
        <main>
          {busy ? (
            "Loading your saves…"
          ) : (
            <button onClick={() => location.reload()}>Retry loading</button>
          )}
        </main>
      ) : (
        <>
          <header>
            <div className="wrap bar">
              <button className="brand" onClick={() => navigate("Home")}>
                <img src="/icon.png" alt="" />
                ReelRecall
              </button>
              <nav>
                {["Home", "Library", "Import", "Settings"].map((n, k) => {
                  const Icon = [House, Bookmark, Upload, Settings][k];
                  return (
                    <button
                      key={n}
                      aria-current={page === n ? "page" : undefined}
                      onClick={() => navigate(n)}
                    >
                      <Icon />
                      {n}
                    </button>
                  );
                })}
              </nav>
              <div className="row">
                <button
                  className="mobileBell"
                  aria-label="Reminders"
                  onClick={() => show("reminders")}
                >
                  <Bell />
                </button>
                <button className="primary" onClick={() => show("add")}>
                  <Plus />
                  Save reel
                </button>
                <button
                  className="avatar"
                  aria-label="Profile"
                  onClick={() => navigate("Settings")}
                >
                  {name[0].toUpperCase()}
                </button>
              </div>
            </div>
          </header>
          <main className="wrap">
            <datalist id="collections">
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </datalist>
            {page === "Home" && (
              <>
                <div className="between greeting">
                  <div>
                    <h1>
                      Good{" "}
                      {today.getHours() < 12
                        ? "morning"
                        : today.getHours() < 17
                          ? "afternoon"
                          : "evening"}
                      , {name}
                    </h1>
                    <div className="stats">
                      <Bookmark />
                      {items.length} saved <CheckCircle2 />
                      {
                        items.filter((x) => x.status === "Completed").length
                      }{" "}
                      completed {!auth && <small>Demo mode</small>}
                    </div>
                  </div>
                  <button
                    className="round"
                    aria-label="Reminders"
                    onClick={() => show("reminders")}
                  >
                    <Bell />
                    {due && pick && <b />}
                  </button>
                </div>
                {pick ? (
                  <section className="feature">
                    <div className="copy">
                      <div className="eyebrow">
                        <Sun />
                        {due ? "Your reminder" : "Today’s rediscovery"}
                      </div>
                      <h2>{pick.title}</h2>
                      <Info item={pick} />
                      <p>
                        {pick.summary ||
                          pick.notes.slice(0, 140) ||
                          "Revisit this " +
                            pick.category.toLowerCase() +
                            " save."}
                      </p>
                      <div className="actions">
                        <button
                          className="primary"
                          onClick={() => open(pick, true)}
                        >
                          View{" "}
                          {pick.category === "Recipes" ? "recipe" : "details"}
                          <ArrowRight />
                        </button>
                        <button
                          onClick={() => {
                            select(pick.id);
                            show("later");
                          }}
                        >
                          <AlarmClock />
                          Later
                        </button>
                      </div>
                    </div>
                    <div className="hero">
                      {photo(pick)}
                      <span className="age">
                        <Bookmark />
                        Saved{" "}
                        {Math.floor((now - pick.created) / 86400000) > 0
                          ? Math.floor((now - pick.created) / 86400000) +
                            " days ago"
                          : "today"}
                      </span>
                      {picks.length > 1 && (
                        <div className="arrows">
                          <button
                            aria-label="Previous pick"
                            onClick={() =>
                              slide((index + picks.length - 1) % picks.length)
                            }
                          >
                            <ChevronLeft />
                          </button>
                          <button
                            aria-label="Next pick"
                            onClick={() => slide(index + 1)}
                          >
                            <ChevronRight />
                          </button>
                        </div>
                      )}
                    </div>
                  </section>
                ) : (
                  <p>
                    No suggestions right now. Save something new or check back
                    later.
                  </p>
                )}
                <div className="between section">
                  <h2>Recently saved</h2>
                  <button onClick={() => navigate("Library")}>
                    View library <ArrowRight />
                  </button>
                </div>
                {cards(sorted.filter((x) => x.status === "Saved").slice(0, 4))}
                <h2 className="section">Browse by category</h2>
                <div className="actions">
                  {categories.map((c) => (
                    <button key={c} onClick={() => navigate("Library", c)}>
                      {c}
                    </button>
                  ))}
                </div>
              </>
            )}
            {page === "Library" && (
              <>
                <div className="between">
                  <h1>Library</h1>
                  <div className="row">
                    <button
                      aria-label="Grid"
                      aria-pressed={!list}
                      onClick={() => layout(false)}
                    >
                      <LayoutGrid />
                    </button>
                    <button
                      aria-label="List"
                      aria-pressed={list}
                      onClick={() => layout(true)}
                    >
                      <List />
                    </button>
                  </div>
                </div>
                <input
                  aria-label="Search library"
                  value={q}
                  placeholder="Search titles, ingredients, notes or tags"
                  onChange={(e) => search(e.target.value)}
                />
                <div className="filters">
                  {(
                    [
                      ["Category", cat, filter, ["All", ...categories]],
                      [
                        "Status",
                        status,
                        state,
                        ["All", "Saved", "Completed", "Archived"],
                      ],
                      ["Collection", group, collection, ["", ...groups]],
                      ["Sort", sort, order, ["Newest", "Oldest", "Title"]],
                    ] as const
                  ).map(([label, value, set, options]) => (
                    <label key={label}>
                      {label}
                      <select
                        aria-label={label}
                        value={value}
                        onChange={(e) => set(e.target.value)}
                      >
                        {options.map((v) => (
                          <option key={v} value={v}>
                            {v || "All collections"}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                {cards(visible)}
              </>
            )}
            {page === "Import" && (
              <Importer
                items={items}
                save={async (links) => {
                  let count = 0;
                  const failed: string[] = [];
                  await run(async () => {
                    for (let j = 0; j < links.length; j += 40) {
                      wait("Importing " + (j + 1) + " of " + links.length);
                      try {
                        const added = await api("import", {
                          links: links.slice(j, j + 40),
                        });
                        setItems((prev) => [...added, ...prev]);
                        count += added.length;
                      } catch (e) {
                        failed.push(
                          "Batch starting at " + (j + 1) + " " + String(e),
                        );
                        break;
                      }
                    }
                  });
                  return (
                    count +
                    " imported · " +
                    (links.length - count) +
                    " skipped or failed. " +
                    failed.slice(0, 3).join(" ")
                  );
                }}
              />
            )}
            {page === "Settings" && (
              <div className="narrow">
                <h1>Settings</h1>
                <p>
                  {session?.user.email ||
                    "Demo mode · Local shared library with illustrative photos and simulated content."}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run(async () => {
                      pref(
                        await api("prefs", {
                          prefs: {
                            ...Object.fromEntries(f),
                            includeCompleted: f.has("includeCompleted"),
                          },
                        }),
                      );
                      say("Preferences saved");
                    });
                  }}
                >
                  {(
                    [
                      ["Theme", "theme", ["Light", "Dark"]],
                      [
                        "Preferred category",
                        "favorite",
                        ["All", ...categories],
                      ],
                      [
                        "In-app reminders",
                        "frequency",
                        ["Daily", "Weekly", "Off"],
                      ],
                    ] as const
                  ).map(([label, k, values]) => (
                    <label key={k}>
                      {label}
                      <select name={k} defaultValue={p[k]}>
                        {values.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <label>
                    Reminder time (weekly on Mondays)
                    <input
                      type="time"
                      name="time"
                      required
                      defaultValue={p.time}
                    />
                  </label>
                  <label>
                    Current interest or ingredient
                    <input name="context" defaultValue={p.context} />
                  </label>
                  <label className="row">
                    <input
                      name="includeCompleted"
                      type="checkbox"
                      defaultChecked={p.includeCompleted}
                    />
                    Suggest completed items
                  </label>
                  <button className="primary">Save preferences</button>
                </form>
                <p>
                  {next
                    ? "Next scheduled reminder " + next.toLocaleString()
                    : "Reminders off"}
                  . In-app only.
                </p>
                <button
                  onClick={() => {
                    const a = document.createElement("a");
                    a.download = "reelrecall.json";
                    a.href = URL.createObjectURL(
                      new Blob([JSON.stringify({ items, preferences: p })], {
                        type: "application/json",
                      }),
                    );
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
                  }}
                >
                  Export data
                </button>
                {auth && (
                  <button onClick={() => auth.auth.signOut()}>Sign out</button>
                )}
                <button
                  className="danger"
                  onClick={() => {
                    if (
                      confirm("Permanently delete all saves and account data?")
                    )
                      run(async () => {
                        await api("erase");
                        await auth?.auth.signOut({ scope: "local" });
                        location.reload();
                      });
                  }}
                >
                  <Trash2 />
                  Delete {auth ? "account" : "demo data"}
                </button>
              </div>
            )}
          </main>
          <dialog
            ref={dialog}
            onCancel={() => show("")}
            aria-label="Save details"
          >
            {modal && message}
            <button
              className="close"
              aria-label="Close"
              onClick={() => show("")}
            >
              <X />
            </button>
            {(modal === "add" || modal === "edit") && (
              <Form
                item={modal === "edit" ? i : undefined}
                submit={(data, ai) =>
                  run(async () => {
                    let x = await api(modal === "edit" ? "edit" : "save", {
                      id,
                      data,
                    });
                    put(x);
                    open(x);
                    say("Saved");
                    if (ai) {
                      wait("Saved. Processing notes…");
                      x = await api("process", { id: x.id });
                      put(x);
                      say(
                        x.processing === "Failed"
                          ? "Saved. AI failed. Edit manually."
                          : "Check AI details before use.",
                      );
                    }
                  })
                }
              />
            )}
            {modal === "reminders" && (
              <>
                <h2>Reminders</h2>
                <p>
                  {next
                    ? "Next scheduled time " + next.toLocaleString()
                    : "In-app reminders off"}
                </p>
                {due && pick && (
                  <button onClick={() => open(pick, true)}>
                    {pick.title}
                    <ChevronRight />
                  </button>
                )}
                {items
                  .filter((x) => x.until > Date.now())
                  .map((x) => (
                    <p key={x.id}>
                      {x.title} · Hidden until{" "}
                      {new Date(x.until).toLocaleString()}
                    </p>
                  ))}
                <button onClick={() => navigate("Settings")}>
                  Reminder settings
                </button>
              </>
            )}
            {modal === "later" && i && (
              <>
                <h2>Remind me later</h2>
                <p>Return this save to suggestions after the selected time.</p>
                <button onClick={() => later(i, 1)}>Tomorrow</button>
                <button onClick={() => later(i, 3)}>In 3 days</button>
                <button onClick={() => later(i, 7)}>Dismiss for a week</button>
              </>
            )}
            {modal === "detail" && i && (
              <article key={i.id}>
                {i.photo > 0 && photo(i)}
                <small>
                  {i.category} · {i.processing}
                </small>
                <h2>{i.title}</h2>
                <Info item={i} />
                <p>
                  {i.creator} {i.collection && " · " + i.collection}
                </p>
                {i.provenance === "Demo" ? (
                  <p>
                    Illustrative photo and sample content. No original reel.
                  </p>
                ) : (
                  <a href={i.url} target="_blank" rel="noreferrer">
                    Original Instagram post <ExternalLink />
                  </a>
                )}
                <p>{i.summary}</p>
                <div className="actions">
                  <button
                    className="primary"
                    onClick={() =>
                      change(
                        i,
                        {
                          status:
                            i.status === "Completed" ? "Saved" : "Completed",
                        },
                        "Status updated",
                      )
                    }
                  >
                    <CheckCircle2 />
                    {i.status === "Completed"
                      ? "Reopen"
                      : i.category === "Recipes"
                        ? "Mark as cooked"
                        : "Mark complete"}
                  </button>
                  <button onClick={() => show("later")}>
                    <AlarmClock />
                    Remind me later
                  </button>
                </div>
                {i.category === "Recipes" && (
                  <>
                    <p>
                      Prep {i.details.prep || "—"} min · Cook{" "}
                      {i.details.cook || "—"} min · Serves{" "}
                      {i.details.servings || "—"}
                      <br />
                      {i.details.meal} {i.details.diet}
                    </p>
                    <h3>Ingredients</h3>
                    {i.details.ingredients?.split("\n").map((s, k) => (
                      <label className="row" key={k}>
                        <input type="checkbox" />
                        {s}
                      </label>
                    )) || "No ingredients supplied"}
                    <h3>Instructions</h3>
                    <ol>
                      {i.details.steps
                        ?.split("\n")
                        .map((s, k) => <li key={k}>{s}</li>) ||
                        "No instructions supplied"}
                    </ol>
                  </>
                )}
                <h3>Notes</h3>
                <p>{i.notes || "No notes yet"}</p>
                <p>{i.tags.join(" · ")}</p>
                <button onClick={() => show("edit")}>
                  <Pencil />
                  Edit
                </button>
                <button
                  onClick={() =>
                    change(
                      i,
                      {
                        status: i.status === "Archived" ? "Saved" : "Archived",
                      },
                      "Library updated",
                    )
                  }
                >
                  {i.status === "Archived" ? "Restore" : "Archive"}
                </button>
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm("Delete this save?"))
                      run(async () => {
                        await api("delete", { id });
                        setItems(items.filter((x) => x.id !== id));
                        show("");
                        say("Deleted");
                      });
                  }}
                >
                  <Trash2 />
                  Delete
                </button>
              </article>
            )}
          </dialog>
        </>
      )}
    </div>
  );
}
