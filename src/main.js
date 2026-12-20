import "./styles.css";
import { createWorld } from "./scene/world.js";
import { createUI } from "./ui.js";

const canvas = document.getElementById("scene");

let ui;
const world = createWorld(canvas, {
  onSelectMemorial: (id) => ui.openMemorial(id, { walk: true }),
  onSelectEmpty: (slot) => ui.openAdd({ location: slot.location }),
  onPlace: (place) => ui?.setPlace(place),
});

ui = createUI({ world });

// Seasons follow the visitor's calendar date unless they pick one (?season= works too).
const SEASON_NAMES = ["spring", "summer", "fall", "winter"];
function seasonForToday() {
  const m = new Date().getMonth();
  if (m >= 2 && m <= 4) return "spring";
  if (m >= 5 && m <= 7) return "summer";
  if (m >= 8 && m <= 10) return "fall";
  return "winter";
}
const seasonButtons = [...document.querySelectorAll("[data-season]")];
function setSeason(season) {
  if (!SEASON_NAMES.includes(season)) return;
  world.setSeason(season);
  seasonButtons.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.season === season)));
  document.body.dataset.season = season;
}
seasonButtons.forEach((btn) => btn.addEventListener("click", () => setSeason(btn.dataset.season)));
const requestedSeason = new URLSearchParams(location.search).get("season");
setSeason(SEASON_NAMES.includes(requestedSeason) ? requestedSeason : seasonForToday());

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
    await ui.finishCheckout(sessionId);
    return true;
  }
  return false;
}

async function boot() {
  try {
    await ui.refreshList();
    ui.hideLoader();
    const finished = await handleCheckoutReturn();
    if (!finished) await applyRoute();
    if (!finished) ui.maybeShowWelcome();
  } catch (err) {
    ui.hideLoader();
    ui.toast(err.message || "The barn could not be opened just now.");
  }
}

window.addEventListener("hashchange", () => {
  applyRoute().catch((err) => ui.toast(err.message));
});

boot();
