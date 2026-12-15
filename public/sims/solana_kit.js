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
      const h = analogy && D.H >= 400 ? 52 : 40;
      D.person(26, 12 + h - 2, 38, { pose: "wave", t, color: C.navy });
      const bx = 52, bw = W - bx - 14;
      D.rect(bx, 12, bw, h, { seed: 5, color: C.ink3, fill: C.fill, fillAlpha: 0.7 });
      D.text("THE QUESTION", bx + 10, 25, { size: 9.5, mono: true, color: C.ink3 });
      D.text(question, bx + 10, 42, { size: 14, maxW: bw - 20, color: C.ink });
      if (analogy && h > 40) D.text("Think of it like " + analogy, bx + 10, 57, { size: 10.5, maxW: bw - 20, color: C.ink2 });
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
      const h = H < 300 ? 46 : 54, y = H - h - 8, x = 14, w = W - 28;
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
      wrap(D, text, x + 10, y + 32, tw, 15, { size: 12.5, maxLines: h < 54 ? 1 : 2 });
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

    // ---------- scene kit: the "show it happening" layer (rule 5) ----------

    /** Eased local progress of a phase that runs from a to b of the whole animation (0..1). */
    phase(prog, a, b) { const t = Math.min(1, Math.max(0, (prog - a) / Math.max(1e-6, b - a))); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },

    /**
     * Split the space between the banner and the plain-words strip into a scene (the drawing)
     * and a side panel (the checklist). Wide sheets: scene left, panel right. Narrow: scene on top.
     */
    frame(D, top, o = {}) {
      const { W, H } = D;
      const plainH = H < 300 ? 46 : 54, bottom = H - plainH - 8 - 10;
      const share = o.panel ?? 0.36, gap = 14, x0 = 14, x1 = W - 14;
      const R = (x, y, w, h) => ({ x, y, w, h, cx: x + w / 2, cy: y + h / 2, r: x + w, b: y + h });
      const bh = Math.max(60, bottom - top);
      if (!share) return { scene: R(x0, top, x1 - x0, bh), panel: null, narrow: false };
      if (W >= 700 && W / H >= 1.25) {
        const pw = Math.round((x1 - x0 - gap) * share);
        return { scene: R(x0, top, x1 - x0 - gap - pw, bh), panel: R(x1 - pw, top, pw, bh), narrow: false };
      }
      const rows = o.rows || 4;
      let ph = Math.round(Math.min(bh * 0.4, 30 * rows + 6));
      if (ph < rows * 24 + 4 * (rows - 1)) ph = Math.min(48, Math.round(bh * 0.34)); // too short for rows: a strip of lights
      return { scene: R(x0, top, x1 - x0, bh - ph - 8), panel: R(x0, top + bh - ph, x1 - x0, ph), narrow: true };
    },

    /** Compact checklist inside a box: light, icon, plain question, plain answer. Rows light up while stage runs 0..n. */
    checks(D, list, box, stage) {
      const { C } = D;
      const n = list.length, gap = 5;
      if (box.h < n * 24 + gap * (n - 1)) {
        // strip mode: one small tile per check, and one line saying the newest answer
        const tw = (box.w - gap * (n - 1)) / n, th = Math.min(24, box.h * 0.5);
        list.forEach((r, i) => {
          const x = box.x + i * (tw + gap), on = i < stage;
          const col = on ? (STATE_COL(C)[r.state] || C.ink3) : C.ink3;
          D.rect(x, box.y, tw, th, { seed: 211 + i * 7, color: col, fill: on ? col : C.fill, fillAlpha: on ? 0.1 : 0.35, width: 1.2 });
          SK.light(D, x + 10, box.y + th / 2, on ? r.state : "off", Math.min(6, th / 3.4));
          D.icon(r.icon, x + 26, box.y + th / 2, Math.min(16, th - 6), { color: col });
        });
        const lit = Math.min(n, Math.floor(stage));
        const worst = list.slice(0, lit).find((r) => r.state === "bad") || list.slice(0, lit).find((r) => r.state === "warn");
        const pick = stage >= n ? worst || list[n - 1] : lit > 0 ? list[lit - 1] : null;
        const col = pick ? STATE_COL(C)[pick.state] || C.ink2 : C.ink3;
        D.text(pick ? pick.a : "the " + n + " checks light up as the test runs", box.x + 2, box.y + th + Math.min(15, box.h - th - 2), { size: 11, maxW: box.w - 4, color: col });
        return;
      }
      const rh = Math.max(22, Math.min(54, (box.h - gap * (n - 1)) / n));
      const tall = rh >= 40;
      list.forEach((r, i) => {
        const y = box.y + i * (rh + gap), on = i < stage;
        const col = on ? (STATE_COL(C)[r.state] || C.ink3) : C.ink3;
        D.rect(box.x, y, box.w, rh, { seed: 211 + i * 7, color: col, fill: on ? col : C.fill, fillAlpha: on ? 0.08 : 0.35, width: 1.3 });
        SK.light(D, box.x + 14, y + rh / 2, on ? r.state : "off", Math.min(8, rh / 3.2));
        const isz = Math.min(20, rh - 10);
        D.icon(r.icon, box.x + 38, y + rh / 2, isz, { color: col });
        const tx = box.x + 54, tw = box.w - 60;
        if (tall) {
          D.text(r.q, tx, y + rh / 2 - 4, { size: 12.5, maxW: tw, color: C.ink });
          D.text(on ? r.a : "checking soon...", tx, y + rh / 2 + 12, { size: 11, maxW: tw, color: on ? col : C.ink3 });
        } else {
          D.text(on ? r.a : r.q, tx, y + rh / 2 + 4, { size: 11.5, maxW: tw, color: on ? col : C.ink2 });
        }
        if (i === Math.floor(stage) && stage < n) D.icon("eye", box.r - 14, y + rh / 2, 14, { color: C.ink2 });
      });
    },

    /** A hand-drawn coin with a letter on it. */
    coin(D, x, y, r, sym, col, o = {}) {
      const { ctx } = D;
      ctx.globalAlpha = (o.alpha ?? 1) * 0.28; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = o.alpha ?? 1;
      D.circle(x, y, r, { color: col, width: 1.4, seed: o.seed ?? 401 });
      if (r >= 5) D.text(sym, x, y + r * 0.42, { size: Math.max(8, r * 1.15), mono: true, align: "center", color: col });
      ctx.globalAlpha = 1;
    },

    /** Coins flying along an arc from a to b. t = 0..1 progress of the stream; n coins spaced along it. */
    flow(D, a, b, t, o = {}) {
      if (t <= 0 || t >= 1.25) return;
      const n = o.n || 5, lift = o.lift ?? 60;
      for (let k = 0; k < n; k++) {
        const u = t * 1.25 - (k / n) * 0.25;
        if (u <= 0 || u >= 1) continue;
        const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * lift;
        SK.coin(D, x, y, o.r || 7, o.sym || "$", o.color || D.C.green, { seed: 430 + k });
      }
    },

    /** A dial from 0 to max: green, amber and red zones, a needle at v and a caption. */
    gauge(D, cx, cy, r, v, max, o = {}) {
      const { C, ctx } = D;
      const zones = o.zones || [[0, 0.15, C.green], [0.15, 0.5, C.amber], [0.5, 1, C.red]];
      ctx.lineWidth = Math.max(5, r * 0.2);
      for (const [a, b, col] of zones) {
        ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI + a * Math.PI, Math.PI + b * Math.PI); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      D.circle(cx, cy, 3, { color: C.ink, fill: C.ink, seed: 61 });
      const f = Math.max(0, Math.min(1, v / max)), ang = Math.PI + f * Math.PI;
      D.line(cx, cy, cx + Math.cos(ang) * r * 0.92, cy + Math.sin(ang) * r * 0.92, { width: 2.2, single: true, rough: 0.2, color: C.ink });
      if (o.label) D.text(o.label, cx, cy + 16, { size: 11, align: "center", color: C.ink2, maxW: r * 3 });
      if (o.value) D.text(o.value, cx, cy - r * 0.35, { size: 12, mono: true, align: "center", color: o.valueColor || C.ink });
    },

    /** A padlock, shut or open. */
    padlock(D, x, y, s, col, open) {
      const { ctx } = D;
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.6, s / 9);
      ctx.beginPath();
      if (open) ctx.arc(x - s * 0.28, y - s * 0.22, s * 0.26, Math.PI, Math.PI * 1.95);
      else ctx.arc(x, y - s * 0.22, s * 0.26, Math.PI, 0);
      ctx.stroke();
      D.rect(x - s * 0.4, y - s * 0.22, s * 0.8, s * 0.62, { color: col, fill: col, fillAlpha: 0.25, seed: 77, width: 1.6 });
      D.circle(x, y + s * 0.08, s * 0.07, { color: col, fill: col, seed: 78 });
    },

    /** A little speech bubble over a figure. */
    say(D, x, y, text, o = {}) {
      const { C, ctx } = D;
      ctx.font = "12px 'Architects Daughter', 'Comic Sans MS', cursive";
      const w = Math.min(o.maxW || 190, ctx.measureText(text).width + 16), h = 22;
      const bx = Math.max(4, Math.min(D.W - w - 4, x - w / 2));
      D.rect(bx, y - h, w, h, { seed: 97, color: o.color || C.ink2, fill: C.paper, fillAlpha: 0.95, width: 1.2 });
      D.line(x - 4, y, x, y + 7, { color: o.color || C.ink2, width: 1.2, single: true });
      D.line(x + 4, y, x, y + 7, { color: o.color || C.ink2, width: 1.2, single: true });
      D.text(text, bx + w / 2, y - 7, { size: 12, align: "center", color: o.color || C.ink, maxW: w - 8 });
    },

    /** Slanted rain streaks inside a box. */
    rain(D, b, t, amount, col) {
      const { ctx } = D;
      const n = Math.round(8 + amount * 50);
      const rr = D.rng(9);
      ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.55; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x0 = b.x + rr() * b.w, ph = (t * (0.9 + rr() * 0.6) + rr()) % 1, y = b.y + ph * b.h;
        ctx.moveTo(x0 - ph * 10, y); ctx.lineTo(x0 - ph * 10 - 4, y + 10);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    },

    /** A grey "press RUN TEST" hint shown while nothing is playing. */
    hint(D, x, y, text, align = "center") {
      D.text(text || "press RUN TEST to watch it play out", x, y, { size: 11.5, align, color: D.C.ink3 });
    },

    /**
     * The plain graph view of a bench (the "Graph" switch in the control panel): the question on top, a line chart
     * with the current setting marked, the key numbers beside it, and the same "In plain words" strip at the bottom.
     * o: { question, now, series, opts (D.chart options), marks: [{ x, y, label, color }], rows (D.readouts rows), plain: [text, state, stamp] }
     */
    graphView(D, o) {
      const { C, W, ctx } = D;
      const top = SK.banner(D, o.question, o.now) + 14;
      const bottom = SK.plain(D, ...o.plain) - 14;
      const x0 = 16, x1 = W - 16, gap = 20, rows = (o.rows || []).filter(Boolean), lh = 19.5;
      let cb, rb, fit = rows.length;
      if (W >= 640) {
        const rw = Math.min(270, Math.round((x1 - x0) * 0.34));
        cb = { x: x0, y: top, w: x1 - x0 - rw - gap, h: bottom - top };
        rb = { x: x1 - rw, y: top + 6, w: rw };
        fit = Math.max(1, Math.floor((bottom - rb.y) / lh));
      } else {
        fit = Math.min(rows.length, Math.max(1, Math.floor(((bottom - top) * 0.38) / lh)));
        const rh = fit * lh + 4;
        cb = { x: x0, y: top, w: x1 - x0, h: bottom - top - rh - 10 };
        rb = { x: x0, y: bottom - rh, w: x1 - x0 };
      }
      const ch = D.chart(cb, o.series, o.opts || {});
      for (const m of o.marks || []) {
        if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) continue;
        const px = D.clamp(ch.X(m.x), ch.plot.x, ch.plot.x + ch.plot.w), py = D.clamp(ch.Y(m.y), ch.plot.y, ch.plot.y + ch.plot.h);
        const col = m.color || C.navy;
        D.line(px, py, px, ch.plot.y + ch.plot.h, { color: col, dash: [3, 4], width: 1, single: true, rough: 0 });
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
        if (m.label) {
          const right = px < ch.plot.x + ch.plot.w * 0.6;
          D.text(m.label, right ? px + 9 : px - 9, py > ch.plot.y + 30 ? py - 9 : py + 18, { size: 11.5, color: col, align: right ? "left" : "right", maxW: ch.plot.w * 0.45, halo: true });
        }
      }
      D.readouts(rb.x, rb.y, rows.slice(0, fit), { w: rb.w, size: 12.5 });
    },

    money(v, d = 0) { return "$" + Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }); },
  };
  window.SK = SK;
})();
