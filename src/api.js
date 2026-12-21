async function parse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Something went quiet for a moment. Please try again.");
  }
  return data;
}

export async function fetchMemorials() {
  const data = await parse(await fetch("/api/memorials"));
  return data.memorials;
}

export async function fetchMemorial(id) {
  const data = await parse(await fetch(`/api/memorials/${id}`));
  return data.memorial;
}

export async function createMemorial(formData) {
  return parse(await fetch("/api/memorials", { method: "POST", body: formData }));
}

export async function fetchManagedMemorial(id, token) {
  return parse(await fetch(`/api/manage/${id}?token=${encodeURIComponent(token)}`));
}

export async function updateMemorial(id, formData) {
  return parse(await fetch(`/api/manage/${id}`, { method: "POST", body: formData }));
}

export async function removeMemorial(id, token) {
  return parse(
    await fetch(`/api/manage/${id}/remove`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
  );
}

export async function restoreMemorial(id, token) {
  return parse(
    await fetch(`/api/manage/${id}/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
  );
}

export async function unsubscribeMemorial(id, token) {
  return parse(
    await fetch(`/api/unsubscribe/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
  );
}

export async function leaveTribute(id, kind) {
  const data = await parse(
    await fetch(`/api/memorials/${id}/tributes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    })
  );
  return data.memorial;
}

export async function signGuestbook(id, displayName, message) {
  const data = await parse(
    await fetch(`/api/memorials/${id}/guestbook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, message }),
    })
  );
  return data.memorial;
}

export async function fetchShop() {
  return parse(await fetch("/api/shop"));
}

export async function purchasePhotoPack(id, packId) {
  return parse(
    await fetch(`/api/memorials/${id}/photo-packs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packId }),
    })
  );
}

export async function confirmCheckout(sessionId) {
  return parse(await fetch(`/api/checkout/session/${encodeURIComponent(sessionId)}`));
}

export async function uploadMemoryVideo(id, file, caption = "") {
  const data = new FormData();
  data.set("video", file);
  if (caption) data.set("caption", caption);
  const result = await parse(
    await fetch("/api/memorials/" + id + "/videos", { method: "POST", body: data })
  );
  return result.memorial;
}

export async function uploadExtraPhoto(id, file, caption = "") {
  const data = new FormData();
  data.set("photo", file);
  if (caption) data.set("caption", caption);
  const result = await parse(
    await fetch(`/api/memorials/${id}/photos`, { method: "POST", body: data })
  );
  return result.memorial;
}

export async function purchaseGift(id, itemId, gifterName, frameColor = null, noteMessage = null, giftCardCode = null) {
  return parse(
    await fetch(`/api/memorials/${id}/gifts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, gifterName, ...(frameColor ? { frameColor } : {}), ...(noteMessage ? { noteMessage } : {}), ...(giftCardCode ? { giftCardCode } : {}) }),
    })
  );
}

export async function sendReport(payload) {
  return parse(
    await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  );
}

export async function checkoutGiftCard(payload) {
  return parse(
    await fetch("/api/gift-cards/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  );
}

export async function fetchGiftCard(code) {
  return parse(await fetch("/api/gift-cards/" + encodeURIComponent(code)));
}

export async function checkGiftCard(code) {
  return parse(await fetch("/api/gift-cards/" + encodeURIComponent(code) + "/redeem", { method: "POST" }));
}
