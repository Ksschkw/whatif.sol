/*
 * Solana bench kit: the "noob layer" shared by the four Solana benches.
 * Philosophy (also in README): every screen answers ONE human question, in words a first-timer would use,
 * with the jargon shown second, small and grey. Traffic lights say good / careful / bad. The bottom strip
 * always finishes the sentence "In plain words: ...".
 */
(function () {
  const STATE_COL = (C) => ({ good: C.green, warn: C.amber, bad: C.red, off: C.ink3 });

  function wrap(D, str, x, y, maxW, lh, o = {}) {
    const { ctx } = D;
    const size = o.size || 12.5;
    ctx.font = `${size}px 'Architects Daughter', 'Comic Sans MS', cursive`;
    const words = String(str).split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    const max = o.maxLines || lines.length;
    lines.slice(0, max).forEach((ln, i) => {
      let s = ln;
      if (i === max - 1 && lines.length > max) s = ln.replace(/\s*\S*$/, "") + "\u2026";
      D.text(s, x, y + i * lh, { size, color: o.color, align: o.align });
    });
    return y + Math.min(lines.length, max) * lh;
  }

  const SK = {
    STATE_COL,
    wrap,

    /** Top strip: a little guide waves and asks the one question this bench answers. */
    banner(D, question, t, analogy) {
      const { C, W } = D;
      const h = analogy ? 52 : 40;
      D.person(26, 12 + h - 2, 38, { pose: "wave", t, color: C.navy });
      const bx = 52, bw = W - bx - 14;
      D.rect(bx, 12, bw, h, { seed: 5, color: C.ink3, fill: C.fill, fillAlpha: 0.7 });
      D.text("THE QUESTION", bx + 10, 25, { size: 9.5, mono: true, color: C.ink3 });
      D.text(question, bx + 10, 42, { size: 14, maxW: bw - 20, color: C.ink });
      if (analogy) D.text("Think of it like " + analogy, bx + 10, 57, { size: 10.5, maxW: bw - 20, color: C.ink2 });
      return 12 + h;
    },

    /** Where the content below the banner starts. Keep every bench on the same rhythm. */
    TOP: 74,

    /** A traffic-light dot. */
    light(D, x, y, state, r = 9) {
      const { C, ctx } = D;
      const col = STATE_COL(C)[state] || C.ink3;
      D.circle(x, y, r, { color: col, fill: col, seed: 3 });
      if (state === "good") { D.line(x - 4, y, x - 1, y + 3, { color: "#fff", width: 2, single: true }); D.line(x - 1, y + 3, x + 4, y - 3, { color: "#fff", width: 2, single: true }); }
      else if (state === "bad") { D.line(x - 3.5, y - 3.5, x + 3.5, y + 3.5, { color: "#fff", width: 2, single: true }); D.line(x + 3.5, y - 3.5, x - 3.5, y + 3.5, { color: "#fff", width: 2, single: true }); }
      else if (state === "warn") { D.text("!", x, y + 4, { size: 12, align: "center", color: "#fff" }); }
    },

    /** One inspection row: icon, plain question, jargon tag, plain answer, light. */
    row(D, o) {
      const { C, ctx } = D;
      const col = STATE_COL(C)[o.state] || C.ink3;
      const on = o.on !== false;
      const { x, y, w, h } = o;
      D.rect(x, y, w, h, { seed: o.seed || 9, color: on ? col : C.ink3, fill: on ? col : C.fill, fillAlpha: on ? 0.09 : 0.4 });
      D.icon(o.icon, x + 24, y + h / 2, Math.min(30, h - 14), { color: on ? col : C.ink3 });
      const tx = x + 50, tw = w - 50 - 40;
      D.text(o.q, tx, y + 19, { size: 13.5, maxW: tw - (o.tag ? 0 : 0), color: C.ink });
      if (o.tag) D.text(o.tag, x + w - 40, y + 14, { size: 9, mono: true, align: "right", color: C.ink3, maxW: 110 });
      D.text(on ? o.a : "waiting to be checked...", tx, y + h - 11, { size: 12, maxW: tw, color: on ? col : C.ink3 });
      SK.light(D, x + w - 22, y + h / 2 + 2, on ? o.state : "off");
    },

    /** Bottom strip: "In plain words:" + a wrapped sentence, tinted by verdict state; optional small stamp at the right. */
    plain(D, text, state, stampText, hint) {
      const { C, W, H, ctx } = D;
      const col = STATE_COL(C)[state] || C.ink2;
      const h = 54, y = H - h - 8, x = 14, w = W - 28;
      D.rect(x, y, w, h, { seed: 77, color: col, fill: col, fillAlpha: 0.1 });
      D.text("IN PLAIN WORDS", x + 10, y + 15, { size: 9.5, mono: true, color: col });
      let tw = w - 20;
      if (stampText) {
        ctx.save(); ctx.font = "17px 'Architects Daughter', cursive";
        const sw = ctx.measureText(stampText).width + 20; ctx.restore();
        tw = w - 20 - sw - 8;
        ctx.save(); ctx.translate(x + w - sw / 2 - 8, y + h / 2); ctx.rotate(-0.07);
        ctx.font = "17px 'Architects Daughter', cursive"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.4; ctx.globalAlpha = 0.9;
        ctx.strokeRect(-sw / 2, -15, sw, 30); ctx.fillText(stampText, 0, 1); ctx.restore();
      }
      wrap(D, text, x + 10, y + 32, tw, 15, { size: 12.5, maxLines: 2 });
      if (hint) D.text(hint, W - 16, y - 5, { size: 10.5, align: "right", color: C.ink3, maxW: w });
      return y;
    },

    /** Lay out inspection rows between top and the plain strip; rows light up one by one while stage runs 0..rows.length. */
    rows(D, list, top, stage) {
      const { H, W } = D;
      const bottom = H - 54 - 8 - 14, gap = 6, n = list.length;
      const rh = D.clamp((bottom - top - gap * (n - 1)) / n, 38, 58);
      list.forEach((r, i) => {
        const y = top + i * (rh + gap);
        SK.row(D, { ...r, x: 14, y, w: W - 28, h: rh, seed: 9 + i * 7, on: i < stage });
        if (i === Math.floor(stage) && stage < n) {
          D.icon("eye", W - 62, y + rh / 2, 20, { color: D.C.ink2 });
        }
      });
    },

    /** Horizontal meter with labelled zones. v in [0,1]. */
    meter(D, x, y, w, v, o = {}) {
      const { C, ctx } = D;
      const h = o.h || 12;
      const zones = o.zones || [C.green, C.amber, C.red];
      const zw = w / zones.length;
      zones.forEach((c, i) => { ctx.globalAlpha = 0.3; ctx.fillStyle = c; ctx.fillRect(x + i * zw, y, zw, h); ctx.globalAlpha = 1; });
      D.rect(x, y, w, h, { seed: 41, color: C.ink3 });
      const px = x + w * D.clamp(v, 0, 1);
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(px, y - 2); ctx.lineTo(px - 5, y - 9); ctx.lineTo(px + 5, y - 9); ctx.closePath(); ctx.fill();
      if (o.left) D.text(o.left, x, y + h + 13, { size: 10.5, color: C.ink3 });
      if (o.right) D.text(o.right, x + w, y + h + 13, { size: 10.5, color: C.ink3, align: "right" });
    },

    money(v, d = 0) { return "$" + Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }); },
  };
  window.SK = SK;
})();
