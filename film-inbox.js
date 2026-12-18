import { receiveFilm, uid } from "./workspace-core.js";

export const blueOrigin = location.hostname === "127.0.0.1"
  ? "http://127.0.0.1:4191" : "https://bluefruit.psyverse.fun";

// Keep the pairing out of project exports, query strings and cloud backups.
export function filmKey(id, create = false) {
  try {
    const name = "afm:film:" + id;
    if (create && !localStorage.getItem(name)) localStorage.setItem(name, uid());
    return localStorage.getItem(name);
  } catch { return null; }
}

export function filmInbox(store, current, onSaved, onError) {
  let frame, source, key, session, ready, pending = Promise.resolve();
  function pull() {
    const p = current();
    if (!ready || !p || p.archived || p.id !== source) return;
    const known = [...new Set(p.outputs.map(o=>o.sourceOutputId).filter(Boolean))];
    frame.contentWindow.postMessage({type:"FILM_PULL",source,key,session,known},blueOrigin);
  }
  function watch() {
    const p = current();
    const next = p && !p.archived && filmKey(p.id);
    if (source === p?.id && key === next && frame) return;
    frame?.remove();
    frame = null;
    ready = false;
    if (!next) return;
    source = p.id;
    key = next;
    session = uid();
    frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "BlueFruit";
    frame.referrerPolicy = "no-referrer";
    frame.src = blueOrigin + "/film-return.html";
    frame.onload = () => { ready = true; pull(); };
    document.body.append(frame);
  }
  window.addEventListener("message", e=>{
    const m = e.data;
    if (!frame || e.source !== frame.contentWindow || e.origin !== blueOrigin ||
        m?.session !== session || m.source !== source || current()?.id !== source) return;
    if (m.type === "FILM_CHANGED") return pull();
    if (m.type === "FILM_UNAVAILABLE") return onError();
    if (m.type !== "FILM_PAIR" || !m.output?.id) return;
    pending = pending.then(async ()=>{
      if (m.session !== session || current()?.id !== m.source) return;
      const updated = await receiveFilm(store,m.source,m.output);
      if (updated) onSaved(updated);
      else if (!current()?.outputs.some(o=>o.sourceOutputId===m.output.id)) {
        const cached=store.memory.projects.get(m.source);
        if (cached?.outputs.some(o=>o.sourceOutputId===m.output.id)) onSaved(structuredClone(cached));
        else return;
      }
      if (m.session === session && frame) {
        frame.contentWindow.postMessage({type:"FILM_RECEIPT",session,source,id:m.output.id},blueOrigin);
        pull();
      }
    }).catch(onError);
  });
  function resume() {
    if (document.hidden) return;
    watch();
    pull();
  }
  window.addEventListener("pageshow",resume);
  window.addEventListener("focus",resume);
  document.addEventListener("visibilitychange",resume);
  window.addEventListener("storage",e=>{
    if (e.key === "afm:film:"+current()?.id) resume();
  });
  return watch;
}
