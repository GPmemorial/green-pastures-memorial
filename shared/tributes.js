// Visitor tributes are no longer free. The carrot, apple, and wildflowers moved into the
// Tack & Tribute Shop as $1.99 keepsakes (shared/shop.js), and the lantern is the $0.99
// Memorial Lantern there. Signing the guestbook is the only free visitor action.
// Tributes visitors left for free earlier stay saved, counted, and rendered on their stall or post.
export const FREE_TRIBUTES_BY_LOCATION = {
  barn: [],
  paddock: [],
  pasture: [],
};

export function freeTributesFor(location) {
  return FREE_TRIBUTES_BY_LOCATION[location] || FREE_TRIBUTES_BY_LOCATION.barn;
}

export const TRIBUTE_NAMES = {
  lantern: "lantern",
  carrot: "carrot",
  apple: "apple",
  wildflower: "wildflowers",
};
