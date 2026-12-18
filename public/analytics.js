(function (window, script) {
  const project = script.dataset.project;
  if (!project) throw new Error("EventLens requires data-project");
  const url = new URL("/api/track", script.src);
  const key = "eventlens:" + project;
  const uuid = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
  let state;
  let pending = Promise.resolve();
  let blockedUntil = 0;
  function read() {
    try {
      return JSON.parse(window.localStorage.getItem(key)) || state;
    } catch {
      return state;
    }
  }
  window.analytics = {
    async track(name, properties = {}) {
      const now = Date.now();
      const last = read();
      state = {
        visitor: last?.visitor || uuid(),
        session: last && now - last.time < 1800000 ? last.session : uuid(),
        time: now,
      };
      try {
        window.localStorage.setItem(key, JSON.stringify(state));
      } catch {}
      const request = {
        method: "POST",
        keepalive: true,
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project,
          visitor: state.visitor,
          session: state.session,
          name,
          properties,
        }),
      };
      // Preserve call order even when callers do not await track().
      const delivery = pending.then(async () => {
        if(Date.now()<blockedUntil) return false;
        const response=await fetch(url,request);
        if(response.status===429){
          blockedUntil=Date.now()+1000*(Number(response.headers.get("Retry-After"))||60);
          return false;
        }
        if(!response.ok) throw new Error("EventLens rejected event (" + response.status + ")");
        return true;
      });
      pending = delivery.catch(() => {});
      return delivery;
    },
  };
})(window, document.currentScript);
