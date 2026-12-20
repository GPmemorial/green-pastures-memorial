// Real live visitors only: each open tab announces its anonymous position, and the barn shows
// the other people who are actually on the site at the same time. Nothing personal is sent.

const HEARTBEAT_MS = 1500;

function tabId() {
  try {
    let id = sessionStorage.getItem("greenpastures.visitorId");
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).replace(/-/g, "");
      sessionStorage.setItem("greenpastures.visitorId", id);
    }
    return id;
  } catch {
    return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).replace(/-/g, "");
  }
}

function styleFor(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h % 6;
}

export function startPresence(world) {
  const id = tabId();
  const style = styleFor(id);
  const pill = document.getElementById("presence-pill");
  let timer = null;
  let inFlight = false;
  let left = false;
  let others = [];

  function showCount(n) {
    if (!pill) return;
    if (n > 0) {
      pill.textContent = n === 1 ? "1 other visitor here" : n + " other visitors here";
      pill.hidden = false;
    } else {
      pill.hidden = true;
    }
  }

  async function beat() {
    if (left || inFlight || document.hidden) return;
    inFlight = true;
    try {
      const pose = world.getPose();
      const res = await fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          x: Math.round(pose.x * 100) / 100,
          z: Math.round(pose.z * 100) / 100,
          yaw: Math.round(pose.yaw * 1000) / 1000,
          area: pose.area,
          style,
        }),
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        others = Array.isArray(data.visitors) ? data.visitors.filter((v) => v && v.id !== id) : [];
        world.setLiveVisitors(others);
        showCount(others.length);
      }
    } catch {
      // Quietly try again on the next heartbeat.
    } finally {
      inFlight = false;
    }
  }

  function schedule() {
    clearInterval(timer);
    timer = null;
    if (document.hidden || left) return;
    timer = setInterval(beat, HEARTBEAT_MS);
  }

  function leave() {
    if (left) return;
    left = true;
    clearInterval(timer);
    const body = JSON.stringify({ id });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon("/api/presence/leave", new Blob([body], { type: "text/plain" }))) return;
    } catch {
      // fall through
    }
    try {
      fetch("/api/presence/leave", { method: "POST", headers: { "Content-Type": "text/plain" }, body, keepalive: true });
    } catch {
      // The server prunes silent visitors after 12 seconds anyway.
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInterval(timer);
      timer = null;
    } else {
      left = false;
      beat();
      schedule();
    }
  });
  window.addEventListener("pagehide", leave);
  window.addEventListener("beforeunload", leave);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      left = false;
      beat();
      schedule();
    }
  });

  beat();
  schedule();

  return {
    id,
    getOthers: () => others.slice(),
  };
}
