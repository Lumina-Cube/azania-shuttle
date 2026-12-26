/* Azania Shuttle Brokers: place search, route map, custom inputs and the enquiry form.
   The form posts to send.php.
   Any link with data-enquire opens the form in a popup. Without JavaScript it goes to the contact page. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let uid = 0;

  const EMAIL = "info@azaniashuttlebrokers.co.za";
  const WHATSAPP = "27739232568";

  const SERVICES = [
    "Staff & Corporate Shuttles",
    "Tourism & Event Shuttles",
    "Private & Group Travel",
    "School & Varsity Transport",
  ];

  /* Offered before anyone types. The full list, assets/places.txt, loads when a place field is first used. */
  const POPULAR = [
    ["Johannesburg", "Gauteng"],
    ["Pretoria", "Gauteng"],
    ["Cape Town", "Western Cape"],
    ["Durban", "KwaZulu-Natal"],
    ["OR Tambo International Airport", "Gauteng"],
    ["Cape Town International Airport", "Western Cape"],
    ["King Shaka International Airport", "KwaZulu-Natal"],
    ["Gqeberha", "Eastern Cape"],
    ["Bloemfontein", "Free State"],
    ["East London", "Eastern Cape"],
    ["Polokwane", "Limpopo"],
    ["Mbombela", "Mpumalanga"],
    ["Rustenburg", "North West"],
    ["Kimberley", "Northern Cape"],
  ].map(([name, area]) => ({ name, area, value: name }));

  const icon = (d) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = {
    down: icon("M6 9l6 6 6-6"),
    find: icon("M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M16 16l4.500 4.500"),
    go: icon("M5 12h14M13 6l6 6-6 6"),
    date: icon("M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"),
    prev: icon("M15 6l-6 6 6 6"),
    next: icon("M9 6l6 6-6 6"),
    close: icon("M6 6l12 12M18 6L6 18"),
  };
  const WA = $('a[href^="https://wa.me"] svg')?.outerHTML ?? "";

  /* ---------- Places ---------- */

  const fold = (t) => t.normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").replace(/-/g, " ").toLowerCase().trim();

  let places = [];
  let known = new Map();
  let fetching;
  const loadPlaces = () =>
    (fetching ??= fetch("assets/places.txt")
      .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then((file) => {
        const [, areas, ...rows] = file.trim().split("\n");
        const area = areas.split("|");
        places = rows.map((row) => {
          const [mark, a, x, y, aka] = row.split("|");
          const twin = mark[0] === "*";
          const name = twin ? mark.slice(1) : mark;
          const place = { name, area: area[a], x: +x, y: +y, value: twin ? `${name}, ${area[a]}` : name };
          place.key = fold(`${name}, ${area[a]}`);
          place.words = ` ${place.key} ${fold(aka ?? "")}`;
          place.aka = aka;
          return place;
        });
        known = new Map();
        for (const p of places) for (const k of [fold(p.value), fold(p.name), p.key]) if (!known.has(k)) known.set(k, p);
      })
      .catch(() => (fetching = undefined)));

  /* Names that start with the search come first, then other words in the name, then former names. Bigger places lead. */
  const findPlaces = (text) => {
    const q = fold(text);
    if (!q) return POPULAR;
    if (!places.length) return POPULAR.filter((p) => fold(`${p.name} ${p.area}`).includes(q));
    const starts = [];
    const others = [];
    for (const p of places) {
      if (p.key.startsWith(q)) starts.push(p);
      else if (p.words.includes(` ${q}`)) others.push(p);
      if (starts.length === 40) break;
    }
    return starts.concat(others).slice(0, 40);
  };

  /* Finds a typed place, or the town at the end of a typed address */
  const locate = (text) => {
    const whole = known.get(fold(text));
    if (whole) return whole;
    for (const part of text.split(",").slice(1).reverse()) {
      const hit = known.get(fold(part));
      if (hit) return hit;
    }
  };

  /* ---------- Route map ---------- */

  let loading;
  const loadMap = () =>
    (loading ??= new Promise((done, fail) => {
      const s = document.createElement("script");
      s.src = "assets/map-data.js";
      s.onload = () => done(window.AZANIA_MAP);
      s.onerror = fail;
      document.head.append(s);
    }));

  /* The national roads as a network. Each edge is: junction, junction, cost, then its points as steps. */
  function network(text) {
    const edges = text.split(";").map((row) => {
      const [a, b, cost, x, y, ...steps] = row.split(" ").map(Number);
      const points = [[x, y]];
      for (let i = 0; i < steps.length; i += 2) {
        const [px, py] = points.at(-1);
        points.push([px + steps[i], py + steps[i + 1]]);
      }
      return { a, b, cost, points };
    });
    const joined = [];
    for (const e of edges) {
      (joined[e.a] ??= []).push([e.b, e]);
      (joined[e.b] ??= []).push([e.a, e]);
    }

    /* The closest point on any road, and how far along its edge that is */
    const snap = (x, y) => {
      let best = { gap: Infinity };
      for (const e of edges) {
        for (let i = 1; i < e.points.length; i++) {
          const [ax, ay] = e.points[i - 1];
          const [bx, by] = e.points[i];
          const dx = bx - ax;
          const dy = by - ay;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          const at = [ax + dx * t, ay + dy * t];
          const gap = Math.hypot(x - at[0], y - at[1]);
          if (gap < best.gap) best = { gap, e, i, at };
        }
      }
      const length = (list) => list.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - list[i - 1][0], p[1] - list[i - 1][1]) : 0), 0);
      const toA = [best.at, ...best.e.points.slice(0, best.i).reverse()];
      const toB = [best.at, ...best.e.points.slice(best.i)];
      const share = length(toA) / (length(toA) + length(toB) || 1);
      return { ...best, toA, toB, costA: best.e.cost * share, costB: best.e.cost * (1 - share) };
    };

    /* Shortest way between two points on the map (Dijkstra) */
    return (p, q) => {
      const s = snap(p.x, p.y);
      const t = snap(q.x, q.y);
      const ends = [[p.x, p.y], [q.x, q.y]];
      if (s.e === t.e) {
        const [lo, hi] = s.i <= t.i ? [s.i, t.i] : [t.i, s.i];
        const between = s.e.points.slice(lo, hi);
        return [ends[0], s.at, ...(s.i <= t.i ? between : between.reverse()), t.at, ends[1]];
      }
      const cost = Array(joined.length).fill(Infinity);
      const via = [];
      const closed = [];
      cost[s.e.a] = s.costA;
      cost[s.e.b] = s.costB;
      for (;;) {
        let u = -1;
        for (let n = 0; n < cost.length; n++) if (!closed[n] && cost[n] < (cost[u] ?? Infinity)) u = n;
        if (u < 0) break;
        closed[u] = true;
        for (const [v, e] of joined[u]) {
          if (cost[u] + e.cost < cost[v]) {
            cost[v] = cost[u] + e.cost;
            via[v] = [u, e];
          }
        }
      }
      const byA = cost[t.e.a] + t.costA < cost[t.e.b] + t.costB;
      let node = byA ? t.e.a : t.e.b;
      const back = [ends[1], ...(byA ? t.toA : t.toB)];
      while (via[node]) {
        const [from, e] = via[node];
        back.push(...(e.b === node ? [...e.points].reverse() : e.points));
        node = from;
      }
      back.push(...(node === s.e.a ? s.toA : s.toB).slice().reverse(), ends[0]);
      return back.reverse();
    };
  }

  /* Returns draw(from, to), which traces the trip along the roads. It answers "route", "local", or "" when a place is unknown. */
  function routeOn(svg, data) {
    const path = $(".route", svg);
    const car = $(".car", svg);
    const between = network(data.roads);
    const cities = data.cities.map(([name, x, y]) => ({ name, x, y }));
    for (const c of cities) if (!known.has(fold(c.name))) known.set(fold(c.name), c);
    const pins = [0, 1].map(() => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "city is-on");
      g.innerHTML = '<circle r="5.5"/><text/>';
      car.before(g);
      return g;
    });
    let frame;

    return (from, to) => {
      const trip = [locate(from), locate(to)];
      cancelAnimationFrame(frame);
      path.setAttribute("d", "");
      car.setAttribute("visibility", "hidden");
      const onMap = trip.map((p) => (p ? cities.findIndex((c) => c.name === p.name && Math.hypot(c.x - p.x, c.y - p.y) < 20) : -1));
      const local = trip[0] && trip[1] && Math.hypot(trip[0].x - trip[1].x, trip[0].y - trip[1].y) < 10;

      /* Places that are not among the map's own cities get a pin of their own */
      pins.forEach((g, i) => {
        const p = trip[i];
        const show = p && onMap[i] < 0 && !(i && local);
        g.toggleAttribute("hidden", !show);
        if (!show) return;
        const left = p.x > 690;
        $("circle", g).setAttribute("cx", p.x);
        $("circle", g).setAttribute("cy", p.y);
        const label = $("text", g);
        label.textContent = p.name.replace(" International Airport", " Airport");
        label.setAttribute("x", p.x + (left ? -13 : 13));
        label.setAttribute("y", p.y + 6);
        label.setAttribute("text-anchor", left ? "end" : "start");
      });
      $$(".city:has(.hit)", svg).forEach((g, i) => {
        const on = onMap.includes(i);
        const c = cities[i];
        const crowded = !on && trip.some((p, n) => p && onMap[n] < 0 && Math.abs(c.x - p.x) < 170 && Math.abs(c.y - p.y) < 26);
        g.classList.toggle("is-on", on);
        g.classList.toggle("is-quiet", crowded);
      });
      if (!trip[0] || !trip[1]) return "";
      if (local) return "local";

      path.setAttribute("d", "M" + between(...trip).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L"));
      const length = path.getTotalLength();
      const place = (t) => {
        const p = path.getPointAtLength(length * t);
        car.setAttribute("cx", p.x);
        car.setAttribute("cy", p.y);
        path.style.strokeDasharray = `${length * t} ${length}`;
      };
      car.setAttribute("visibility", "visible");
      if (calm.matches) {
        place(1);
        return "route";
      }
      const time = 700 + length * 1.6;
      let start;
      const tick = (now) => {
        start ??= now;
        const t = Math.min((now - start) / time, 1);
        place(t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      place(0);
      frame = requestAnimationFrame(tick);
      return "route";
    };
  }

  /* ---------- Dropdown panels shared by the custom inputs ---------- */

  function panelFor(anchor, panel, width) {
    panel.popover = "manual";
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const below = innerHeight - r.bottom - 14;
      const above = r.top - 14;
      const up = below < 250 && above > below;
      const w = Math.min(Math.max(r.width, width), innerWidth - 24);
      panel.style.width = `${w}px`;
      panel.style.maxHeight = `${Math.min(up ? above : below, 420)}px`;
      panel.style.left = `${Math.max(12, Math.min(r.left, innerWidth - w - 12))}px`;
      panel.style.top = up ? "auto" : `${r.bottom + 6}px`;
      panel.style.bottom = up ? `${innerHeight - r.top + 6}px` : "auto";
    };
    const follow = (e) => !panel.contains(e.target) && place();
    return {
      get open() {
        return panel.matches(":popover-open");
      },
      show() {
        if (this.open) return;
        panel.showPopover();
        place();
        addEventListener("scroll", follow, true);
        addEventListener("resize", place);
      },
      hide() {
        if (!this.open) return;
        panel.hidePopover();
        removeEventListener("scroll", follow, true);
        removeEventListener("resize", place);
      },
    };
  }

  /* ---------- Pick from a list: type to search places, or a plain choice when the input is read-only ---------- */

  /* find(text) gives the choices. lead is a line above them, none is shown when nothing matches, and ready is a promise for more. */
  function combo(input, find, { lead, none, ready } = {}) {
    const field = input.closest(".fld");
    const list = document.createElement("ul");
    list.className = "drop drop-list";
    list.id = `list-${++uid}`;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", $("label", field).textContent);
    field.append(list);
    const panel = panelFor(field, list, 240);
    let active = -1;
    let shown = [];
    let searching = false;

    if (ready) {
      input.addEventListener("focus", () => ready().then(() => panel.open && searching && open()), { once: true });
    }
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", input.readOnly ? "none" : "list");
    input.setAttribute("aria-controls", list.id);
    input.setAttribute("aria-expanded", "false");

    const mark = (i) => {
      active = i;
      const rows = $$("[data-i]", list);
      rows.forEach((li, n) => li.setAttribute("aria-selected", n === i));
      if (i >= 0) {
        input.setAttribute("aria-activedescendant", rows[i].id);
        rows[i].scrollIntoView({ block: "nearest" });
      } else input.removeAttribute("aria-activedescendant");
    };
    const open = (all) => {
      const text = all ? "" : input.value.trim();
      searching = !all;
      shown = find(text);
      list.innerHTML =
        (lead && !text ? `<li class="drop-note" role="presentation">${lead}</li>` : "") +
        (shown.length
          ? shown.map((o, i) => `<li role="option" id="${list.id}-${i}" data-i="${i}">${esc(o.name)}${o.area ? `<span>${esc(o.area)}</span>` : ""}</li>`).join("")
          : `<li class="drop-note" role="presentation">${none}</li>`);
      list.scrollTop = 0;
      panel.show();
      input.setAttribute("aria-expanded", "true");
      mark(-1);
      const same = shown.findIndex((o) => o.value === input.value);
      if (same >= 0) mark(same);
    };
    const close = () => {
      panel.hide();
      input.setAttribute("aria-expanded", "false");
      mark(-1);
    };
    const pick = (i) => {
      input.value = shown[i].value;
      close();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };

    let picking = false;
    input.addEventListener("input", () => input === document.activeElement && !picking && open());
    input.addEventListener("click", () => {
      if (panel.open) return;
      if (!input.readOnly) input.select();
      open(true);
    });
    input.addEventListener("blur", close);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!panel.open) return open(true);
        if (shown.length) mark((active + (e.key === "ArrowDown" ? 1 : active < 0 ? 0 : -1) + shown.length) % shown.length);
      } else if (input.readOnly && !panel.open && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        open(true);
      } else if ((e.key === "Enter" || (input.readOnly && e.key === " ")) && panel.open && active >= 0) {
        e.preventDefault();
        picking = true;
        pick(active);
        picking = false;
      } else if (e.key === "Escape" && panel.open) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    });
    list.addEventListener("pointerdown", (e) => e.preventDefault());
    list.addEventListener("click", (e) => {
      const li = e.target.closest("[data-i]");
      if (!li) return;
      picking = true;
      pick(+li.dataset.i);
      picking = false;
    });
  }

  /* ---------- Calendar ---------- */

  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const day = (s) => new Date(s + "T00:00");
  const say = (d, o) => d.toLocaleDateString("en-ZA", o);

  function calendar(button, input) {
    const field = button.closest(".fld");
    const box = document.createElement("div");
    box.className = "drop cal";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Choose a date");
    field.append(box);
    const panel = panelFor(field, box, 320);
    const today = day(iso(new Date()));
    let focus = today;

    const draw = (grab) => {
      const y = focus.getFullYear();
      const m = focus.getMonth();
      const lead = (new Date(y, m, 1).getDay() + 6) % 7;
      const count = new Date(y, m + 1, 0).getDate();
      const cells = Array.from({ length: count }, (_, i) => {
        const d = new Date(y, m, i + 1);
        const v = iso(d);
        return `<button type="button" data-day="${v}"${d < today ? " disabled" : ""}${v === iso(today) ? ' class="is-today"' : ""} aria-pressed="${v === input.value}" tabindex="${v === iso(focus) ? 0 : -1}" aria-label="${say(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}">${i + 1}</button>`;
      }).join("");
      const first = y === today.getFullYear() && m === today.getMonth();
      box.innerHTML = `<div class="cal-head"><button type="button" data-step="-1" aria-label="Previous month"${first ? " disabled" : ""}>${I.prev}</button><strong aria-live="polite">${say(focus, { month: "long", year: "numeric" })}</strong><button type="button" data-step="1" aria-label="Next month">${I.next}</button></div><div class="cal-week" aria-hidden="true">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<span>${d}</span>`).join("")}</div><div class="cal-days" style="--lead:${lead + 1}">${cells}</div>`;
      if (grab) $(`[data-day="${iso(focus)}"]`, box).focus();
    };
    const go = (d, grab) => {
      focus = d < today ? today : d;
      draw(grab);
    };
    const close = (back) => {
      panel.hide();
      button.setAttribute("aria-expanded", "false");
      if (back) button.focus();
    };
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => {
      if (panel.open) return close();
      focus = input.value ? day(input.value) : today;
      draw();
      panel.show();
      button.setAttribute("aria-expanded", "true");
      $(`[data-day="${iso(focus)}"]`, box).focus();
    });
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.step) {
        go(new Date(focus.getFullYear(), focus.getMonth() + +b.dataset.step, 1));
        ($(`[data-step="${b.dataset.step}"]:not(:disabled)`, box) ?? $('[data-step="1"]', box)).focus();
      } else {
        input.value = b.dataset.day;
        $("span", button).textContent = say(day(input.value), { weekday: "short", day: "numeric", month: "short", year: "numeric" });
        button.classList.add("has-value");
        close(true);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    box.addEventListener("keydown", (e) => {
      const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (move && e.target.dataset.day) {
        e.preventDefault();
        go(new Date(focus.getFullYear(), focus.getMonth(), focus.getDate() + move), true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
    });
    field.addEventListener("focusout", (e) => {
      if (panel.open && e.relatedTarget && !field.contains(e.relatedTarget)) close();
    });
    document.addEventListener("pointerdown", (e) => panel.open && !field.contains(e.target) && close());
  }

  /* ---------- Enquiry form ---------- */

  const PLACE = {
    lead: "Popular places, or type to search",
    none: "Not on our list, but we can still arrange it.",
    ready: loadPlaces,
  };

  const field = (id, name, label, err, extra = "", ico = "") =>
    `<div class="fld"><label for="${id}-${name}">${label}</label><div class="fld-box"><input id="${id}-${name}" name="${name}" maxlength="80" ${extra}>${ico}</div><p class="err" id="${id}-${name}-err">${err}</p></div>`;

  const markup = (id) => `
      <form class="enq-form" novalidate>
        <h2 tabindex="-1">Request a shuttle</h2>
        <div class="two">
          ${field(id, "name", "Name or organisation", "Enter your name so we know who to reply to.", 'autocomplete="name" spellcheck="false"')}
          ${field(id, "service", "Service", "Choose the service that fits best.", 'readonly autocomplete="off" placeholder="Choose a service"', I.down)}
          ${field(id, "email", "Email", "", 'type="email" inputmode="email" autocomplete="email"')}
          ${field(id, "phone", "Phone", "Check this phone number.", 'type="tel" autocomplete="tel" pattern="\\+?[0-9 \\(\\)\\-]{9,30}"')}
          ${field(id, "from", "Pick-up", "Enter the town or address you are leaving from.", 'autocomplete="off" spellcheck="false" placeholder="Type a town or address"', I.find)}
          ${field(id, "to", "Destination", "Enter the town or address you are going to.", 'autocomplete="off" spellcheck="false" placeholder="Type a town or address"', I.find)}
          <div class="fld"><label for="${id}-date">Date</label><div class="fld-box"><button class="fld-btn" type="button" id="${id}-date"><span>Choose a day</span></button><input type="hidden" name="date">${I.date}</div><p class="err" id="${id}-date-err">Choose the day of the trip.</p></div>
          ${field(id, "passengers", "Passengers", "Enter the number of people travelling.", 'inputmode="numeric" autocomplete="off" pattern="[1-9][0-9]{0,3}"')}
        </div>
        <div class="fld"><label for="${id}-notes">Notes, such as times or a return trip (optional)</label><div class="fld-box"><textarea id="${id}-notes" name="notes" maxlength="600" rows="2"></textarea></div></div>
        <div class="enq-extra" aria-hidden="true"><label>Leave this empty<input name="reference" tabindex="-1" autocomplete="off"></label></div>
        <div class="enq-foot">
          <button class="btn btn-amber" type="submit" value="email"><span>Send</span>${I.go.replace("<svg", '<svg class="arrow"')}</button>
          <button class="btn btn-line" type="submit" value="whatsapp">${WA}Send with WhatsApp</button>
        </div>
        <p class="enq-note" role="status"></p>
      </form>
      <div class="enq-done" hidden>
        <h2 tabindex="-1">Thank you</h2>
        <p></p>
        <button class="btn btn-line" type="button">Send another request</button>
      </div>`;

  function mount(root) {
    const id = `enq${++uid}`;
    root.innerHTML = markup(id);
    const form = $("form", root);
    const sent = $(".enq-done", root);
    const f = form.elements;
    const note = $(".enq-note", form);
    const send = $('[value="email"]', form);
    const NOTE = "Add an email address or a phone number, so we can reply.";
    note.textContent = NOTE;

    combo(f.service, () => SERVICES.map((n) => ({ name: n, value: n })));
    combo(f.from, findPlaces, PLACE);
    combo(f.to, findPlaces, PLACE);
    calendar($(".fld-btn", form), f.date);

    const compose = () =>
      `Hello Azania Shuttle Brokers, I would like to arrange transport.\n\n${[
        ["Name", f.name.value],
        ["Email", f.email.value],
        ["Phone", f.phone.value],
        ["Service", f.service.value],
        ["From", f.from.value],
        ["To", f.to.value],
        ["Date", f.date.value && say(day(f.date.value), { weekday: "long", day: "numeric", month: "long", year: "numeric" })],
        ["Passengers", f.passengers.value],
        ["Notes", f.notes.value],
      ]
        .filter(([, v]) => v.trim())
        .map(([k, v]) => `${k}: ${v.trim()}`)
        .join("\n")}`;

    /* Marks or clears a field, and returns the control to focus when it needs attention */
    const mark = (el, bad) => {
      const box = el.closest(".fld");
      const target = $(".fld-btn", box) ?? el;
      box.classList.toggle("is-bad", bad);
      target.setAttribute("aria-invalid", bad);
      bad ? target.setAttribute("aria-describedby", $(".err", box).id) : target.removeAttribute("aria-describedby");
      return bad && target;
    };
    const check = (el) => {
      const empty = !el.value.trim();
      if (el !== f.email && el !== f.phone) return mark(el, empty || !el.validity.valid);
      if (el === f.email) $(".err", el.closest(".fld")).textContent = empty ? "Enter an email address or a phone number." : "Check this email address.";
      /* WhatsApp already gives us a number, so only the emailed form needs one of the two */
      const missing = el === f.email && empty && !f.phone.value.trim() && !byWhatsApp;
      return mark(el, missing || !el.validity.valid);
    };
    const fields = [f.name, f.service, f.email, f.phone, f.from, f.to, f.date, f.passengers];
    let byWhatsApp = false;

    form.addEventListener("input", (e) => {
      if (e.target.closest(".is-bad")) check(e.target);
      if (e.target === f.phone && f.email.closest(".is-bad")) check(f.email);
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (send.disabled) return;
      byWhatsApp = e.submitter?.value === "whatsapp";
      const bad = fields.map(check).find(Boolean);
      if (bad) return bad.focus();
      if (byWhatsApp) {
        window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(compose())}`, "_blank", "noopener");
        note.textContent = "WhatsApp should now be open with your request. Press send there to reach us.";
        return;
      }

      send.disabled = true;
      $("span", send).textContent = "Sending";
      note.textContent = "";
      note.classList.remove("is-error");
      try {
        const reply = await fetch("send.php", { method: "POST", body: new FormData(form), signal: AbortSignal.timeout(25000) });
        const result = await reply.json();
        if (!result.ok) throw result.error;
        $("p", sent).textContent = `Your request has been sent, ${f.name.value.trim()}. We will reply to ${f.email.value.trim() || f.phone.value.trim()}.`;
        form.hidden = true;
        sent.hidden = false;
        $("h2", sent).focus();
        clear();
      } catch (error) {
        const wrong = fields.find((el) => el.name === error);
        if (wrong) mark(wrong, true).focus();
        note.classList.add("is-error");
        note.textContent = wrong
          ? "Please check the marked field and send again."
          : `Your request was not sent. Please try WhatsApp, or write to ${EMAIL}.`;
      }
      send.disabled = false;
      $("span", send).textContent = "Send";
    });

    const clear = () => {
      form.reset();
      f.date.value = "";
      const button = $(".fld-btn", form);
      $("span", button).textContent = "Choose a day";
      button.classList.remove("has-value");
      note.textContent = NOTE;
      self.onFill?.();
    };
    const again = () => {
      sent.hidden = true;
      form.hidden = false;
    };
    $("button", sent).addEventListener("click", () => {
      again();
      f.name.focus();
    });

    const self = {
      fill({ service, from, to } = {}) {
        again();
        if (SERVICES.includes(service)) f.service.value = service;
        if (from) f.from.value = from.slice(0, 80);
        if (to) f.to.value = to.slice(0, 80);
        this.recheck();
        this.onFill?.();
      },
      recheck: () => [f.service, f.from, f.to].forEach((el) => el.closest(".is-bad") && check(el)),
      focus: () => $("h2", form).focus({ preventScroll: true }),
    };
    return self;
  }

  /* ---------- Popup, or the form already on the contact page ---------- */

  const inline = $("[data-enquiry]");
  let page;
  if (inline) {
    page = mount(inline);
    page.fill(Object.fromEntries(new URLSearchParams(location.search)));
  }

  let dialog;
  let popup;
  function openEnquiry(values) {
    if (page) {
      page.fill(values);
      inline.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });
      page.focus();
      return;
    }
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "enq-dialog";
      dialog.setAttribute("aria-label", "Request a shuttle");
      dialog.innerHTML = `<div></div><button class="icon-btn enq-close" type="button" aria-label="Close">${I.close}</button>`;
      document.body.append(dialog);
      popup = mount($("div", dialog));
      $(".enq-close", dialog).addEventListener("click", () => dialog.close());
      dialog.addEventListener("pointerdown", (e) => e.target === dialog && dialog.close());
      dialog.addEventListener("close", () => document.documentElement.classList.remove("is-locked"));
    }
    popup.fill(values);
    document.documentElement.classList.add("is-locked");
    dialog.showModal();
    dialog.scrollTop = 0;
    popup.focus();
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-enquire]");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    link.closest("[popover]")?.hidePopover();
    openEnquiry({ service: link.dataset.enquire });
  });

  /* ---------- Route planner: its own form on the home page, the enquiry form on the contact page ---------- */

  /* Draws the trip between two fields and says so in the note. Clicking two cities on the map fills the fields. */
  function trace({ form, note, svg, empty, picked }) {
    const { from, to } = form.elements;
    let draw;
    let last = "";
    const update = () => {
      const key = `${from.value}|${to.value}|${places.length}`;
      if (!draw || key === last) return;
      last = key;
      if (!from.value.trim() || !to.value.trim()) {
        draw(from.value, to.value);
        note.textContent = empty;
        return;
      }
      const trip = draw(from.value, to.value);
      if (trip === "route") note.textContent = `${from.value} to ${to.value}, arranged through one broker.`;
      else if (trip === "local") note.textContent = "A local trip. We arrange those too.";
      else note.textContent = PLACE.none;
    };
    const search = () => loadPlaces().then(update, () => {});
    [from, to].forEach((el) => el.addEventListener("focus", search, { once: true }));
    form.addEventListener("change", update);
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        loadMap().then((data) => {
          draw = routeOn(svg, data);
          update();
          if ((from.value && !locate(from.value)) || (to.value && !locate(to.value))) search();
          svg.dataset.pick = "";
          let next = from;
          $$(".city:has(.hit)", svg).forEach((g, i) =>
            g.addEventListener("click", () => {
              next.value = data.cities[i][0];
              next = next === from ? to : from;
              update();
              picked?.();
            })
          );
        }, () => {});
      },
      { rootMargin: "0px 0px -15%" }
    );
    io.observe(svg);
    return () => {
      update();
      if (from.value || to.value) search();
    };
  }

  const planner = $(".planner");
  if (planner) {
    const { from, to } = planner.elements;
    combo(from, findPlaces, PLACE);
    combo(to, findPlaces, PLACE);
    trace({ form: planner, note: $(".planner-note", planner), svg: $(".coverage .map"), empty: "Enter both places to see the route." });
    planner.addEventListener("submit", (e) => {
      e.preventDefault();
      openEnquiry({ from: from.value, to: to.value });
    });
  }

  const trip = $(".trip");
  if (trip && page) {
    const note = $(".trip-note", trip);
    page.onFill = trace({ form: $("form", inline), note, svg: $(".map", trip), empty: note.textContent, picked: () => page.recheck() });
  }
})();
