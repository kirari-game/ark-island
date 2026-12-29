// オンライン: PeerJS (WebRTC)。部屋を作った人の端末がサーバーになる
const PREFIX = "arkislandweb1-", ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => ABC[n % ABC.length]).join("");
export const canPeer = () => typeof window.Peer === "function" && typeof RTCPeerConnection === "function";
const openPeer = (id) => new Promise((ok, ng) => {
  const p = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 });
  const fail = (e) => { clearTimeout(t); p.destroy(); ng(e); };
  const t = setTimeout(() => fail(new Error("timeout")), 15000);
  p.once("open", () => { clearTimeout(t); p.off("error", fail); ok(p); });
  p.once("error", fail);
});

// ホスト: onMsg(fromId, msg), onJoin(id), onLeave(id)
export async function host(code, h) {
  const peer = await openPeer(PREFIX + code);
  const conns = new Map();
  let dead = false;
  peer.on("connection", (c) => {
    c.on("open", () => { conns.set(c.peer, c); h.onJoin?.(c.peer); });
    c.on("data", (m) => { if (m && typeof m === "object") h.onMsg?.(c.peer, m); });
    const bye = () => { if (conns.get(c.peer) !== c) return; conns.delete(c.peer); h.onLeave?.(c.peer); };
    c.on("close", bye); c.on("error", bye);
  });
  peer.on("disconnected", () => setTimeout(() => { if (!dead && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
  peer.on("error", () => {});
  return {
    code, me: peer.id,
    send(id, m) { const c = conns.get(id); if (c?.open) try { c.send(m); } catch {} },
    all(m, except) { for (const [id, c] of conns) if (id !== except && c.open) try { c.send(m); } catch {} },
    ids: () => [...conns.keys()],
    leave() { dead = true; for (const c of conns.values()) try { c.send({ t: "bye" }); } catch {} setTimeout(() => peer.destroy(), 300); },
  };
}
// 参加する人: onMsg(msg), onLost()
export async function join(code, h) {
  const peer = await openPeer();
  let conn = null, dead = false;
  const connect = () => new Promise((ok, ng) => {
    const c = peer.connect(PREFIX + code, { reliable: true, serialization: "json" });
    const t = setTimeout(() => ng(new Error("timeout")), 15000);
    c.on("open", () => { clearTimeout(t); conn = c; h.onOpen?.(); ok(); });
    c.on("data", (m) => { if (m && typeof m === "object") h.onMsg?.(m); });
    const lost = () => { if (conn !== c) return; conn = null; h.onLost?.(); if (!dead) setTimeout(() => connect().catch(() => {}), 3000); };
    c.on("close", lost); c.on("error", lost);
    peer.once("error", (e) => { clearTimeout(t); ng(e); });
  });
  await connect();
  return {
    code, me: peer.id,
    send(m) { if (conn?.open) try { conn.send(m); } catch {} },
    open: () => !!conn?.open,
    leave() { dead = true; setTimeout(() => peer.destroy(), 200); },
  };
}
