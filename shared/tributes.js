// Free visitor tributes depend on where the horse's memorial lives.
// Barn stalls: carrots. Paddock Gate and Pasture fence posts (both outdoors): apples and wildflowers.
// The lantern moved into the Tack & Tribute Shop as the $0.99 Memorial Lantern, so it is no
// longer a free tribute. Lanterns already lit stay saved and still glow on the stall.
export const FREE_TRIBUTES_BY_LOCATION = {
  barn: ["carrot"],
  paddock: ["apple", "wildflower"],
  pasture: ["apple", "wildflower"],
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
