// Anonymous visit tracking for the private barn stats page. Sends only a random browser ID,
// the event kind, and the referring page. Nothing personal is sent or stored.

function visitorId() {
  try {
    let id = localStorage.getItem("greenpastures.statsVisitor");
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).replace(/-/g, "");
      localStorage.setItem("greenpastures.statsVisitor", id);
    }
    return id;
  } catch {
    return "";
  }
}

function send(payload) {
  try {
    const body = JSON.stringify({ ...payload, visitorId: visitorId() });
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "text/plain" });
      if (navigator.sendBeacon("/api/visit", blob)) return;
    }
    fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Tracking must never break the barn.
  }
}

export function trackPageVisit() {
  if (/^\/stats\/?$/.test(location.pathname)) return;
  send({ kind: "page", referrer: document.referrer || "" });
}

const seenMemorials = new Set();

// Counted once per horse per browser tab session, so clicking around doesn't double-count.
export function trackMemorialView(memorialId) {
  if (!memorialId || seenMemorials.has(memorialId)) return;
  seenMemorials.add(memorialId);
  try {
    const key = "greenpastures.statsSeen." + memorialId;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // sessionStorage unavailable; the in-memory set still debounces.
  }
  send({ kind: "memorial", memorialId });
}
