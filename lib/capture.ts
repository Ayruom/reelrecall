import { link, type Item } from "./core";

// Only parse text explicitly supplied by the sender. Never follow embedded links.
export function sharedInput(value: unknown) {
  if (typeof value !== "string" || value.length > 12000)
    return { url: "", notes: "" };
  const urls = value.match(/https:\/\/[^\s<>"']+/gi) || [];
  const url =
    urls
      .map((x) => x.replace(/[).,;!]+$/, ""))
      .find((x) => link.safeParse(x).success) || "";
  return {
    url,
    notes: value
      .replace(/https?:\/\/\S+/gi, "")
      .trim()
      .slice(0, 8000),
  };
}
const headings =
  /^(ingredients?|what you(?:'|’)ll need|method|instructions?|directions?|steps?|preparation|how to (?:make|prepare)(?: it)?)\s*(?:[:–—-]\s*|$)/i;
const action =
  /^(?:add|mix|stir|combine|heat|preheat|chop|slice|wash|soak|drain|whisk|beat|pour|cook|bake|grill|boil|simmer|fry|sauté|saute|spread|place|blend|roast|serve|garnish|transfer|fold|knead|season|top|toast|melt|cut|crack|peel|cover|let|roll|refrigerate)\b/i;
const amount =
  /^(?:\d+[\d./]*|[½⅓¼¾⅔⅛])\s*(?:(?:g|kg|ml|l|tsp|tbsp|cups?|teaspoons?|tablespoons?|oz|cloves?|slices?)\b|[a-z])/i;
const clean = (x: string) =>
  x
    .trim()
    .replace(/^[\s•●▪️*–—-]+/u, "")
    .replace(/^(?:step\s*)?\d+[.)：:]\s+/i, "")
    .trim();
export function recipeText(text: string) {
  const lines = text
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\r/g, "\n")
    .replace(
      /\s+(?=(?:ingredients?|method|instructions?|steps?|directions?|preparation)\s*:)/gi,
      "\n",
    )
    .split(/\n|[•▪●]/)
    .map(clean)
    .filter(Boolean);
  const ingredients: string[] = [],
    steps: string[] = [];
  let mode = "",
    heading = false,
    title = "";
  for (const raw of lines) {
    let line = raw.replace(/^[^\p{L}\p{N}#@]+/u, "").trim();
    if (
      !line ||
      /^(?:#|@|follow\b|save this\b|like and|credits?:|nutrition|notes?:|tips?:|calories|servings?:|prep time|cook time)/i.test(
        line,
      )
    ) {
      mode = "";
      continue;
    }
    const h = line.match(headings);
    if (h) {
      heading = true;
      mode = /^(ing|what)/i.test(h[1]) ? "ingredients" : "steps";
      line = line.slice(h[0].length).trim();
      if (!line) continue;
    }
    if (action.test(line)) mode = "steps";
    else if (!mode && amount.test(line)) mode = "ingredients";
    if (mode === "ingredients")
      ingredients.push(
        ...line
          .split(
            /;|,\s+(?=\d|[½⅓¼¾⅔⅛])|,\s+(?!finely|chopped|diced|sliced|optional|to taste|divided|minced|peeled)/i,
          )
          .map(clean)
          .filter(Boolean),
      );
    else if (mode === "steps")
      steps.push(
        ...line
          .split(/;\s*|\s+(?=\d+[.)]\s+)|(?<=\.)\s+(?=[A-Z])/)
          .map(clean)
          .filter(Boolean),
      );
    else if (!title && line.length <= 160 && !/^reel (from|by) /i.test(line))
      title = line
        .replace(/^(?:recipe|dish|title)\s*:\s*/i, "")
        .replace(/\s+#.*$/, "")
        .replace(/\s+(?:recipe(?: asmr)?|asmr)$/i, "")
        .trim();
  }
  const isRecipe =
    heading ||
    !!(ingredients.length && steps.length) ||
    /\b(?:recipe|biryani|garlic bread|pancakes?|pasta|curry|masala|omelette|paratha|chutney|dosa|smoothie)\b/i.test(
      text,
    );
  if (!isRecipe) return null;
  return {
    title,
    ingredients: ingredients.join("\n") || null,
    steps: steps.join("\n") || null,
  };
}
export function extract(item: Item): Item {
  if (!["Recipes", "Other"].includes(item.category)) return item;
  const parsed = recipeText(item.notes);
  if (!parsed) return item;
  const details = { ...item.details };
  if (
    !details.ingredients &&
    parsed.ingredients &&
    parsed.ingredients.length <= 5000
  )
    details.ingredients = parsed.ingredients;
  if (!details.steps && parsed.steps && parsed.steps.length <= 8000)
    details.steps = parsed.steps;
  return {
    ...item,
    category: "Recipes",
    title:
      item.title === "Untitled reel" && parsed.title
        ? parsed.title
        : item.title,
    processing: "Needs review",
    details,
  };
}
