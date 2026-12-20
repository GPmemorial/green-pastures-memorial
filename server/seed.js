import { get, giftCount, id, memorialCount, run } from "./db.js";

const samples = [
  {
    horseName: "Willow",
    barnName: "Willowbrook Farm",
    birthYear: "2006",
    passingYear: "2024",
    tribute:
      "Willow met every morning at the stall door with a soft nicker, as if the day could not begin until she had been greeted. She carried children gently around the ring and stood quietly while her mane was braided with daisies.",
    portraitSeed: 11,
    location: "barn",
    slotIndex: 0,
    doorStyle: "classic-oak",
    goldenGlow: 1,
    notes: [
      ["Hannah", "I still listen for that nicker. Thank you for being so kind to her."],
      ["The Tuesday lesson kids", "Willow, you were the gentlest teacher."],
    ],
    tributes: { lantern: 7, carrot: 3, apple: 2, wildflower: 4 },
  },
  {
    horseName: "Copper",
    barnName: "Red Cedar Stables",
    birthYear: "2004",
    passingYear: "2023",
    tribute:
      "Copper loved a long rein and a slow ride home at dusk. His coat caught the last light like a new penny, and he always saved one carrot for the barn cat.",
    portraitSeed: 22,
    location: "barn",
    slotIndex: 1,
    doorStyle: "dark-walnut",
    goldenGlow: 0,
    notes: [["Maren", "Rest easy, old friend. The evening rides are quieter without you."]],
    tributes: { lantern: 5, carrot: 4, apple: 1, wildflower: 2 },
  },
  {
    horseName: "Juniper",
    barnName: "North Field",
    birthYear: "2010",
    passingYear: "2025",
    tribute:
      "Juniper knew the pasture gate by heart. She would wait there at feeding time, ears forward, watching the lane until someone came with a bucket and a kind word.",
    portraitSeed: 33,
    location: "barn",
    slotIndex: 2,
    doorStyle: "weathered-barnwood",
    goldenGlow: 0,
    notes: [
      ["Eli", "Left the gate unlatched in my heart. Miss you, Juniper."],
      ["Priya", "Your stall still feels like the warmest place in the barn."],
    ],
    tributes: { lantern: 6, carrot: 2, apple: 3, wildflower: 3 },
  },
  {
    horseName: "Maple",
    barnName: "Hearthstone Barn",
    birthYear: "2001",
    passingYear: "2022",
    tribute:
      "Maple taught three generations to sit tall and breathe. She forgave every crooked lead and never once hurried a nervous rider.",
    portraitSeed: 44,
    location: "barn",
    slotIndex: 3,
    doorStyle: "white-trim",
    goldenGlow: 1,
    notes: [["Claire", "You made the barn feel like home. Love you always."]],
    tributes: { lantern: 9, carrot: 2, apple: 2, wildflower: 5 },
  },
  {
    horseName: "Atlas",
    barnName: "Riverbend",
    birthYear: "2012",
    passingYear: "2026",
    tribute:
      "Atlas was steady on the trail and silly in the wash stall. He leaned into every scratch behind the ear and remembered every person who brought apples in autumn.",
    portraitSeed: 55,
    location: "barn",
    slotIndex: 5,
    doorStyle: "classic-oak",
    goldenGlow: 0,
    notes: [["Jonah", "The river trail is not the same. Thank you for every mile."]],
    tributes: { lantern: 4, carrot: 1, apple: 4, wildflower: 1 },
  },
  {
    horseName: "Clover",
    barnName: "Meadowlark",
    birthYear: "2008",
    passingYear: "2024",
    tribute:
      "Clover preferred the open pasture to any stall. She grazed with her friends until the lanterns were lit, then walked herself home along the fence line.",
    portraitSeed: 66,
    location: "paddock",
    slotIndex: 0,
    doorStyle: "weathered-barnwood",
    goldenGlow: 0,
    notes: [
      ["Sam", "Saved you a handful of clover, sweet girl."],
      ["Anonymous", "I never met you, but your story made me stay a while."],
    ],
    tributes: { lantern: 5, carrot: 2, apple: 1, wildflower: 6 },
  },
  {
    horseName: "Solstice",
    barnName: "Golden Hour Farm",
    birthYear: "2005",
    passingYear: "2021",
    tribute:
      "Solstice shone brightest at the end of the day. She stood on the rise above the paddock and watched the sky change, as if she already knew the way home.",
    portraitSeed: 77,
    location: "paddock",
    slotIndex: 1,
    doorStyle: "dark-walnut",
    goldenGlow: 1,
    notes: [["Lila", "Every golden evening still belongs to you."]],
    tributes: { lantern: 8, carrot: 1, apple: 2, wildflower: 3 },
  },
  {
    horseName: "Bramble",
    barnName: "Foxglove Paddock",
    birthYear: "2013",
    passingYear: "2025",
    tribute:
      "Bramble was small, opinionated, and deeply loved. He stole hats, opened latches, and followed his person from gate to gate as if the whole pasture were a conversation.",
    portraitSeed: 88,
    location: "paddock",
    slotIndex: 3,
    doorStyle: "white-trim",
    goldenGlow: 0,
    notes: [["Nell", "The latch is still yours, little troublemaker."]],
    tributes: { lantern: 3, carrot: 3, apple: 2, wildflower: 2 },
  },
];

export async function seedIfEmpty() {
  if ((await memorialCount()) > 0) return;

  const base = Date.now() - 1000 * 60 * 60 * 24 * 20;

  for (const [index, sample] of samples.entries()) {
    const memorialId = id("horse");
    const created = new Date(base + index * 1000 * 60 * 60 * 18).toISOString();
    await run(
      `INSERT INTO memorials (
        id, horse_name, barn_name, birth_year, passing_year, tribute, photo_path,
        portrait_seed, location, slot_index, door_style, golden_glow, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
      [
        memorialId,
        sample.horseName,
        sample.barnName,
        sample.birthYear,
        sample.passingYear,
        sample.tribute,
        sample.portraitSeed,
        sample.location,
        sample.slotIndex,
        sample.doorStyle,
        sample.goldenGlow,
        created,
      ]
    );

    let t = 0;
    for (const [kind, count] of Object.entries(sample.tributes)) {
      for (let i = 0; i < count; i += 1) {
        await run(`INSERT INTO tributes (id, memorial_id, kind, created_at) VALUES (?, ?, ?, ?)`, [
          id("trib"),
          memorialId,
          kind,
          new Date(base + index * 3600000 + t * 60000).toISOString(),
        ]);
        t += 1;
      }
    }

    for (const [noteIndex, note] of sample.notes.entries()) {
      await run(
        `INSERT INTO guestbook (id, memorial_id, display_name, message, created_at) VALUES (?, ?, ?, ?, ?)`,
        [
          id("note"),
          memorialId,
          note[0],
          note[1],
          new Date(base + index * 3600000 + noteIndex * 7200000).toISOString(),
        ]
      );
    }
  }

  await seedGiftsIfEmpty();
}

const SAMPLE_GIFTS = [
  ["Willow", "blue-ribbon", "Hannah", 199],
  ["Willow", "hay-bale", "The Tuesday lesson kids", 249],
  ["Copper", "cowboy-hat", "Maren", 299],
  ["Maple", "leather-halter", "Claire", 449],
  ["Maple", "treat-ball", "Claire", 249],
  ["Maple", "lead-rope", "Jonah", 299],
  ["Clover", "rope-halter", "Sam", 299],
  ["Clover", "treat-basket", "Sam", 349],
  ["Solstice", "grand-champion", "Lila", 399],
  ["Bramble", "sugar-cubes", "Nell", 199],
];

export async function seedGiftsIfEmpty() {
  if ((await giftCount()) > 0) return;
  const base = Date.now() - 1000 * 60 * 60 * 24 * 8;
  for (const [index, gift] of SAMPLE_GIFTS.entries()) {
    const memorial = await get(`SELECT id FROM memorials WHERE horse_name = ?`, [gift[0]]);
    if (!memorial) continue;
    await run(
      `INSERT INTO gifts (id, memorial_id, item_id, gifter_name, price_cents, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id("gift"),
        memorial.id,
        gift[1],
        gift[2],
        gift[3],
        new Date(base + index * 3600000 * 5).toISOString(),
      ]
    );
  }
}
