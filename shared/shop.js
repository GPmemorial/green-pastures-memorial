export const SHOP_CATEGORIES = [
  { id: "western", label: "Western items" },
  { id: "english", label: "English horse items" },
  { id: "ribbons", label: "Ribbons" },
  { id: "lanterns", label: "Lanterns" },
  { id: "treats", label: "Treats" },
  { id: "halters", label: "Halters" },
  { id: "frames", label: "Portrait Frames" },
  { id: "media", label: "Extra Photos & Videos" },
  { id: "plushies", label: "Plush Horses" },
  { id: "gift-cards", label: "Gift Cards" },
];

// $1.99 Memorial Note: a signed tribute note kept in the horse's Memorial Notes keepsake section.
export const MEMORIAL_NOTE = {
  id: "memorial-note",
  category: "notes",
  name: "Leave a Memorial Note",
  priceCents: 199,
  blurb: "Write a signed tribute note on elegant stationery, kept in their Memorial Notes keepsake section for everyone who visits.",
};
export const MAX_NOTE_CHARS = 500;

export function memorialNoteItem(itemId) {
  return itemId === MEMORIAL_NOTE.id ? MEMORIAL_NOTE : null;
}

export const RIBBON_ITEM_IDS = ["blue-ribbon", "grand-champion", "reserve-champion"];

export function isRibbonItem(itemId) {
  return RIBBON_ITEM_IDS.includes(itemId);
}

// Memory Video: one short phone clip in the memorial's photo & memory gallery, per purchase.
export const MEMORY_VIDEO = {
  id: "memory-video",
  category: "media",
  name: "Memory Video",
  priceCents: 399,
  blurb: "Add a short phone video of them to the photo & memory gallery. Up to 15 MB — MP4, MOV, or WebM.",
};
export const MAX_MEMORY_VIDEOS = 6;
export const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
export const VIDEO_MIME_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"];

export function memoryVideoItem(itemId) {
  return itemId === MEMORY_VIDEO.id ? MEMORY_VIDEO : null;
}

// Plush Horses: soft sitting horse plushies in every classic coat color, set at the base of their place.
export const PLUSH_ITEMS = [
  { id: "plush-chestnut", name: "Chestnut Horse Plushie", blurb: "A warm chestnut plushie with a cute white star and blaze." },
  { id: "plush-bay", name: "Bay Horse Plushie", blurb: "A rich bay plushie with a black mane, tail, and lower legs." },
  { id: "plush-black", name: "Black Horse Plushie", blurb: "A sleek black plushie with a tiny white star." },
  { id: "plush-gray", name: "Dapple Gray Horse Plushie", blurb: "A soft silver-gray plushie with gentle dapple tones and a silver mane." },
  { id: "plush-palomino", name: "Palomino Horse Plushie", blurb: "A golden plushie with a cream flaxen mane and tail." },
  { id: "plush-buckskin", name: "Buckskin Horse Plushie", blurb: "A warm tan dun plushie with dark points, mane, and tail." },
  { id: "plush-paint", name: "Paint / Pinto Horse Plushie", blurb: "A cheerful brown-and-white patched plushie." },
  { id: "plush-appaloosa", name: "Appaloosa Horse Plushie", blurb: "A warm-coated plushie with a spotted blanket over the rump." },
  { id: "plush-cremello", name: "White / Cremello Horse Plushie", blurb: "A soft snow-white cream plushie with a warm pink muzzle." },
].map((item) => ({ ...item, category: "plushies", priceCents: 199 }));

export function plushItem(itemId) {
  return PLUSH_ITEMS.find((item) => item.id === itemId) || null;
}


// $0.99 Memorial Lantern: formerly a free tribute, now a keepsake gift set in front of their place.
export const MEMORIAL_LANTERN = {
  id: "memorial-lantern",
  category: "lanterns",
  name: "Memorial Lantern",
  priceCents: 99,
  blurb: "A glowing brass-and-glass lantern, set in front of their stall or fence post to keep a warm light for them.",
};

export const SHOP_ITEMS = [
  MEMORIAL_LANTERN,
  {
    id: "western-saddle",
    category: "western",
    name: "Western Saddle",
    priceCents: 199,
    blurb: "A tooled leather saddle, set beside their place as if ready for one more ride.",
  },
  {
    id: "cowboy-hat",
    category: "western",
    name: "Cowboy Hat",
    priceCents: 199,
    blurb: "A well-worn hat, hung in their honor.",
  },
  {
    id: "lariat-rope",
    category: "western",
    name: "Lariat Rope",
    priceCents: 199,
    blurb: "A coiled rope, quiet and ready.",
  },
  {
    id: "silver-spur",
    category: "western",
    name: "Silver Spur Charm",
    priceCents: 199,
    blurb: "A small silver spur that catches the lantern light.",
  },
  {
    id: "english-saddle",
    category: "english",
    name: "English Saddle",
    priceCents: 199,
    blurb: "A close-contact saddle for the horse who loved the ring.",
  },
  {
    id: "hunt-cap",
    category: "english",
    name: "Riding Helmet / Hunt Cap",
    priceCents: 199,
    blurb: "A velvet hunt cap, placed with care.",
  },
  {
    id: "leather-bridle",
    category: "english",
    name: "Leather Bridle",
    priceCents: 199,
    blurb: "A polished bridle with a quiet brass bit.",
  },
  {
    id: "show-jump",
    category: "english",
    name: "Dressage / Show Jump",
    priceCents: 199,
    blurb: "A small jump standard and rail, for the horse who loved a course.",
  },
  {
    id: "blue-ribbon",
    category: "ribbons",
    name: "First-Place Blue Ribbon",
    priceCents: 199,
    blurb: "A blue ribbon for a first-place heart.",
  },
  {
    id: "grand-champion",
    category: "ribbons",
    name: "Grand Champion Tricolor Rosette",
    priceCents: 199,
    blurb: "A tricolor rosette for a champion remembered.",
  },
  {
    id: "reserve-champion",
    category: "ribbons",
    name: "Reserve Champion Ribbon",
    priceCents: 199,
    blurb: "A reserve ribbon, still proudly given.",
  },
  // $1.99 Carrot, Apple, and Wildflowers: formerly free visitor tributes, now keepsakes set in
  // front of their stall or fence post. Earlier free tributes stay saved and still show.
  {
    id: "carrot",
    category: "treats",
    name: "Carrot",
    priceCents: 199,
    blurb: "A fresh garden carrot with leafy green tops, set in front of their stall or fence post.",
  },
  {
    id: "apple",
    category: "treats",
    name: "Apple",
    priceCents: 199,
    blurb: "A shiny red apple with a little leaf, set in front of their stall or fence post.",
  },
  {
    id: "wildflowers",
    category: "treats",
    name: "Wildflowers",
    priceCents: 199,
    blurb: "A small tied bunch of meadow wildflowers, set in front of their stall or fence post.",
  },
  {
    id: "peppermint-tin",
    category: "treats",
    name: "Peppermint Tin",
    priceCents: 199,
    blurb: "A tin of peppermints, the barn-aisle favorite.",
  },
  {
    id: "sugar-cubes",
    category: "treats",
    name: "Sugar Cubes",
    priceCents: 199,
    blurb: "A little dish of sugar cubes.",
  },
  {
    id: "treat-basket",
    category: "treats",
    name: "Gourmet Carrot & Apple Basket",
    priceCents: 199,
    blurb: "A basket of carrots and apples, nicer than the everyday kind.",
  },
  {
    id: "cookie-jar",
    category: "treats",
    name: "Barn Cookie Jar",
    priceCents: 199,
    blurb: "A jar of horse cookies with a wooden lid.",
  },
  {
    id: "hay-bale",
    category: "treats",
    name: "Bale of Hay",
    priceCents: 199,
    blurb: "A small sweet hay bale, set by the stall door or fence post.",
  },
  {
    id: "treat-ball",
    category: "treats",
    name: "Hanging Treat Ball",
    priceCents: 199,
    blurb: "A classic stall treat ball on a rope, hung beside their portrait.",
  },
  {
    id: "leather-halter",
    category: "halters",
    name: "Classic Leather Halter with Brass Plate",
    priceCents: 199,
    blurb: "A leather halter with a brass name plate.",
  },
  {
    id: "rope-halter",
    category: "halters",
    name: "Braided Rope Halter",
    priceCents: 199,
    blurb: "A soft braided rope halter.",
  },
  {
    id: "nylon-halter",
    category: "halters",
    name: "Barn Nylon Halter",
    priceCents: 199,
    blurb: "A simple barn halter in a warm stable color.",
  },
  {
    id: "lead-rope",
    category: "halters",
    name: "Lead Rope / Coiled Barn Rope",
    priceCents: 199,
    blurb: "A coiled lead rope, hung on a hook beside their portrait.",
  },
];

// Portrait frame upgrades. Every memorial starts with the free matte black iron frame.
export const DEFAULT_FRAME_STYLE = "black-iron";

export const FRAME_ITEMS = [
  {
    id: "frame-gold",
    category: "frames",
    name: "Brushed Gold Frame",
    priceCents: 199,
    frameStyle: "gold",
    blurb: "A warm brushed-gold frame with softly polished corners, for a portrait that catches the lantern light.",
  },
  {
    id: "frame-silver",
    category: "frames",
    name: "Sterling Silver Frame",
    priceCents: 199,
    frameStyle: "silver",
    blurb: "A crisp sterling-silver frame with a clean, quiet shine.",
  },
  {
    id: "frame-color",
    category: "frames",
    name: "Custom Color Frame",
    priceCents: 199,
    frameStyle: "custom",
    customColor: true,
    blurb: "A painted frame in the barn color you love. Pick a swatch or choose your own shade.",
  },
];

export const FRAME_SWATCHES = [
  { name: "Hunter Green", color: "#355e3b" },
  { name: "Navy Blue", color: "#1f2f57" },
  { name: "Barn Red", color: "#8e2b25" },
  { name: "Dusty Rose", color: "#c98a92" },
  { name: "Sky Blue", color: "#8fb8dc" },
  { name: "Lavender", color: "#a896c8" },
  { name: "Turquoise", color: "#3aa6a0" },
  { name: "Warm Cream", color: "#efe2c4" },
];

export const FRAME_STYLES = ["black-iron", "gold", "silver", "custom"];

export function frameItem(itemId) {
  return FRAME_ITEMS.find((item) => item.id === itemId) || null;
}

export function isValidFrameColor(value) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

export const HANGING_ITEM_IDS = [
  "leather-halter",
  "rope-halter",
  "nylon-halter",
  "treat-ball",
  "lariat-rope",
  "lead-rope",
];

export function isHangingItem(itemId) {
  return HANGING_ITEM_IDS.includes(itemId);
}

export const PHOTO_PACKS = [
  {
    id: "extra-one",
    name: "+1 Extra Photo",
    priceCents: 199,
    slots: 1,
    mode: "add",
    blurb: "Add one more photo beside the free main portrait.",
  },
  {
    id: "album-six",
    name: "Memory Album Pack — up to 6 photos",
    priceCents: 199,
    slots: 6,
    mode: "set",
    blurb: "Unlock up to 6 extra memory photos. The main portrait stays free.",
  },
];

export const MAX_EXTRA_PHOTOS = 6;

export function shopItem(itemId) {
  return SHOP_ITEMS.find((item) => item.id === itemId) || frameItem(itemId) || memoryVideoItem(itemId) || plushItem(itemId) || memorialNoteItem(itemId);
}

export function photoPack(packId) {
  return PHOTO_PACKS.find((pack) => pack.id === packId) || null;
}

export function formatPrice(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

// $5.99 "Gift a Place in the Barn" e-gift card, emailed to a friend.
export const GIFT_CARD = {
  id: "gift-card-place",
  category: "gift-cards",
  name: "Gift a Place in the Barn",
  priceCents: 599,
  blurb: "Email a heartfelt gift card inviting a friend to create a memorial for their horse in the barn, paddock, or pasture — with $5.99 in credit toward custom portrait frames, extra photos, ribbons, plushies, or keepsakes.",
};
