import "./styles.css";
import "./boutique.css";
import { createWorld } from "./scene/world.js";
import { createUI } from "./ui.js";
import { startPresence } from "./presence.js";
import { trackPageVisit } from "./analytics.js";

const canvas = document.getElementById("scene");

let ui;
const world = createWorld(canvas, {
  onSelectMemorial: (id) => ui.openMemorial(id, { walk: true }),
  onSelectEmpty: (slot) => ui.openAdd({ location: slot.location }),
  onPlace: (place) => ui?.setPlace(place),
});

ui = createUI({ world });
startPresence(world);
trackPageVisit();

// The outdoor season follows the visitor's calendar date automatically; there is no manual override.
function seasonForToday() {
  const m = new Date().getMonth();
  if (m >= 2 && m <= 4) return "spring";
  if (m >= 5 && m <= 7) return "summer";
  if (m >= 8 && m <= 10) return "fall";
  return "winter";
}
world.setSeason(seasonForToday());

function parseHash() {
  const horse = location.hash.match(/^#\/horse\/([^/]+)/);
  if (horse) return { type: "horse", id: decodeURIComponent(horse[1]) };
  const manage = location.hash.match(/^#\/manage\/([^/]+)\/([^/]+)/);
  if (manage) {
    return {
      type: "manage",
      id: decodeURIComponent(manage[1]),
      token: decodeURIComponent(manage[2]),
    };
  }
  const unsub = location.hash.match(/^#\/unsubscribe\/([^/]+)\/([^/]+)/);
  if (unsub) {
    return {
      type: "unsubscribe",
      id: decodeURIComponent(unsub[1]),
      token: decodeURIComponent(unsub[2]),
    };
  }
  const gift = location.hash.match(/^#gift=([^&]+)/);
  if (gift) return { type: "gift", code: decodeURIComponent(gift[1]) };
  if (location.hash === "#/privacy") return { type: "privacy" };
  if (location.hash === "#/terms") return { type: "terms" };
  return { type: "home" };
}

async function applyRoute() {
  const route = parseHash();
  if (route.type === "horse") await ui.openMemorial(route.id, { walk: true });
  if (route.type === "manage") await ui.openManage(route.id, route.token);
  if (route.type === "unsubscribe") await ui.unsubscribe(route.id, route.token);
  if (route.type === "privacy" || route.type === "terms") ui.openLegal(route.type);
  if (route.type === "gift") await ui.openGiftRecipient(route.code);
}

async function handleCheckoutReturn() {
  const params = new URLSearchParams(location.search);
  const checkout = params.get("checkout");
  const sessionId = params.get("session_id");
  if (!checkout) return false;
  const cleanUrl = `${location.pathname}${location.hash || ""}`;
  history.replaceState({}, "", cleanUrl || "/");
  if (checkout === "cancel") {
    ui.restoreCreatedCheckout();
    ui.toast("Checkout was cancelled. Nothing was charged.");
    return false;
  }
  if (checkout === "success" && sessionId) {
    return await ui.finishCheckout(sessionId);
  }
  return false;
}

async function boot() {
  try {
    await ui.refreshList();
    ui.hideLoader();
    const finished = await handleCheckoutReturn();
    if (!finished) await applyRoute();
    // Let the galloping-horses loading screen finish before Henry's welcome appears.
    if (!finished) setTimeout(() => ui.maybeShowWelcome(), ui.loaderDelay() + 750);
  } catch (err) {
    ui.hideLoader();
    ui.toast(err.message || "The barn could not be opened just now.");
  }
}

window.addEventListener("hashchange", () => {
  applyRoute().catch((err) => ui.toast(err.message));
});

boot();
