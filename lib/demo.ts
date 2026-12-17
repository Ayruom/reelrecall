import { create, Item } from "./core";
const dishes = [
  "Tomato basil pizza|6|pizza dough,mozzarella,tomatoes,basil|Stretch the dough. Top with cheese and tomatoes. Bake at 230°C until crisp and finish with basil.",
  "Berry pancakes|8|1 cup flour,1 egg,1 cup milk,berries,1 tsp baking powder|Whisk the batter. Ladle onto a hot skillet and flip when bubbly. Top with berries.",
  "Rainbow quinoa bowl|2|cooked quinoa,cabbage,avocado,lemon|Shred cabbage. Layer over quinoa with avocado and squeeze lemon on top.",
  "Iced vanilla latte|3|espresso,milk,vanilla,ice|Fill a glass with ice. Pour milk over ice and stir in espresso and vanilla.",
  "Salmon rice bowl|7|cooked salmon,rice,cucumber|Steam rice. Flake salmon over rice and add cucumber slices.",
  "Skillet fried rice|9|rice,eggs,peas|Scramble eggs until set. Stir fry with cooked rice and peas until piping hot.",
  "Citrus garden salad|10|orange,greens,onion|Slice orange and onion. Toss with greens.",
  "Herbed potato plates|11|potatoes,parsley,olive oil|Cube potatoes. Roast with oil at 210°C until tender and scatter parsley.",
  "Chili egg ramen|12|noodles,stock,boiled egg,chili|Simmer noodles in stock until tender. Top with halved egg and chili.",
  "Caramel doughnuts|13|plain doughnuts,caramel|Warm caramel gently. Dip doughnuts and leave to set.",
  "Sunrise avocado toast|14|bread,avocado,egg|Toast bread and mash avocado on top. Fry egg until set and layer on toast.",
  "Peanut noodles|15|noodles,peanut butter,lime|Boil noodles and reserve cooking water. Loosen peanut butter with water and lime and toss.",
  "Market breakfast plate|16|toast,greens,avocado|Toast bread. Arrange greens and avocado alongside.",
  "Mushroom flatbread|17|flatbread,mushrooms,cheese|Sauté sliced mushrooms. Top flatbread with mushrooms and cheese and grill until melted.",
  "Garlic chicken skewers|18|chicken,garlic,oil|Coat chicken cubes with garlic and oil. Thread onto skewers and grill to 74°C inside.",
  "Sesame noodle soup|19|sesame oil,noodles,broth|Boil noodles in broth until soft. Finish with sesame oil.",
  "Chopped summer salad|20|tomato,cucumber,lemon|Dice vegetables. Dress with lemon juice.",
  "Cinnamon coffee|21|coffee,milk,cinnamon|Brew coffee. Froth milk and sprinkle cinnamon on top.",
  "Sourdough crostini|22|sourdough,olive oil,garlic|Brush slices with oil. Toast and rub with garlic.",
  "Basil pesto pasta|1|200 g penne,3 tbsp basil pesto,1 cup cherry tomatoes,2 tbsp Parmesan,Fresh basil|Boil penne in salted water until al dente. Reserve a splash of water and drain. Toss with pesto and halved tomatoes off the heat. Finish with Parmesan and basil.",
];
export function seed() {
  const items: Item[] = dishes.map((s, k) => {
    const [title, photo, ingredients, steps] = s.split("|");
    return {
      ...create(
        {
          url: "https://www.instagram.com/reel/Demo" + k + "/",
          title,
          category: "Recipes",
          creator: "@tablefor_two",
          summary:
            k === 19
              ? "Fresh basil, juicy cherry tomatoes and a silky pesto sauce. An easy dinner for two."
              : null,
          collection: k % 2 ? "Weeknight favorites" : "Kitchen ideas",
          processing: "Demo · simulated",
          status: k >= 12 && k < 18 ? "Completed" : "Saved",
          tags: [k === 19 ? "Vegetarian" : "Homemade"],
          details: {
            ingredients: ingredients.replaceAll(",", "\n"),
            steps: steps.split(". ").join(".\n"),
            prep: "5",
            cook: k === 19 ? "15" : String(10 + k),
            servings: "2",
            meal: k % 2 ? "Dinner" : "Breakfast",
            cuisine: k === 19 ? "Italian" : null,
          },
        },
        "demo",
      ),
      photo: +photo,
      created: Date.now() - (k === 19 ? 32 : k + 1) * 86400000,
      provenance: "Demo",
    };
  });
  for (const [category, title, photo] of [
    ["Travel", "A weekend in the Dolomites", 4],
    ["Restaurants", "Coffee spots in Milan", 21],
    ["Fitness", "Morning mobility routine", 0],
    ["Education", "Italian in ten minutes", 0],
  ] as const)
    items.push({
      ...create(
        {
          category,
          title,
          url: "https://www.instagram.com/reel/Demo" + category + "/",
          processing: photo ? "Demo · simulated" : "Needs review",
        },
        "demo",
      ),
      created: Date.now() - (photo === 4 ? 1.5 : 10) * 86400000,
      photo,
      provenance: "Demo",
    });
  return items;
}
