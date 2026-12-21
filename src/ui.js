import { trackMemorialView } from "./analytics.js";
import {
  createMemorial,
  fetchManagedMemorial,
  fetchMemorial,
  fetchMemorials,
  fetchShop,
  leaveTribute,
  confirmCheckout,
  purchaseGift,
  purchasePhotoPack,
  checkoutGiftCard,
  fetchGiftCard,
  checkGiftCard,
  uploadExtraPhoto,
  uploadMemoryVideo,
  removeMemorial,
  restoreMemorial,
  sendReport,
  signGuestbook,
  unsubscribeMemorial,
  updateMemorial,
} from "./api.js";
import { doorStyleLabel } from "./scene/world.js";
import { loadImage, portraitDataUrl } from "./portraits.js";
import { FRAME_SWATCHES, MEMORIAL_NOTE, formatPrice, frameItem, isHangingItem, isRibbonItem, memorialNoteItem, photoPack, plushItem, shopItem, GIFT_CARD } from "../shared/shop.js";
import { shopArt } from "./shopArt.js";
import { COUNTRY_OPTIONS } from "../shared/countries.js";
import { freeTributesFor } from "../shared/tributes.js";
import { flagImgHtml } from "./flags.js";

// Optional "Country (optional)" dropdowns on Add My Horse and Manage Memorial.
for (const select of document.querySelectorAll("select.country-select")) {
  for (const country of COUNTRY_OPTIONS) {
    const option = document.createElement("option");
    option.value = country.code;
    option.textContent = country.name;
    select.append(option);
  }
}

const $ = (id) => document.getElementById(id);
const EDIT_KEY = "greenpastures.editKeys";
const SAVED_KEY = "gp_saved_memorials";

const RAINBOW_SVG = `<svg class="rainbow-icon" viewBox="0 0 32 20" aria-hidden="true" focusable="false"><path d="M3 18a13 13 0 0 1 26 0" stroke="#c9806c"/><path d="M6.6 18a9.4 9.4 0 0 1 18.8 0" stroke="#c9a25a"/><path d="M10.2 18a5.8 5.8 0 0 1 11.6 0" stroke="#8ea383"/><path d="M13.8 18a2.2 2.2 0 0 1 4.4 0" stroke="#8aa6bd"/></svg>`;

function readSavedIds() {
  try {
    const value = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
}

function writeSavedIds(ids) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify([...new Set(ids.map(String))]));
  } catch {
    /* storage unavailable */
  }
}

function yearsOf(memorial) {
  const years = [memorial.birthYear, memorial.passingYear].filter(Boolean).join(" – ");
  return years || "Remembered with love";
}

function stallLabel(memorial) {
  return memorial?.stallNumber == null ? "" : `Stall #${memorial.stallNumber}`;
}

function placeOf(memorial) {
  if (memorial.location === "paddock") return "Paddock Gate · fence post";
  if (memorial.location === "pasture") return "Pasture · fence post";
  return `Barn Aisle · ${doorStyleLabel(memorial.doorStyle)}`;
}

async function thumbFor(memorial) {
  if (memorial.photoUrl) return memorial.photoUrl;
  return portraitDataUrl({ name: memorial.horseName, seed: memorial.portraitSeed });
}

async function resizePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const max = 1200;
    const scale = Math.min(1, max / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    return new File([blob], "portrait.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function readEditKeys() {
  try {
    return JSON.parse(localStorage.getItem(EDIT_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveEditKey(id, token) {
  const keys = readEditKeys();
  keys[id] = token;
  localStorage.setItem(EDIT_KEY, JSON.stringify(keys));
}

function editKeyFor(id) {
  return readEditKeys()[id] || "";
}

export function createUI({ world }) {
  const state = {
    memorials: [],
    current: null,
    place: "barn",
    shop: null,
    shopCategory: "western",
    checkoutItem: null,
    checkoutPack: null,
    photoPackBrowse: false,
    directoryTab: "all",
  };

  const toastEl = $("toast");
  let toastTimer = 0;

  function toast(message) {
    toastEl.hidden = false;
    toastEl.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  function setPlace(place) {
    state.place = place;
    document.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.jump === place);
    });
  }

  function closeModal(id) {
    $(id).hidden = true;
  }

  async function syncPaymentCopy() {
    if (!state.shop) state.shop = await fetchShop();
    const live = state.shop.preview === false;
    document.querySelectorAll(".preview-banner").forEach((banner) => {
      banner.hidden = live;
      banner.textContent = "Preview checkout — no payment is taken until Stripe is connected.";
    });
    const addNote = document.querySelector("#add-form .note-copy + fieldset .note-copy");
    if (addNote) {
      addNote.textContent = live
        ? "Choosing a pack opens Stripe checkout after this memorial is created. You can add the extra photos when you return. The main portrait stays free."
        : "Choosing a pack completes preview checkout when this memorial is created. The main portrait stays free.";
    }
  }

  async function refreshList() {
    const list = await fetchMemorials();
    state.memorials = Array.isArray(list) ? list : [];
    world.setMemorials(state.memorials);
    renderDirectory($("horse-search").value);
    await syncPaymentCopy();
    return state.memorials;
  }

  async function renderDirectory(query = "") {
    const q = query.trim().toLowerCase();
    const list = $("horse-list");
    const savedIds = readSavedIds();
    const savedOnly = state.directoryTab === "saved";
    syncDirectoryTabs();
    const rows = state.memorials.filter((memorial) => {
      if (savedOnly && !savedIds.includes(String(memorial.id))) return false;
      if (!q) return true;
      return `${memorial.horseName} ${memorial.barnName}`.toLowerCase().includes(q);
    });
    list.innerHTML = "";
    if (!rows.length) {
      if (savedOnly && !q) {
        list.innerHTML = `<div class="saved-empty">${RAINBOW_SVG}<p>Tap the small rainbow on any horse&#8217;s memorial to save them here.</p></div>`;
      } else if (savedOnly) {
        list.innerHTML = `<p class="lede">No saved horses match that search.</p>`;
      } else if (!q && !state.memorials.length) {
        list.innerHTML = `<p class="lede">The barn is quiet and ready. Be the first to add a horse with &#8220;Add My Horse&#8221;.</p>`;
      } else {
        list.innerHTML = `<p class="lede">No horses match that search.</p>`;
      }
      return;
    }
    for (const memorial of rows) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "horse-row";
      const img = document.createElement("img");
      img.alt = "";
      img.src = await thumbFor(memorial);
      const text = document.createElement("div");
      text.innerHTML = `<strong></strong><span></span>`;
      text.querySelector("strong").textContent = memorial.horseName;
      const rowFlag = flagImgHtml(memorial.countryCode, "country-flag country-flag-row");
      if (rowFlag) text.querySelector("strong").insertAdjacentHTML("beforeend", rowFlag);
      text.querySelector("span").textContent = [
        yearsOf(memorial),
        memorial.location === "barn" ? "Barn Aisle" : memorial.location === "paddock" ? "Paddock Gate" : "Pasture",
        stallLabel(memorial),
      ]
        .filter(Boolean)
        .join(" · ");
      btn.append(img, text);
      btn.addEventListener("click", () => openMemorial(memorial.id, { walk: true }));
      if (savedOnly) {
        const row = document.createElement("div");
        row.className = "saved-row";
        const unsave = document.createElement("button");
        unsave.type = "button";
        unsave.className = "saved-remove";
        unsave.setAttribute("aria-label", `Remove ${memorial.horseName} from saved memorials`);
        unsave.innerHTML = `${RAINBOW_SVG}<span>Unsave</span>`;
        unsave.addEventListener("click", () => {
          setSaved(memorial.id, false);
          toast(`${memorial.horseName} removed from your saved memorials`);
        });
        row.append(btn, unsave);
        list.append(row);
      } else {
        list.append(btn);
      }
    }
  }

  function syncSavedCount() {
    const count = readSavedIds().length;
    for (const id of ["saved-count", "saved-tab-count"]) {
      const el = $(id);
      if (!el) continue;
      el.textContent = String(count);
      el.hidden = count === 0;
    }
    const top = $("btn-saved");
    if (top) top.classList.toggle("has-saved", count > 0);
  }

  function syncDirectoryTabs() {
    const saved = state.directoryTab === "saved";
    const title = $("directory-title");
    if (title) title.textContent = saved ? "Saved Memorials" : "All Horses";
    document.querySelectorAll("[data-dir-tab]").forEach((tab) => {
      const active = (tab.dataset.dirTab === "saved") === saved;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    syncSavedCount();
  }

  function syncMemorialSave() {
    const btn = $("memorial-save");
    if (!btn) return;
    const memorial = state.current;
    btn.hidden = !memorial;
    if (!memorial) return;
    const saved = readSavedIds().includes(String(memorial.id));
    btn.classList.toggle("is-saved", saved);
    btn.setAttribute("aria-pressed", String(saved));
    btn.querySelector(".rainbow-save-label").textContent = saved ? "Saved" : "Save";
    btn.setAttribute("aria-label", saved ? `Remove ${memorial.horseName} from saved memorials` : `Save ${memorial.horseName} to saved memorials`);
  }

  function setSaved(id, saved) {
    const key = String(id);
    const ids = readSavedIds().filter((item) => item !== key);
    if (saved) ids.push(key);
    writeSavedIds(ids);
    syncSavedCount();
    syncMemorialSave();
    if (!$("directory").hidden) renderDirectory($("horse-search").value);
  }

  async function openMemorial(id, { walk = true } = {}) {
    const memorial = await fetchMemorial(id);
    trackMemorialView(memorial.id);
    state.current = memorial;
    $("directory").hidden = true;
    $("add-modal").hidden = true;
    $("memorial-panel").hidden = false;
    if (walk) world.focusMemorial(id);
    history.replaceState(null, "", '#/horse/' + id);
    await renderMemorial(memorial);
    syncMemorialSave();
    scheduleKeepsakePrompt(memorial);
  }

  async function renderMemorial(memorial) {
    const body = $("memorial-body");
    const photo = await thumbFor(memorial);
    const notes = (memorial.guestbook || [])
      .map(
        (note) => `
        <article class="note" data-note="${note.id}">
          <header>
            <strong></strong>
            <button type="button" class="linkish" data-report-note="${note.id}">Report</button>
          </header>
          <p></p>
        </article>`
      )
      .join("");
    const gifts = (memorial.gifts || [])
      .filter((gift) => !memorialNoteItem(gift.itemId))
      .map((gift) => {
        const item = shopItem(gift.itemId);
        return `<li><strong></strong><span></span></li>`;
      })
      .join("");

    body.innerHTML = `
      <div class="portrait-frame ${frameClass(memorial)}" id="portrait-frame"><img class="panel-photo ${memorial.goldenGlow ? "glow" : ""}" id="panel-photo" alt="" src="${photo}" /></div>
      <div class="memorial-heading">
        <div>
          <h2></h2>
          <p class="meta"></p>
          ${memorial.isHeartHorse ? '<p class="heart-horse-badge"><span aria-hidden="true">&#10084;</span> Heart Horse</p>' : ""}
        </div>
      </div>
      <p class="tribute-copy"></p>
      <div class="photo-strip" id="photo-strip"></div>
      <p class="place-line"></p>
      <div class="counts"></div>
      <p class="note-copy tribute-note"></p>
      <div class="tribute-actions"></div>
      <button type="button" class="solid-btn wide" id="open-shop">Tack & Tribute Shop</button>
      <section class="memorial-notes" id="memorial-notes">
        <div class="memorial-notes-head">
          <span class="memorial-notes-seal" aria-hidden="true"></span>
          <h3>Memorial Notes</h3>
        </div>
        <p class="memorial-notes-lede">Signed tribute notes, kept here for everyone who visits.</p>
        <div class="memorial-notes-list" id="memorial-notes-list"></div>
        <button type="button" class="memorial-note-btn secondary" id="leave-note-2"></button>
      </section>
      <section class="gift-list">
        <h3>Gifts left here</h3>
        <ul id="gift-items">${gifts || ""}</ul>
      </section>
      <div class="share-actions">
        <button type="button" class="ghost-btn" id="share-current">Share this place</button>
        <button type="button" class="ghost-btn" id="report-current">Report</button>
      </div>
      <button type="button" class="ghost-btn wide" id="edit-current" hidden>Edit this memorial</button>
      <section class="guestbook">
        <h3>Guestbook</h3>
        <form id="guestbook-form">
          <label>Your name <input name="displayName" maxlength="40" placeholder="A friend" /></label>
          <label>A few words <textarea name="message" maxlength="500" rows="3" required></textarea></label>
          <button type="submit" class="solid-btn wide">Sign the guestbook</button>
        </form>
        <div id="guestbook-notes">${notes || `<p class="lede">Be the first to leave a kind word.</p>`}</div>
      </section>
      <section class="memorial-bottom-actions" id="memorial-bottom-actions" aria-label="Leave something for this horse">
        <button type="button" class="add-items-btn add-items-primary" id="add-items"></button>
        <button type="button" class="memorial-note-btn" id="leave-note"></button>
        <p class="note-copy" id="photo-slot-note"></p>
        <button type="button" class="ghost-btn wide" id="add-more-photos">Add More Photos &amp; Videos</button>
      </section>
    `;

    body.querySelector("h2").textContent = memorial.horseName;
    const sheetFlag = flagImgHtml(memorial.countryCode, "country-flag country-flag-sheet");
    if (sheetFlag) body.querySelector("h2").insertAdjacentHTML("beforeend", sheetFlag);
    body.querySelector(".meta").textContent = [memorial.barnName, yearsOf(memorial)]
      .filter(Boolean)
      .join(" · ");
    body.querySelector(".tribute-copy").textContent =
      memorial.tribute || "A quiet place to remember them.";
    body.querySelector(".place-line").textContent = [stallLabel(memorial), placeOf(memorial)].filter(Boolean).join(" · ");
    const t = memorial.tributes || {};
    // Free tribute buttons depend on the horse's place: carrots in the barn, apples and
    // wildflowers at the paddock and pasture. The lantern is now a shop keepsake.
    const freeTributes = freeTributesFor(memorial.location);
    const tributeButtons = {
      carrot: "Leave a carrot",
      apple: "Leave an apple",
      wildflower: "Leave wildflowers",
    };
    const actions = body.querySelector(".tribute-actions");
    freeTributes.forEach((kind) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.tribute = kind;
      btn.textContent = tributeButtons[kind];
      actions.append(btn);
    });
    const freeNames = freeTributes.map((kind) => ({ carrot: "a simple carrot", apple: "an apple", wildflower: "wildflowers" })[kind]);
    body.querySelector(".tribute-note").textContent = `Leaving ${freeNames.join(" or ")} and signing the guestbook are free. A Memorial Lantern can be left from the shop.`;
    // Counts keep every saved tribute, including lanterns lit before the lantern moved to the shop
    // and any earlier tributes that are no longer offered for this place.
    const countLabels = { lantern: ["lantern", "lanterns"], carrot: ["carrot", "carrots"], apple: ["apple", "apples"], wildflower: ["wildflower", "wildflowers"] };
    const countParts = [];
    ["lantern", "carrot", "apple", "wildflower"].forEach((kind) => {
      const n = Number(t[kind] || 0);
      if (freeTributes.includes(kind) || n > 0) countParts.push(`${n} ${n === 1 ? countLabels[kind][0] : countLabels[kind][1]}`);
    });
    Object.keys(t).forEach((kind) => {
      if (!countLabels[kind] && Number(t[kind]) > 0) countParts.push(`${t[kind]} ${kind}`);
    });
    body.querySelector(".counts").textContent = countParts.join(" · ");

    const giftItems = body.querySelector("#gift-items");
    if (!(memorial.gifts || []).filter((gift) => !memorialNoteItem(gift.itemId)).length) {
      giftItems.innerHTML = `<li class="lede">No shop gifts yet.</li>`;
    } else {
      const shownGifts = (memorial.gifts || []).filter((gift) => !memorialNoteItem(gift.itemId));
      [...giftItems.children].forEach((row, index) => {
        const gift = shownGifts[index];
        const item = shopItem(gift.itemId);
        row.querySelector("strong").textContent = item ? item.name : "A gift";
        row.querySelector("span").textContent = `Gifted by ${gift.gifterName}`;
      });
    }

    (memorial.guestbook || []).forEach((note) => {
      const article = body.querySelector(`[data-note="${note.id}"]`);
      if (!article) return;
      article.querySelector("strong").textContent = note.displayName;
      article.querySelector("p").textContent = note.message;
    });

    if (editKeyFor(memorial.id)) {
      const editBtn = body.querySelector("#edit-current");
      editBtn.hidden = false;
      editBtn.addEventListener("click", () => openManage(memorial.id, editKeyFor(memorial.id)));
    }

    const frameWrap = body.querySelector("#portrait-frame");
    if (frameWrap && memorial.frameStyle === "custom" && /^#[0-9a-fA-F]{6}$/.test(memorial.frameColor || "")) {
      frameWrap.style.setProperty("--frame-color", memorial.frameColor);
    }
    const strip = body.querySelector("#photo-strip");
    const gallery = [{ url: photo, label: "Main portrait", caption: "" }, ...(memorial.extraPhotos || []).map((item, index) => ({
      url: item.url,
      label: `Memory photo ${index + 1}`,
      caption: typeof item === "string" ? "" : item.caption || "",
    }))];
    const captionEl = document.createElement("p");
    captionEl.className = "photo-caption";
    captionEl.id = "photo-caption";
    captionEl.hidden = true;
    body.querySelector("#panel-photo").after(captionEl);
    const showCaption = (item) => {
      captionEl.textContent = item.caption || "";
      captionEl.hidden = !item.caption;
    };
    gallery.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "photo-thumb" + (index === 0 ? " active" : "");
      btn.setAttribute("aria-label", item.label);
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = "";
      btn.append(img);
      btn.addEventListener("click", () => {
        body.querySelector("#panel-photo").src = item.url;
        showCaption(item);
        strip.querySelectorAll(".photo-thumb").forEach((thumb) => thumb.classList.remove("active"));
        btn.classList.add("active");
      });
      strip.append(btn);
    });
    if (gallery.length < 2) strip.hidden = true;

    // Memory Videos play right inside the photo & memory gallery, each with its caption underneath.
    const videos = memorial.videos || [];
    if (videos.length) {
      const videoGallery = document.createElement("div");
      videoGallery.className = "memory-video-gallery";
      videoGallery.id = "memory-video-gallery";
      videos.forEach((clip, index) => {
        const figure = document.createElement("figure");
        figure.className = "memory-video-item";
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "");
        video.setAttribute("webkit-playsinline", "");
        video.preload = "metadata";
        video.src = clip.url;
        video.setAttribute("aria-label", memorial.horseName + " memory video " + (index + 1));
        figure.append(video);
        if (clip.caption) {
          const cap = document.createElement("figcaption");
          cap.className = "photo-caption memory-video-caption";
          cap.textContent = clip.caption;
          figure.append(cap);
        }
        videoGallery.append(figure);
      });
      strip.after(videoGallery);
    }
    const videoOpen = Math.max(0, (memorial.videoLimit || 0) - videos.length);
    if (videoOpen > 0) {
      const ready = document.createElement("p");
      ready.className = "note-copy memory-video-ready";
      ready.textContent = videoOpen + " Memory Video " + (videoOpen === 1 ? "slot" : "slots") + " ready — add the clip from Add More Photos & Videos.";
      body.querySelector("#add-more-photos").before(ready);
    }
    const extraCount = (memorial.extraPhotos || []).length;
    const extraLimit = memorial.extraPhotoLimit || 0;
    body.querySelector("#photo-slot-note").textContent = extraCount
      ? `${extraCount} extra memory photo${extraCount === 1 ? "" : "s"} · main portrait is free`
      : extraLimit
        ? `${extraLimit} extra photo slot${extraLimit === 1 ? "" : "s"} ready`
        : "The main portrait is free. Extra photos are an optional add-on.";

    body.querySelector("#add-more-photos").addEventListener("click", () => openPhotoModal(memorial));
    body.querySelector("#add-items").textContent = `Leave a Gift / Add Items for ${memorial.horseName}`;
    body.querySelector("#add-items").addEventListener("click", () => openShop(memorial));

    const noteLabel = `Leave a Memorial Note — ${formatPrice(MEMORIAL_NOTE.priceCents)}`;
    ["#leave-note", "#leave-note-2"].forEach((sel) => {
      const btn = body.querySelector(sel);
      btn.textContent = noteLabel;
      btn.addEventListener("click", () => openMemorialNoteCheckout(memorial));
    });
    body.querySelector(".memorial-notes-seal").innerHTML = shopArt("memorial-note");
    const notesList = body.querySelector("#memorial-notes-list");
    const memorialNotes = memorial.memorialNotes || [];
    if (!memorialNotes.length) {
      const empty = document.createElement("p");
      empty.className = "memorial-note-empty";
      empty.textContent = `Be the first to leave a memorial note for ${memorial.horseName}.`;
      notesList.append(empty);
    }
    memorialNotes.forEach((note) => {
      const card = document.createElement("article");
      card.className = "memorial-note-card";
      card.dataset.memorialNote = note.id;
      const text = document.createElement("p");
      text.className = "memorial-note-text";
      text.textContent = note.message;
      const foot = document.createElement("footer");
      const who = document.createElement("strong");
      who.textContent = `— ${note.authorName || "A friend"}`;
      const when = document.createElement("time");
      const d = new Date(note.createdAt);
      when.textContent = Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
      if (note.createdAt) when.dateTime = note.createdAt;
      foot.append(who, when);
      card.append(text, foot);
      notesList.append(card);
    });
    body.querySelector("#open-shop").addEventListener("click", () => openShop(memorial));

    body.querySelectorAll("[data-tribute]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          const updated = await leaveTribute(memorial.id, btn.dataset.tribute);
          state.current = updated;
          await refreshList();
          await renderMemorial(updated);
          toast("Your tribute was left with care.");
        } catch (err) {
          toast(err.message);
        }
      });
    });

    body.querySelector("#share-current").addEventListener("click", async () => {
      const url = `${location.origin}/#/horse/${memorial.id}`;
      try {
        await navigator.clipboard.writeText(url);
        toast("Link copied.");
      } catch {
        prompt("Copy this link", url);
      }
    });

    body.querySelector("#report-current").addEventListener("click", () => {
      openReport("memorial", memorial.id);
    });

    body.querySelectorAll("[data-report-note]").forEach((btn) => {
      btn.addEventListener("click", () => openReport("guestbook", btn.dataset.reportNote));
    });

    body.querySelector("#guestbook-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      try {
        const updated = await signGuestbook(
          memorial.id,
          form.displayName.value,
          form.message.value
        );
        state.current = updated;
        await refreshList();
        await renderMemorial(updated);
        toast("Thank you for signing the guestbook.");
      } catch (err) {
        toast(err.message);
      }
    });
  }

  function openReport(targetType, targetId) {
    const form = $("report-form");
    form.reset();
    form.targetType.value = targetType;
    form.targetId.value = targetId;
    $("report-error").hidden = true;
    $("report-ok").hidden = true;
    $("report-modal").hidden = false;
  }

  function openAdd(prefill = {}) {
    $("add-modal").hidden = false;
    $("add-error").hidden = true;
    if (prefill.location) {
      const radio = document.querySelector(`input[name="location"][value="${prefill.location}"]`);
      if (radio) radio.checked = true;
    }
    syncDoorField();
  }

  // Draft previews: each chosen extra photo gets its own note box underneath.
  const draftUrls = new WeakMap();
  function renderExtraDrafts(container, files, limit) {
    for (const url of draftUrls.get(container) || []) URL.revokeObjectURL(url);
    const urls = [];
    draftUrls.set(container, urls);
    container.innerHTML = "";
    const chosen = [...files].slice(0, Math.max(0, limit));
    container.hidden = chosen.length === 0;
    chosen.forEach((file, index) => {
      const url = URL.createObjectURL(file);
      urls.push(url);
      const card = document.createElement("div");
      card.className = "extra-photo-draft";
      const img = document.createElement("img");
      img.src = url;
      img.alt = `Extra photo ${index + 1}`;
      const label = document.createElement("label");
      label.className = "extra-photo-caption-label";
      const span = document.createElement("span");
      span.textContent = `Note for photo ${index + 1}`;
      const area = document.createElement("textarea");
      area.className = "extra-photo-caption";
      area.dataset.draftCaption = String(index);
      area.maxLength = 240;
      area.rows = 2;
      area.placeholder = "Write a note or memory for this photo...";
      label.append(span, area);
      card.append(img, label);
      container.append(card);
    });
    if (files.length > chosen.length && chosen.length >= 0) {
      const note = document.createElement("p");
      note.className = "note-copy";
      note.textContent = `Only ${chosen.length} of these photos will fit in the open slots.`;
      if (chosen.length < files.length) container.append(note);
    }
  }
  function draftCaptions(container) {
    return [...container.querySelectorAll("[data-draft-caption]")].map((el) => el.value.trim());
  }

  function syncPhotoPackField() {
    const pack = document.querySelector('#add-form input[name="photoPack"]:checked')?.value;
    $("extra-photo-label").hidden = !pack;
    const input = $("add-form").extraPhotos;
    input.multiple = pack === "album-six";
    const drafts = $("add-extra-drafts");
    if (!pack) renderExtraDrafts(drafts, [], 0);
    else renderExtraDrafts(drafts, input.files || [], pack === "album-six" ? 6 : 1);
  }

  async function openPhotoModal(memorial) {
    cancelKeepsakePrompt(true);
    state.current = memorial;
    state.checkoutPack = null;
    state.photoPackBrowse = false;
    $("photos-error").hidden = true;
    $("photos-modal").hidden = false;
    await syncPaymentCopy();
    renderPhotoModal(memorial);
  }

  function renderPhotoModal(memorial) {
    renderVideoBlock($("photos-video-section"), memorial, { errorEl: $("photos-error") });
    const remaining = Math.max(0, (memorial.extraPhotoLimit || 0) - (memorial.extraPhotos || []).length);
    const choices = $("photo-pack-choices");
    const form = $("extra-photo-form");
    const checkout = $("photo-checkout");
    const morePacks = $("photo-more-packs");
    choices.innerHTML = "";
    checkout.hidden = true;
    morePacks.hidden = true;
    $("photos-error").hidden = true;

    if (remaining > 0 && !state.photoPackBrowse) {
      choices.hidden = true;
      form.hidden = false;
      $("extra-photo-status").textContent = `${remaining} extra photo ${remaining === 1 ? "slot" : "slots"} ready.`;
      morePacks.hidden = (memorial.extraPhotoLimit || 0) >= 6;
      return;
    }

    form.hidden = true;
    choices.hidden = false;
    if ((memorial.extraPhotoLimit || 0) >= 6) {
      choices.innerHTML = `<p class="lede">This memory album is full.</p>`;
      return;
    }
    ["extra-one", "album-six"].forEach((packId) => {
      if (packId === "album-six" && (memorial.extraPhotoLimit || 0) >= 6) return;
      const pack = photoPack(packId);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "shop-card";
      card.innerHTML = `<strong></strong><span></span><em></em>`;
      card.querySelector("strong").textContent = pack.name;
      card.querySelector("span").textContent = pack.blurb;
      card.querySelector("em").textContent = formatPrice(pack.priceCents);
      card.addEventListener("click", () => {
        state.checkoutPack = pack;
        choices.hidden = true;
        form.hidden = true;
        checkout.hidden = false;
        $("photo-checkout-item").textContent = pack.name;
        $("photo-checkout-price").textContent = `${formatPrice(pack.priceCents)} · one-time photo pack`;
        $("photo-checkout").querySelector("button[type=submit]").textContent = state.shop?.preview === false
          ? "Pay with Stripe"
          : "Unlock these photos";
        $("photos-error").hidden = true;
      });
      choices.append(card);
    });
    if (state.photoPackBrowse && remaining > 0) {
      const back = document.createElement("button");
      back.type = "button";
      back.className = "ghost-btn wide";
      back.textContent = "Back to adding photos";
      back.addEventListener("click", () => {
        state.photoPackBrowse = false;
        renderPhotoModal(memorial);
      });
      choices.append(back);
    }
  }

  const OUTDOOR_NOTES = {
    paddock: "Paddock Gate memorials rest on a fence post by the paddock gate, with a lantern hook for keepsakes.",
    pasture: "Pasture memorials rest on a fence post along the pasture fence, with a lantern hook for keepsakes.",
  };

  function syncDoorField() {
    const location = document.querySelector('#add-form input[name="location"]:checked')?.value;
    $("door-style-field").hidden = location !== "barn";
    const note = $("location-note");
    if (note) {
      note.textContent = OUTDOOR_NOTES[location] || "";
      note.hidden = !OUTDOOR_NOTES[location];
    }
  }

  function showCreated(result) {
    const memorial = result.memorial;
    const visitUrl = result.visitUrl || `${location.origin}/#/horse/${memorial.id}`;
    const manageUrl = result.manageUrl || `${location.origin}/#/manage/${memorial.id}/${result.manageToken}`;
    $("share-url").value = visitUrl;
    $("manage-url").value = manageUrl;
    $("share-copy").textContent = `${memorial.horseName} now has a place here. Share the memorial link so family and friends can visit.`;
    const preview = $("email-preview");
    if (result.emailPreview) {
      preview.hidden = false;
      $("email-preview-to").textContent = result.emailPreview.to;
      $("email-preview-subject").textContent = result.emailPreview.subject;
      $("email-preview-body").textContent = result.emailPreview.body;
    } else {
      preview.hidden = true;
    }
    $("share-modal").hidden = false;
    $("visit-share").onclick = () => {
      $("share-modal").hidden = true;
      openMemorial(memorial.id, { walk: true });
    };
  }


  // ---- Memory Video -------------------------------------------------------
  const VIDEO_ACCEPT = "video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm";
  const VIDEO_LIMIT_TEXT = "Up to 15 MB — MP4, MOV, or WebM";

  function videoSlotsOpen(memorial) {
    return Math.max(0, (memorial?.videoLimit || 0) - (memorial?.videos || []).length);
  }

  async function afterVideoChange(updated, message) {
    state.current = updated;
    await refreshList();
    await renderMemorial(updated);
    if (message) toast(message);
  }

  // Renders the Memory Video purchase card and, when a slot is open, the upload form.
  function renderVideoBlock(container, memorial, { errorEl } = {}) {
    if (!container || !memorial) return;
    container.innerHTML = "";
    const item = state.shop?.memoryVideo || { id: "memory-video", name: "Memory Video", priceCents: 399 };
    const open = videoSlotsOpen(memorial);
    const count = (memorial.videos || []).length;
    const head = document.createElement("h3");
    head.className = "memory-video-title";
    head.textContent = "Memory Video · " + formatPrice(item.priceCents);
    container.append(head);

    if (open > 0) {
      const form = document.createElement("form");
      form.className = "memory-video-form";
      const status = document.createElement("p");
      status.className = "note-copy";
      status.textContent = open + " Memory Video " + (open === 1 ? "slot" : "slots") + " ready for " + memorial.horseName + ".";
      const label = document.createElement("label");
      label.textContent = "Choose a short phone video";
      const input = document.createElement("input");
      input.type = "file";
      input.accept = VIDEO_ACCEPT;
      input.name = "video";
      label.append(input);
      const limit = document.createElement("p");
      limit.className = "memory-video-limit";
      limit.textContent = VIDEO_LIMIT_TEXT;
      const preview = document.createElement("video");
      preview.controls = true;
      preview.playsInline = true;
      preview.preload = "metadata";
      preview.className = "memory-video-preview";
      preview.hidden = true;
      const capLabel = document.createElement("label");
      capLabel.className = "extra-photo-caption-label";
      capLabel.hidden = true;
      const capSpan = document.createElement("span");
      capSpan.textContent = "Note for this video";
      const area = document.createElement("textarea");
      area.className = "extra-photo-caption";
      area.rows = 2;
      area.maxLength = 240;
      area.placeholder = "Write a note or memory for this video...";
      capLabel.append(capSpan, area);
      const err = document.createElement("p");
      err.className = "form-error";
      err.hidden = true;
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.className = "solid-btn wide";
      submit.textContent = "Add this video";
      let previewUrl = null;
      input.addEventListener("change", () => {
        const file = input.files?.[0];
        err.hidden = true;
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        if (!file) {
          preview.hidden = true;
          capLabel.hidden = true;
          return;
        }
        if (file.size > 15 * 1024 * 1024) {
          err.hidden = false;
          err.textContent = "That video is too large. " + VIDEO_LIMIT_TEXT + ".";
          input.value = "";
          preview.hidden = true;
          capLabel.hidden = true;
          return;
        }
        previewUrl = URL.createObjectURL(file);
        preview.src = previewUrl;
        preview.hidden = false;
        capLabel.hidden = false;
      });
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const file = input.files?.[0];
        if (!file) {
          err.hidden = false;
          err.textContent = "Please choose a video to add.";
          return;
        }
        submit.disabled = true;
        try {
          const updated = await uploadMemoryVideo(memorial.id, file, area.value.trim());
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          $("photos-modal").hidden = true;
          $("shop-modal").hidden = true;
          await afterVideoChange(updated, "Their Memory Video is now in the photo & memory gallery.");
        } catch (e) {
          err.hidden = false;
          err.textContent = e.message;
        } finally {
          submit.disabled = false;
        }
      });
      form.append(status, label, limit, preview, capLabel, err, submit);
      container.append(form);
    }

    if (open === 0 || count > 0) {
      const card = document.createElement("div");
      card.className = "shop-card memory-video-card boutique-card";
      const art = document.createElement("span");
      art.className = "boutique-art";
      art.setAttribute("aria-hidden", "true");
      art.innerHTML = shopArt("memory-video");
      const copy = document.createElement("span");
      copy.className = "boutique-copy";
      const strong = document.createElement("strong");
      strong.textContent = count > 0 && open === 0 ? "Add another Memory Video" : item.name;
      const span = document.createElement("span");
      span.textContent = item.blurb || "Add a short phone video of them to the photo & memory gallery.";
      const em = document.createElement("em");
      em.textContent = formatPrice(item.priceCents);
      const note = document.createElement("span");
      note.className = "memory-video-limit";
      note.textContent = VIDEO_LIMIT_TEXT;
      const buy = document.createElement("button");
      buy.type = "button";
      buy.className = "solid-btn wide";
      buy.textContent = (state.shop?.preview === false ? "Buy" : "Add") + " Memory Video · " + formatPrice(item.priceCents);
      buy.addEventListener("click", async () => {
        buy.disabled = true;
        try {
          const checkout = await purchaseGift(memorial.id, "memory-video", "");
          if (checkout.checkoutUrl) {
            window.location.href = checkout.checkoutUrl;
            return;
          }
          state.current = checkout.memorial;
          await refreshList();
          await renderMemorial(checkout.memorial);
          renderVideoBlock(container, checkout.memorial, { errorEl });
          toast("Memory Video added. Now choose the clip to upload.");
        } catch (e) {
          if (errorEl) {
            errorEl.hidden = false;
            errorEl.textContent = e.message;
          }
        } finally {
          buy.disabled = false;
        }
      });
      copy.append(strong, span, em, note, buy);
      card.append(art, copy);
      if (open === 0) container.append(card);
      else {
        const details = document.createElement("details");
        details.className = "memory-video-more";
        const summary = document.createElement("summary");
        summary.textContent = "Add another Memory Video slot";
        details.append(summary, card);
        container.append(details);
      }
    }
  }

  function showVideoUploadInShop(memorial) {
    $("shop-grid").hidden = true;
    $("shop-tabs").hidden = true;
    $("shop-checkout").hidden = true;
    const box = $("shop-video-upload");
    box.hidden = false;
    renderVideoBlock(box, memorial, { errorEl: $("shop-error") });
    const back = document.createElement("button");
    back.type = "button";
    back.className = "ghost-btn wide";
    back.textContent = "Back to the shop";
    back.addEventListener("click", () => {
      box.hidden = true;
      $("shop-grid").hidden = false;
      $("shop-tabs").hidden = false;
    });
    box.append(back);
  }



  // ---- $5.99 "Gift a Place in the Barn" e-gift cards -------------------------
  const GIFT_CREDIT_KEY = "gp_gift_card_credit";

  function readGiftCredit() {
    try {
      const value = JSON.parse(localStorage.getItem(GIFT_CREDIT_KEY) || "null");
      return value && value.code ? value : null;
    } catch {
      return null;
    }
  }

  function writeGiftCredit(value) {
    try {
      if (value) localStorage.setItem(GIFT_CREDIT_KEY, JSON.stringify(value));
      else localStorage.removeItem(GIFT_CREDIT_KEY);
    } catch {
      /* ignore */
    }
  }

  function money(cents) {
    return "$" + (Number(cents || 0) / 100).toFixed(2);
  }

  function giftCardShareText(card, url) {
    const lines = [
      "Dear " + card.recipientName + ",",
      "",
      "I'm thinking of you and your sweet horse. I'd love to give you a place in Green Pastures Memorial, where you can create a memorial for your horse in the barn, paddock, or pasture.",
    ];
    if (card.message) lines.push("", '"' + card.message + '"');
    lines.push(
      "",
      "Your gift card includes " + money(card.amountCents) + " in credit toward custom portrait frames, extra photos, ribbons, plushies, or keepsakes.",
      "",
      "Open your gift card: " + url,
      "Gift card code: " + card.code,
      "",
      "With love,",
      card.senderName
    );
    return lines.join("\n");
  }

  function hideGiftCardPanels() {
    $("gift-card-form").hidden = true;
    $("gift-card-confirm").hidden = true;
  }

  function giftCardShopCard() {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "shop-card boutique-card gift-card-shop-card";
    card.innerHTML = '<span class="boutique-art">' + shopArt(GIFT_CARD.id) + '</span><span class="boutique-copy"><strong></strong><span></span><em></em></span>';
    card.querySelector("strong").textContent = formatPrice(GIFT_CARD.priceCents) + " \u2014 " + GIFT_CARD.name;
    card.querySelector(".boutique-copy > span").textContent = GIFT_CARD.blurb;
    card.querySelector("em").textContent = formatPrice(GIFT_CARD.priceCents) + " \u00b7 e-gift card";
    card.addEventListener("click", () => openGiftCardForm());
    return card;
  }

  function openGiftCardForm() {
    state.checkoutItem = null;
    $("shop-grid").hidden = true;
    $("shop-tabs").hidden = true;
    $("shop-checkout").hidden = true;
    $("shop-video-upload").hidden = true;
    $("gift-card-confirm").hidden = true;
    const form = $("gift-card-form");
    form.hidden = false;
    $("gift-card-form-art").innerHTML = shopArt(GIFT_CARD.id);
    $("gift-card-error").hidden = true;
    const formPrice = $("gift-card-form-price");
    if (formPrice) formPrice.textContent = formatPrice(GIFT_CARD.priceCents) + " \u00b7 e-gift card emailed to your friend";
    form.querySelector("button[type=submit]").textContent = state.shop?.preview === false
      ? "Pay with Stripe \u00b7 " + formatPrice(GIFT_CARD.priceCents)
      : "Send Gift Card \u00b7 " + formatPrice(GIFT_CARD.priceCents);
    $("shop-modal").querySelector(".modal-card").scrollTop = 0;
  }

  function backToShopFromGiftCard() {
    hideGiftCardPanels();
    $("shop-grid").hidden = false;
    $("shop-tabs").hidden = false;
  }

  function showGiftCardConfirm(result) {
    const card = result.giftCard;
    const url = result.giftUrl || location.origin + "/#gift=" + card.code;
    state.giftCardResult = { card, url };
    $("shop-grid").hidden = true;
    $("shop-tabs").hidden = true;
    $("shop-checkout").hidden = true;
    $("gift-card-form").hidden = true;
    const box = $("gift-card-confirm");
    box.hidden = false;
    $("gift-card-confirm-art").innerHTML = shopArt(GIFT_CARD.id);
    $("gift-card-confirm-name").textContent = card.recipientName;
    $("gift-card-confirm-email").textContent = card.recipientEmail || "";
    $("gift-card-confirm-code").textContent = card.code;
    const note = $("gift-card-confirm-note");
    note.hidden = !card.message;
    note.textContent = card.message ? "\u201c" + card.message + "\u201d" : "";
    const link = $("gift-card-confirm-link");
    link.href = url;
    link.textContent = url;
    const status = $("gift-card-email-status");
    if (result.emailSent) {
      status.textContent = "Your gift card has been emailed to " + (card.recipientEmail || "the recipient") + ".";
    } else if (result.emailConfigured) {
      status.textContent = "The email could not be sent automatically just now. Use the buttons below to send it yourself.";
    } else {
      status.textContent = "Automatic email is in preview mode until live email is connected. Copy the gift link and note, or open it in your email app to send it yourself.";
    }
    const subject = "A Place in Green Pastures Memorial for Your Horse";
    $("gift-card-mailto").href = "mailto:" + encodeURIComponent(card.recipientEmail || "") + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(giftCardShareText(card, url));
    $("gift-card-copy").textContent = "Copy Gift Link & Note";
    $("shop-modal").querySelector(".modal-card").scrollTop = 0;
  }

  async function syncGiftCreditLine() {
    const line = $("gift-credit-applied");
    if (!line) return;
    const credit = readGiftCredit();
    if (!credit) {
      line.hidden = true;
      return;
    }
    try {
      const result = await checkGiftCard(credit.code);
      if (!result.usable) {
        writeGiftCredit(null);
        line.hidden = true;
        return;
      }
      writeGiftCredit({ code: result.giftCard.code, remainingCents: result.giftCard.remainingCents });
      line.hidden = false;
      line.textContent = money(result.giftCard.remainingCents) + " Gift Credit Applied \u00b7 " + result.giftCard.code;
    } catch {
      line.hidden = true;
    }
  }

  function bindGiftCards() {
    $("gift-card-back").addEventListener("click", backToShopFromGiftCard);
    $("gift-card-done").addEventListener("click", backToShopFromGiftCard);
    $("gift-card-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const payload = {
        recipientName: form.recipientName.value.trim(),
        recipientEmail: form.recipientEmail.value.trim(),
        senderName: form.senderName.value.trim(),
        message: form.message.value.trim(),
      };
      const err = $("gift-card-error");
      const fail = (text) => {
        err.hidden = false;
        err.textContent = text;
      };
      err.hidden = true;
      if (!payload.recipientName) return fail("Please enter the recipient's name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.recipientEmail)) return fail("Please enter a valid email address for the recipient.");
      if (!payload.senderName) return fail("Please enter your name.");
      const submit = form.querySelector("button[type=submit]");
      submit.disabled = true;
      try {
        const result = await checkoutGiftCard(payload);
        if (result.checkoutUrl) {
          window.location.href = result.checkoutUrl;
          return;
        }
        form.reset();
        showGiftCardConfirm(result);
      } catch (e) {
        fail(e.message);
      } finally {
        submit.disabled = false;
      }
    });
    $("gift-card-copy").addEventListener("click", async () => {
      const saved = state.giftCardResult;
      if (!saved) return;
      const text = giftCardShareText(saved.card, saved.url);
      try {
        await navigator.clipboard.writeText(text);
        $("gift-card-copy").textContent = "Copied!";
      } catch {
        toast("Copy this link: " + saved.url);
      }
    });

    const closeRecipient = () => {
      $("gift-recipient-modal").hidden = true;
      if (/^#gift=/.test(location.hash)) history.replaceState(null, "", location.pathname);
    };
    $("gift-recipient-close").addEventListener("click", closeRecipient);
    $("gift-recipient-walk").addEventListener("click", closeRecipient);
    $("gift-recipient-modal").addEventListener("click", (event) => {
      if (event.target === $("gift-recipient-modal")) closeRecipient();
    });
    $("gift-recipient-place").addEventListener("click", () => {
      const card = state.recipientGiftCard;
      if (card && card.status === "active" && card.remainingCents > 0) {
        writeGiftCredit({ code: card.code, remainingCents: card.remainingCents });
      }
      closeRecipient();
      openAdd();
    });
  }

  async function showGiftCardReturn(result) {
    await openShop(null);
    showGiftCardConfirm(result);
  }

  async function openGiftRecipient(code) {
    $("welcome-modal").hidden = true;
    const modal = $("gift-recipient-modal");
    $("gift-recipient-art").innerHTML = shopArt(GIFT_CARD.id);
    try {
      const { giftCard } = await fetchGiftCard(code);
      state.recipientGiftCard = giftCard;
      $("gift-recipient-sender").textContent = giftCard.senderName;
      $("gift-recipient-sender2").textContent = giftCard.senderName;
      $("gift-recipient-name").textContent = giftCard.recipientName;
      const msg = $("gift-recipient-message");
      msg.hidden = !giftCard.message;
      msg.textContent = giftCard.message ? "\u201c" + giftCard.message + "\u201d" : "";
      const usable = giftCard.status === "active" && giftCard.remainingCents > 0;
      $("gift-recipient-credit").textContent = money(usable ? giftCard.remainingCents : giftCard.amountCents) + " Barn Keepsake Credit";
      $("gift-recipient-code").textContent = giftCard.code;
      const status = $("gift-recipient-status");
      status.hidden = usable;
      status.textContent = usable ? "" : "This gift card's keepsake credit has already been used. You are still warmly invited to give your horse a place.";
      modal.hidden = false;
    } catch (e) {
      state.recipientGiftCard = null;
      toast(e.message || "That gift card could not be found.");
    }
  }

  // Gentle keepsake invitation after 10 seconds of reading a horse's memorial.
  const PROMPT_DELAY_MS = 10000;
  const promptState = { timer: null, horseId: null, done: false };

  function clearPromptTimer() {
    if (promptState.timer) clearTimeout(promptState.timer);
    promptState.timer = null;
  }

  function hideKeepsakePrompt() {
    const modal = $('keepsake-prompt');
    if (modal) modal.hidden = true;
  }

  // Stop the pending popup; optionally don't show it again during this memorial visit.
  function cancelKeepsakePrompt(markDone = false) {
    clearPromptTimer();
    if (markDone) promptState.done = true;
    hideKeepsakePrompt();
  }

  function endKeepsakeVisit() {
    clearPromptTimer();
    hideKeepsakePrompt();
    promptState.horseId = null;
    promptState.done = false;
  }

  function otherModalOpen() {
    return [...document.querySelectorAll(".modal")].some((m) => !m.hidden && m.id !== "keepsake-prompt");
  }

  function scheduleKeepsakePrompt(memorial) {
    clearPromptTimer();
    hideKeepsakePrompt();
    if (promptState.horseId !== memorial.id) {
      promptState.horseId = memorial.id;
      promptState.done = false;
    }
    if (promptState.done) return;
    const attempt = () => {
      promptState.timer = null;
      if (promptState.done || promptState.horseId !== memorial.id) return;
      if ($('memorial-panel').hidden || state.current?.id !== memorial.id) return;
      if (otherModalOpen()) {
        // Something else is open; check again shortly while the memorial is still being read.
        promptState.timer = setTimeout(attempt, 1500);
        return;
      }
      showKeepsakePrompt(state.current || memorial);
    };
    promptState.timer = setTimeout(attempt, PROMPT_DELAY_MS);
  }

  function showKeepsakePrompt(memorial) {
    const modal = $('keepsake-prompt');
    if (!modal || !memorial) return;
    promptState.done = true; // only once per memorial visit
    modal.querySelector("#keepsake-title").textContent = 'Remember ' + memorial.horseName;
    modal.querySelector("#keepsake-copy").textContent = 'Would you like to leave a keepsake for ' + memorial.horseName + '?';
    modal.querySelector("#keepsake-note").textContent = 'Leave a Memorial Note · ' + formatPrice(MEMORIAL_NOTE.priceCents);
    modal.querySelector("#keepsake-gift").textContent = "Leave a Gift / Item";
    modal.hidden = false;
  }

  function bindKeepsakePrompt() {
    const modal = $('keepsake-prompt');
    if (!modal) return;
    const dismiss = () => { promptState.done = true; hideKeepsakePrompt(); };
    modal.querySelector("#keepsake-later").addEventListener("click", dismiss);
    modal.querySelector("#keepsake-close").addEventListener("click", dismiss);
    modal.addEventListener("click", (event) => { if (event.target === modal) dismiss(); });
    modal.querySelector("#keepsake-note").addEventListener("click", () => {
      hideKeepsakePrompt();
      if (state.current) openMemorialNoteCheckout(state.current);
    });
    modal.querySelector("#keepsake-gift").addEventListener("click", () => {
      hideKeepsakePrompt();
      if (state.current) openShop(state.current);
    });
  }

  async function openShop(memorial) {
    cancelKeepsakePrompt(true);
    state.current = memorial;
    await syncPaymentCopy();
    state.checkoutItem = null;
    $("shop-checkout").hidden = true;
    $("shop-video-upload").hidden = true;
    hideGiftCardPanels();
    $("shop-grid").hidden = false;
    $("shop-tabs").hidden = false;
    $("shop-modal").hidden = false;
    $("shop-title").textContent = memorial?.horseName ? `Tack & Tribute Shop for ${memorial.horseName}` : "Tack & Tribute Shop";
    renderShop();
  }

  // Open the shop straight into the $1.99 Memorial Note checkout (name + tribute text).
  async function openMemorialNoteCheckout(memorial) {
    cancelKeepsakePrompt(true);
    await openShop(memorial);
    if (state.shopCategory === "notes") state.shopCategory = "western";
    renderShop();
    beginCheckout(MEMORIAL_NOTE);
  }

  function beginCheckout(item) {
    state.checkoutItem = item;
    const isNote = Boolean(memorialNoteItem(item.id));
    $("shop-grid").hidden = true;
    $("shop-tabs").hidden = true;
    $("shop-video-upload").hidden = true;
    hideGiftCardPanels();
    syncGiftCreditLine();
    $("shop-checkout").hidden = false;
    $("checkout-art").innerHTML = shopArt(item.id);
    $("checkout-item").textContent = isNote && state.current?.horseName ? `${item.name} for ${state.current.horseName}` : item.name;
    $("checkout-price").textContent = isNote
      ? `${formatPrice(item.priceCents)} · a signed note kept in their Memorial Notes`
      : `${formatPrice(item.priceCents)} · one-time gift`;
    const noteField = $("note-message-field");
    noteField.hidden = !isNote;
    const textarea = noteField.querySelector("textarea");
    textarea.required = isNote;
    if (!isNote) textarea.value = "";
    $("shop-checkout").querySelector("button[type=submit]").textContent = state.shop?.preview === false
      ? "Pay with Stripe"
      : isNote ? `Leave this note · ${formatPrice(item.priceCents)}` : "Place this gift";
    $("shop-error").hidden = true;
    if (isNote) setTimeout(() => textarea.focus({ preventScroll: true }), 50);
  }

  function frameClass(memorial) {
    const style = memorial?.frameStyle || "black-iron";
    return ["gold", "silver", "custom"].includes(style) ? `frame-${style}` : "frame-black-iron";
  }

  // Frame upgrade cards: gold and silver are simple, custom color adds swatches + a color picker.
  function frameShopCard(item, memorial) {
    const card = document.createElement("div");
    card.className = "shop-card frame-shop-card";
    const head = document.createElement("div");
    head.className = "frame-shop-head";
    const preview = document.createElement("span");
    preview.className = `frame-preview frame-${item.frameStyle} boutique-art`;
    preview.innerHTML = shopArt(item.id);
    preview.setAttribute("aria-hidden", "true");
    const text = document.createElement("div");
    text.innerHTML = "<strong></strong><span></span><em></em>";
    text.querySelector("strong").textContent = item.name;
    text.querySelector("span").textContent = item.blurb;
    text.querySelector("em").textContent = formatPrice(item.priceCents);
    head.append(preview, text);
    card.append(head);

    let chosen = FRAME_SWATCHES[0].color;
    if (item.customColor) {
      const row = document.createElement("div");
      row.className = "frame-swatches";
      row.setAttribute("role", "radiogroup");
      row.setAttribute("aria-label", "Frame color");
      const pickerLabel = document.createElement("label");
      pickerLabel.className = "frame-custom-pick";
      const picker = document.createElement("input");
      picker.type = "color";
      picker.value = chosen;
      picker.setAttribute("aria-label", "Choose your own frame color");
      const pickerText = document.createElement("span");
      pickerText.textContent = "Pick your own";
      pickerLabel.append(picker, pickerText);
      const buttons = [];
      const select = (color, source) => {
        chosen = color.toLowerCase();
        preview.style.setProperty("--frame-color", chosen);
        buttons.forEach((b) => b.setAttribute("aria-checked", String(source === b)));
        pickerLabel.classList.toggle("active", source === picker);
      };
      FRAME_SWATCHES.forEach((swatch) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "frame-swatch";
        b.style.background = swatch.color;
        b.title = swatch.name;
        b.setAttribute("role", "radio");
        b.setAttribute("aria-label", swatch.name);
        b.setAttribute("aria-checked", "false");
        b.addEventListener("click", () => select(swatch.color, b));
        buttons.push(b);
        row.append(b);
      });
      picker.addEventListener("input", () => select(picker.value, picker));
      row.append(pickerLabel);
      card.append(row);
      select(chosen, buttons[0]);
    }

    const buy = document.createElement("button");
    buy.type = "button";
    buy.className = "solid-btn wide frame-buy";
    const refreshBuy = () => {
      const same = memorial?.frameStyle === item.frameStyle &&
        (!item.customColor || (memorial.frameColor || "").toLowerCase() === chosen);
      buy.textContent = same ? "Current frame" : `Choose ${item.name} · ${formatPrice(item.priceCents)}`;
      buy.disabled = same;
    };
    if (item.customColor) {
      card.querySelectorAll(".frame-swatch, .frame-custom-pick input").forEach((el) =>
        el.addEventListener(el.tagName === "INPUT" ? "input" : "click", refreshBuy)
      );
    }
    refreshBuy();
    buy.addEventListener("click", () => {
      state.checkoutItem = item;
      state.checkoutFrameColor = item.customColor ? chosen : null;
      $("shop-grid").hidden = true;
      $("shop-tabs").hidden = true;
      hideGiftCardPanels();
      syncGiftCreditLine();
      $("shop-checkout").hidden = false;
      $("checkout-art").innerHTML = shopArt(item.id);
      $("note-message-field").hidden = true;
      $("checkout-item").textContent = item.customColor ? `${item.name} (${chosen})` : item.name;
      $("checkout-price").textContent = `${formatPrice(item.priceCents)} · one-time frame upgrade`;
      $("shop-checkout").querySelector("button[type=submit]").textContent = state.shop?.preview === false
        ? "Pay with Stripe"
        : "Upgrade this frame";
      $("shop-error").hidden = true;
    });
    card.append(buy);
    return card;
  }

  function memorialNoteCard(memorial) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "shop-card boutique-card memorial-note-shop-card";
    card.innerHTML = `<span class="boutique-art">${shopArt("memorial-note")}</span><span class="boutique-copy"><strong></strong><span></span><em></em></span>`;
    card.querySelector("strong").textContent = memorial?.horseName ? `Leave a Memorial Note for ${memorial.horseName}` : MEMORIAL_NOTE.name;
    card.querySelector(".boutique-copy > span").textContent = MEMORIAL_NOTE.blurb;
    card.querySelector("em").textContent = formatPrice(MEMORIAL_NOTE.priceCents);
    card.addEventListener("click", () => beginCheckout(MEMORIAL_NOTE));
    return card;
  }

  function renderShop() {
    const tabs = $("shop-tabs");
    tabs.innerHTML = "";
    state.shop.categories.forEach((category) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = category.label;
      btn.className = category.id === state.shopCategory ? "active" : "";
      btn.addEventListener("click", () => {
        state.shopCategory = category.id;
        renderShop();
      });
      tabs.append(btn);
    });
    const grid = $("shop-grid");
    grid.innerHTML = "";
    if (state.shopCategory === "media") {
      const note = document.createElement("p");
      note.className = "note-copy";
      note.textContent = "Extra memory photos and short Memory Videos for " + (state.current?.horseName || "this horse") + "'s photo & memory gallery. The main portrait stays free.";
      grid.append(note);
      const photos = document.createElement("div");
      photos.className = "shop-card memory-video-card";
      photos.classList.add("boutique-card");
      photos.innerHTML = `<span class="boutique-art">${shopArt("extra-photos")}</span><span class="boutique-copy"><strong>Extra Memory Photos</strong><span>Add more photos beside the free main portrait, each with its own note.</span><em>from $1.99</em></span>`;
      const photoBtn = document.createElement("button");
      photoBtn.type = "button";
      photoBtn.className = "solid-btn wide";
      photoBtn.textContent = "See photo packs";
      photoBtn.addEventListener("click", () => {
        $("shop-modal").hidden = true;
        if (state.current) openPhotoModal(state.current);
      });
      photos.append(photoBtn);
      grid.append(photos);
      const videoBox = document.createElement("div");
      videoBox.className = "memory-video-block";
      grid.append(videoBox);
      renderVideoBlock(videoBox, state.current, { errorEl: $("shop-error") });
      return;
    }
    if (state.shopCategory === "gift-cards") {
      const note = document.createElement("p");
      note.className = "note-copy";
      note.textContent = "Send a friend a heartfelt e-gift card inviting them to give their horse a place in Green Pastures Memorial.";
      grid.append(note);
      grid.append(giftCardShopCard());
      const credit = readGiftCredit();
      if (credit) {
        const have = document.createElement("p");
        have.className = "note-copy gift-credit-have";
        have.textContent = "You have a gift card saved (" + credit.code + "). Its keepsake credit is applied automatically when you place a shop gift.";
        grid.append(have);
      }
      return;
    }
    if (state.shopCategory === "plushies") {
      const note = document.createElement("p");
      note.className = "note-copy";
      note.textContent = "Soft sitting horse plushies in every classic coat color, set at the base of their stall door or fence post.";
      grid.append(note);
    }
    if (state.shopCategory === "notes") {
      const note = document.createElement("p");
      note.className = "note-copy";
      note.textContent = "Leave a signed tribute note for " + (state.current?.horseName || "this horse") + ". It is kept in their Memorial Notes keepsake section for everyone who visits.";
      grid.append(note);
      grid.append(memorialNoteCard(state.current));
      const existing = state.current?.memorialNotes || [];
      if (existing.length) {
        const see = document.createElement("button");
        see.type = "button";
        see.className = "ghost-btn wide";
        see.textContent = `See the ${existing.length} memorial note${existing.length === 1 ? "" : "s"} already left`;
        see.addEventListener("click", () => {
          $("shop-modal").hidden = true;
          $("memorial-notes")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        grid.append(see);
      }
      return;
    }
    if (state.shopCategory === "frames") {
      const note = document.createElement("p");
      note.className = "note-copy frame-shop-note";
      const style = state.current?.frameStyle || "black-iron";
      const label = { "black-iron": "the free matte black iron frame", gold: "the Brushed Gold Frame", silver: "the Sterling Silver Frame", custom: "a Custom Color Frame" }[style];
      note.textContent = `Every portrait starts in the free matte black iron frame. ${state.current ? `${state.current.horseName} currently has ${label}.` : ""}`;
      grid.append(note);
      (state.shop.frames || []).forEach((item) => grid.append(frameShopCard(item, state.current)));
      return;
    }
    [...state.shop.items, ...(state.shop.plushies || [])]
      .filter((item) => item.category === state.shopCategory)
      .forEach((item) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "shop-card boutique-card";
        card.innerHTML = `<span class="boutique-art">${shopArt(item.id)}</span><span class="boutique-copy"><strong></strong><span></span><em></em></span>`;
        card.querySelector("strong").textContent = item.name;
        card.querySelector(".boutique-copy > span").textContent = item.blurb;
        card.querySelector("em").textContent = formatPrice(item.priceCents);
        card.addEventListener("click", () => beginCheckout(item));
        grid.append(card);
      });
  }

  async function openManage(id, token) {
    const data = await fetchManagedMemorial(id, token);
    saveEditKey(id, token);
    const form = $("manage-form");
    form.memorialId.value = id;
    form.token.value = token;
    form.horseName.value = data.memorial.horseName;
    form.barnName.value = data.memorial.barnName || "";
    form.birthYear.value = data.memorial.birthYear || "";
    form.passingYear.value = data.memorial.passingYear || "";
    form.tribute.value = data.memorial.tribute || "";
    form.email.value = data.email || "";
    form.emailUpdates.checked = Boolean(data.emailUpdates);
    form.goldenGlow.checked = Boolean(data.memorial.goldenGlow);
    form.isHeartHorse.checked = Boolean(data.memorial.isHeartHorse);
    if (form.countryCode) form.countryCode.value = data.memorial.countryCode || "";
    const door = form.querySelector(`input[name="doorStyle"][value="${data.memorial.doorStyle}"]`);
    if (door) door.checked = true;
    $("manage-door-field").hidden = data.memorial.location !== "barn";
    $("restore-memorial").hidden = !data.removed;
    $("remove-memorial").hidden = Boolean(data.removed);
    $("manage-lede").textContent = data.removed
      ? "This memorial is hidden. You can restore it from this private link."
      : "This private page is only for the person who created the memorial.";
    $("manage-error").hidden = true;
    $("manage-modal").hidden = false;
  }

  function openLegal(which) {
    $(`${which}-modal`).hidden = false;
    history.replaceState(null, "", `#/${which}`);
  }

  async function openDirectory(tab) {
    state.directoryTab = tab;
    $("memorial-panel").hidden = true;
    endKeepsakeVisit();
    $("directory").hidden = false;
    if (!state.memorials.length) {
      try {
        state.memorials = await fetchMemorials();
      } catch {
        /* keep whatever we have */
      }
    }
    await renderDirectory($("horse-search").value);
  }

  $("btn-horses").addEventListener("click", () => openDirectory("all"));
  $("btn-saved").addEventListener("click", () => openDirectory("saved"));
  document.querySelectorAll("[data-dir-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      state.directoryTab = tab.dataset.dirTab === "saved" ? "saved" : "all";
      renderDirectory($("horse-search").value);
    });
  });
  $("memorial-save").addEventListener("click", () => {
    const memorial = state.current;
    if (!memorial) return;
    const saved = readSavedIds().includes(String(memorial.id));
    setSaved(memorial.id, !saved);
    toast(saved ? `${memorial.horseName} removed from your saved memorials` : `${memorial.horseName} is saved here`);
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== SAVED_KEY) return;
    syncSavedCount();
    syncMemorialSave();
    if (!$("directory").hidden) renderDirectory($("horse-search").value);
  });
  syncSavedCount();
  bindKeepsakePrompt();
  bindGiftCards();
  $("btn-add").addEventListener("click", () => openAdd());
  $("horse-search").addEventListener("input", (event) => renderDirectory(event.target.value));

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const which = btn.dataset.close;
      if (which === "directory") $("directory").hidden = true;
      if (which === "memorial") {
        $("memorial-panel").hidden = true;
        endKeepsakeVisit();
        history.replaceState(null, "", location.pathname);
      }
      if (which === "add") $("add-modal").hidden = true;
      if (which === "report") $("report-modal").hidden = true;
      if (which === "share") $("share-modal").hidden = true;
      if (which === "shop") $("shop-modal").hidden = true;
      if (which === "photos") $("photos-modal").hidden = true;
      if (which === "manage") $("manage-modal").hidden = true;
      if (which === "privacy") $("privacy-modal").hidden = true;
      if (which === "terms") $("terms-modal").hidden = true;
      if (which === "welcome") dismissWelcome();
    });
  });

  document.querySelectorAll("[data-open]").forEach((btn) => {
    btn.addEventListener("click", () => openLegal(btn.dataset.open));
  });

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      world.jumpTo(btn.dataset.jump);
      setPlace(btn.dataset.jump);
    });
  });

  document.querySelectorAll("[data-nudge]").forEach((btn) => {
    btn.addEventListener("click", () => world.nudge(btn.dataset.nudge));
  });

  document.querySelectorAll('#add-form input[name="location"]').forEach((input) => {
    input.addEventListener("change", syncDoorField);
  });
  document.querySelectorAll('#add-form input[name="photoPack"]').forEach((input) => {
    input.addEventListener("change", syncPhotoPackField);
  });
  $("add-form").extraPhotos.addEventListener("change", syncPhotoPackField);
  $("extra-photo-form").photos.addEventListener("change", (event) => {
    const memorial = state.current;
    const remaining = memorial
      ? Math.max(0, (memorial.extraPhotoLimit || 0) - (memorial.extraPhotos || []).length)
      : 0;
    renderExtraDrafts($("modal-extra-drafts"), event.currentTarget.files || [], remaining);
  });

  $("extra-photo-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.current) return;
    const files = [...(event.currentTarget.photos.files || [])];
    $("photos-error").hidden = true;
    if (!files.length) {
      $("photos-error").hidden = false;
      $("photos-error").textContent = "Please choose at least one photo.";
      return;
    }
    try {
      let updated = state.current;
      const remaining = Math.max(0, updated.extraPhotoLimit - updated.extraPhotos.length);
      const captions = draftCaptions($("modal-extra-drafts"));
      let fileIndex = 0;
      for (const file of files.slice(0, remaining)) {
        updated = await uploadExtraPhoto(updated.id, await resizePhoto(file), captions[fileIndex] || "");
        fileIndex += 1;
      }
      event.currentTarget.reset();
      renderExtraDrafts($("modal-extra-drafts"), [], 0);
      state.current = updated;
      state.photoPackBrowse = false;
      $("photos-modal").hidden = true;
      await refreshList();
      await renderMemorial(updated);
      toast("The extra photos are on their memorial.");
    } catch (err) {
      $("photos-error").hidden = false;
      $("photos-error").textContent = err.message;
    }
  });

  $("add-form").photo.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    const preview = $("photo-preview");
    if (!file) {
      preview.hidden = true;
      preview.innerHTML = "";
      return;
    }
    preview.hidden = false;
    preview.innerHTML = `<img alt="Selected portrait" src="${URL.createObjectURL(file)}" />`;
  });

  $("add-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = $("add-error");
    error.hidden = true;
    $("add-submit").disabled = true;
    try {
      const data = new FormData();
      data.set("horseName", form.horseName.value);
      data.set("barnName", form.barnName.value);
      data.set("birthYear", form.birthYear.value);
      data.set("passingYear", form.passingYear.value);
      data.set("tribute", form.tribute.value);
      data.set("location", form.location.value);
      data.set("doorStyle", form.doorStyle.value);
      data.set("goldenGlow", form.goldenGlow.checked ? "1" : "0");
      data.set("isHeartHorse", form.isHeartHorse.checked ? "1" : "0");
      data.set("countryCode", form.countryCode ? form.countryCode.value : "");
      data.set("email", form.email.value);
      data.set("emailUpdates", form.emailUpdates.checked ? "1" : "0");
      const file = form.photo.files?.[0];
      if (file) data.set("photo", await resizePhoto(file));
      const result = await createMemorial(data);
      saveEditKey(result.memorial.id, result.manageToken);
      const packId = form.photoPack.value;
      const extraFiles = [...(form.extraPhotos.files || [])];
      let extraError = "";
      if (packId) {
        try {
          const checkout = await purchasePhotoPack(result.memorial.id, packId);
          if (checkout.checkoutUrl) {
            sessionStorage.setItem(
              "greenpastures.createdCheckout",
              JSON.stringify({
                memorialId: result.memorial.id,
                manageToken: result.manageToken,
                emailPreview: result.emailPreview || null,
              })
            );
            window.location.href = checkout.checkoutUrl;
            return;
          }
          const limit = packId === "album-six" ? 6 : 1;
          const captions = draftCaptions($("add-extra-drafts"));
          let extraIndex = 0;
          for (const extra of extraFiles.slice(0, limit)) {
            await uploadExtraPhoto(result.memorial.id, await resizePhoto(extra), captions[extraIndex] || "");
            extraIndex += 1;
          }
        } catch (err) {
          extraError = err.message;
        }
      }
      form.reset();
      syncPhotoPackField();
      renderExtraDrafts($("add-extra-drafts"), [], 0);
      $("photo-preview").hidden = true;
      $("add-modal").hidden = true;
      await refreshList();
      showCreated(result);
      world.focusMemorial(result.memorial.id);
      if (extraError) toast(extraError);
    } catch (err) {
      error.hidden = false;
      error.textContent = err.message;
    } finally {
      $("add-submit").disabled = false;
    }
  });

  $("copy-share").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("share-url").value);
      toast("Memorial link copied.");
    } catch {
      $("share-url").select();
    }
  });

  $("copy-manage").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("manage-url").value);
      toast("Private edit link copied.");
    } catch {
      $("manage-url").select();
    }
  });

  $("shop-back").addEventListener("click", () => {
    hideGiftCardPanels();
    $("shop-checkout").hidden = true;
    $("shop-video-upload").hidden = true;
    $("shop-grid").hidden = false;
    $("shop-tabs").hidden = false;
  });

  $("photo-back").addEventListener("click", () => {
    state.checkoutPack = null;
    if (state.current) renderPhotoModal(state.current);
  });

  $("photo-more-packs").addEventListener("click", () => {
    state.photoPackBrowse = true;
    if (state.current) renderPhotoModal(state.current);
  });

  $("photo-checkout").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.current || !state.checkoutPack) return;
    $("photos-error").hidden = true;
    try {
      const checkout = await purchasePhotoPack(state.current.id, state.checkoutPack.id);
      if (checkout.checkoutUrl) {
        window.location.href = checkout.checkoutUrl;
        return;
      }
      const updated = checkout.memorial;
      state.current = updated;
      state.checkoutPack = null;
      state.photoPackBrowse = false;
      await refreshList();
      renderPhotoModal(updated);
      toast("Photo pack added.");
    } catch (err) {
      $("photos-error").hidden = false;
      $("photos-error").textContent = err.message;
    }
  });

  $("shop-checkout").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.current || !state.checkoutItem) return;
    $("shop-error").hidden = true;
    try {
      const isNote = Boolean(memorialNoteItem(state.checkoutItem.id));
      const noteMessage = isNote ? event.currentTarget.noteMessage.value.trim() : null;
      if (isNote && !noteMessage) {
        $("shop-error").hidden = false;
        $("shop-error").textContent = "Please write a few words for your memorial note.";
        return;
      }
      const checkout = await purchaseGift(
        state.current.id,
        state.checkoutItem.id,
        event.currentTarget.gifterName.value,
        frameItem(state.checkoutItem.id)?.customColor ? state.checkoutFrameColor : null,
        noteMessage,
        !$("gift-credit-applied").hidden ? readGiftCredit()?.code || null : null
      );
      let creditNote = "";
      if (checkout.giftCreditAppliedCents) {
        const left = Number(checkout.giftCard?.remainingCents || 0);
        if (left > 0) writeGiftCredit({ code: checkout.giftCard.code, remainingCents: left });
        else writeGiftCredit(null);
        creditNote = " " + money(checkout.giftCreditAppliedCents) + " of your gift card credit was used" + (left > 0 ? " (" + money(left) + " left)." : ".");
      }
      if (checkout.checkoutUrl) {
        window.location.href = checkout.checkoutUrl;
        return;
      }
      const updated = checkout.memorial;
      state.current = updated;
      const boughtVideo = state.checkoutItem.id === "memory-video";
      const boughtNote = Boolean(memorialNoteItem(state.checkoutItem.id));
      if (boughtNote) event.currentTarget.noteMessage.value = "";
      state.current = updated;
      await refreshList();
      await renderMemorial(updated);
      if (boughtVideo) {
        showVideoUploadInShop(updated);
        toast("Memory Video added. Now choose the clip to upload." + creditNote);
        return;
      }
      $("shop-modal").hidden = true;
      if (boughtNote) {
        $("memorial-notes")?.scrollIntoView({ behavior: "smooth", block: "start" });
        toast("Your memorial note has been placed with love." + creditNote);
        return;
      }
      toast(
        plushItem(state.checkoutItem.id)
          ? "Your plush horse is now sitting at the base of their place."
          : frameItem(state.checkoutItem.id)
          ? "Their portrait frame has been upgraded."
          : isRibbonItem(state.checkoutItem.id)
            ? "Your ribbon is now hanging beneath their nameplate."
          : isHangingItem(state.checkoutItem.id)
            ? "Your gift is now hanging beside their portrait."
            : "Your gift is now beside their place."
      ) + creditNote;
    } catch (err) {
      $("shop-error").hidden = false;
      $("shop-error").textContent = err.message;
    }
  });

  $("manage-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    $("manage-error").hidden = true;
    try {
      const data = new FormData();
      data.set("token", form.token.value);
      data.set("horseName", form.horseName.value);
      data.set("barnName", form.barnName.value);
      data.set("birthYear", form.birthYear.value);
      data.set("passingYear", form.passingYear.value);
      data.set("tribute", form.tribute.value);
      data.set("doorStyle", form.doorStyle.value || "classic-oak");
      data.set("goldenGlow", form.goldenGlow.checked ? "1" : "0");
      data.set("isHeartHorse", form.isHeartHorse.checked ? "1" : "0");
      data.set("countryCode", form.countryCode ? form.countryCode.value : "");
      data.set("email", form.email.value);
      data.set("emailUpdates", form.emailUpdates.checked ? "1" : "0");
      const file = form.photo.files?.[0];
      if (file) data.set("photo", await resizePhoto(file));
      const result = await updateMemorial(form.memorialId.value, data);
      $("manage-modal").hidden = true;
      await refreshList();
      await openMemorial(result.memorial.id, { walk: true });
      toast("Their memorial was updated.");
    } catch (err) {
      $("manage-error").hidden = false;
      $("manage-error").textContent = err.message;
    }
  });

  $("remove-memorial").addEventListener("click", async () => {
    const form = $("manage-form");
    try {
      await removeMemorial(form.memorialId.value, form.token.value);
      $("manage-modal").hidden = true;
      $("memorial-panel").hidden = true;
      await refreshList();
      world.jumpTo("barn");
      toast("This memorial is hidden. You can restore it from the private edit link for 30 days.");
    } catch (err) {
      $("manage-error").hidden = false;
      $("manage-error").textContent = err.message;
    }
  });

  $("restore-memorial").addEventListener("click", async () => {
    const form = $("manage-form");
    try {
      const result = await restoreMemorial(form.memorialId.value, form.token.value);
      $("manage-modal").hidden = true;
      await refreshList();
      await openMemorial(result.memorial.id, { walk: true });
      toast("Their place is visible again.");
    } catch (err) {
      $("manage-error").hidden = false;
      $("manage-error").textContent = err.message;
    }
  });

  $("report-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    $("report-error").hidden = true;
    try {
      await sendReport({
        targetType: form.targetType.value,
        targetId: form.targetId.value,
        reason: form.reason.value,
        details: form.details.value,
      });
      $("report-ok").hidden = false;
    } catch (err) {
      $("report-error").hidden = false;
      $("report-error").textContent = err.message;
    }
  });

  // Henry's welcome shows on every page load; closing it only hides it for this visit.
  function dismissWelcome() {
    const modal = $("welcome-modal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
  }

  function maybeShowWelcome() {
    const modal = $("welcome-modal");
    if (!modal) return false;
    if (location.hash && location.hash !== "#") return false;
    if (new URLSearchParams(location.search).has("checkout")) return false;
    modal.hidden = false;
    $("welcome-enter").focus();
    return true;
  }

  $("welcome-enter").addEventListener("click", () => dismissWelcome());
  $("welcome-place").addEventListener("click", () => {
    dismissWelcome();
    openAdd();
  });
  $("welcome-modal").addEventListener("click", (event) => {
    if (event.target === $("welcome-modal")) dismissWelcome();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("welcome-modal").hidden) dismissWelcome();
  });

  const coarse = window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 721;
  $("mobile-nav").hidden = !coarse;
  $("hint").textContent = coarse
    ? "Tap the ground to walk · Tap a photo or stall to visit"
    : "WASD or arrows to walk · Drag to look · Click a memorial";

  setTimeout(() => $("hint").classList.add("fade"), 7000);

  return {
    state,
    refreshList,
    openMemorial,
    openAdd,
    openManage,
    openLegal,
    setPlace,
    toast,
    restoreCreatedCheckout() {
      const raw = sessionStorage.getItem("greenpastures.createdCheckout");
      if (!raw) return false;
      sessionStorage.removeItem("greenpastures.createdCheckout");
      try {
        const created = JSON.parse(raw);
        if (!created?.memorialId || !created?.manageToken) return false;
        const memorial = state.memorials.find((item) => item.id === created.memorialId);
        if (!memorial) return false;
        showCreated({
          memorial,
          manageToken: created.manageToken,
          emailPreview: created.emailPreview,
        });
        return true;
      } catch {
        return false;
      }
    },
    async finishCheckout(sessionId) {
      const result = await confirmCheckout(sessionId);
      if (result.kind === "gift_card") {
        await showGiftCardReturn(result);
        return true;
      }
      await refreshList();
      const restored = this.restoreCreatedCheckout();
      if (!restored && result.memorial) await openMemorial(result.memorial.id, { walk: true });
      toast(
        result.kind === "photo_pack"
          ? "Payment received. You can add the extra photos now."
          : "Payment received. Your gift is now with their memorial."
      );
      if (result.kind === "photo_pack" && result.memorial) openPhotoModal(result.memorial);
      if (result.memorial?.gifts?.some?.((g) => g.itemId === "memory-video") && videoSlotsOpen(result.memorial) > 0 && result.memorial) {
        await openPhotoModal(result.memorial);
      }
      return true;
    },
    async unsubscribe(id, token) {
      await unsubscribeMemorial(id, token);
      toast("You are unsubscribed from Green Pastures updates.");
    },
    loaderDelay() {
      return Math.max(0, 2200 - performance.now());
    },
    hideLoader() {
      // Keep the galloping horses visible for at least ~2s so visitors see them.
      const wait = Math.max(0, 2200 - performance.now());
      setTimeout(() => {
        $("loader").classList.add("done");
        setTimeout(() => {
          $("loader").hidden = true;
        }, 700);
      }, wait);
    },
    maybeShowWelcome,
    openGiftRecipient,
    showGiftCardConfirm,
    showGiftCardReturn,
  };
}
