/* Azania Shuttle Brokers: header, home page and scroll behaviour. The enquiry form lives in enquiry.js. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ---------- Header: clear over the hero, white once the page moves ---------- */

  const header = $(".site-header");
  const onScroll = () => header.classList.toggle("is-solid", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Services menu: opens on hover, or with its own button for touch and keyboard */
  const group = $(".has-mega");
  const toggle = $(".mega-toggle");
  let timer;
  const mega = (open, wait = 0) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      group.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open);
    }, wait);
  };
  group.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && mega(true, 90));
  group.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && mega(false, 180));
  toggle.addEventListener("click", () => mega(!group.classList.contains("is-open")));
  group.addEventListener("focusout", (e) => !group.contains(e.relatedTarget) && mega(false));
  document.addEventListener("pointerdown", (e) => !group.contains(e.target) && mega(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && group.classList.contains("is-open")) {
      mega(false);
      if (group.contains(document.activeElement)) toggle.focus();
    }
  });

  /* ---------- Things rise into place as you reach them ---------- */

  if (!calm.matches && "IntersectionObserver" in window) {
    const groups =
      ".intro-text > :not(ul), .rules li, .service-list li, section > h2, .coverage-grid > div, .split > *, .reasons > div, .voices-head, .voices-all .voice, .columns li, .stops li, .fleet-text > *, .compare tbody tr, .direct-list li, .faq details, .closing-inner > *";
    const arrive = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          arrive.unobserve(e.target);
        }),
      { rootMargin: "99999px 0px -8%" } // anything already scrolled past counts as reached
    );
    const add = (el, photo) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      const order = [...el.parentElement.children].indexOf(el);
      el.style.setProperty("--wait", `${Math.min(order, 4) * 0.08}s`);
      el.classList.add("reveal");
      if (photo) el.classList.add("is-photo");
      arrive.observe(el);
    };
    $$(groups).forEach((el) => !el.querySelector(".reasons, .faq details, .rules") && add(el));
    $$(".intro-photo").forEach((el) => add(el, true));
  }

  /* ---------- Testimonials (home): one card is read at a time, then the next takes over ---------- */

  const track = $(".voices-track");
  if (track) {
    const cards = [...track.children];
    const pause = $("[data-pause]");
    let active = 0;
    let moving;

    /* Phones snap card by card. Wide screens show several, so the row slides in even steps. */
    const room = () => track.scrollWidth - track.clientWidth;
    const place = (i) =>
      getComputedStyle(track).scrollSnapType === "none"
        ? (room() * i) / (cards.length - 1)
        : Math.min(cards[i].offsetLeft - cards[0].offsetLeft, room());
    const show = (n, scroll = true) => {
      active = (n + cards.length) % cards.length;
      cards.forEach((c, i) => c.classList.toggle("is-active", i === active));
      if (!scroll) return;
      clearTimeout(moving);
      moving = setTimeout(() => (moving = 0), 900);
      track.scrollTo({ left: place(active), behavior: calm.matches ? "auto" : "smooth" });
    };
    show(0, false);

    $$("[data-move]").forEach((btn) => btn.addEventListener("click", () => show(active + +btn.dataset.move)));
    track.addEventListener("animationend", (e) => e.animationName === "read" && show(active + 1));

    /* Reading by swipe or trackpad picks the card you land on */
    track.addEventListener("scroll", () => {
      if (moving || room() < 8) return;
      const gap = (i) => Math.abs(track.scrollLeft - place(i));
      const n = cards.reduce((best, _, i) => (gap(i) < gap(best) ? i : best), 0);
      if (n !== active) show(n, false);
    }, { passive: true });

    if (calm.matches) pause.hidden = true;
    pause.addEventListener("click", () => {
      const held = track.classList.toggle("is-held");
      pause.classList.toggle("is-paused", held);
      pause.setAttribute("aria-label", held ? "Play testimonials" : "Pause testimonials");
    });
    new IntersectionObserver(([e]) => track.classList.toggle("is-live", e.isIntersecting), { threshold: 0.4 }).observe(track);

    /* Drag with the mouse, or click a card to read it */
    let grab;
    track.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button === 0) grab = { x: e.clientX, left: track.scrollLeft, moved: false };
    });
    addEventListener("pointermove", (e) => {
      if (!grab) return;
      const by = e.clientX - grab.x;
      if (!grab.moved && Math.abs(by) < 6) return;
      grab.moved = true;
      clearTimeout(moving);
      moving = 0;
      track.classList.add("is-dragging");
      track.scrollLeft = grab.left - by;
    });
    const drop = () => {
      if (!grab) return;
      const { moved } = grab;
      grab = undefined;
      track.classList.remove("is-dragging");
      if (moved) show(active);
    };
    addEventListener("pointerup", (e) => {
      const card = grab && !grab.moved && e.target.closest?.(".voice");
      drop();
      if (card) show(cards.indexOf(card));
    });
    addEventListener("pointercancel", drop);
  }

  /* ---------- Reasons (why choose us): the photo follows the one being read ---------- */

  const list = $(".case-list");
  if (list) {
    const cases = [...list.children];
    const photos = [...$(".case-photos").children];
    const read = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const n = cases.indexOf(e.target);
          [cases, photos].forEach((set) => set.forEach((el, i) => el.classList.toggle("is-on", i === n)));
        }),
      { rootMargin: matchMedia("(max-width: 56rem)").matches ? "-66% 0px -33%" : "-52% 0px -47%" }
    );
    list.classList.add("is-live");
    [cases[0], photos[0]].forEach((el) => el.classList.add("is-on"));
    cases.forEach((c) => read.observe(c));
  }

  /* ---------- Section marker (services) ---------- */

  const jumps = $$(".jump a");
  if (jumps.length) {
    const spy = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          jumps.forEach((a) => {
            const here = a.hash === "#" + e.target.id;
            a.classList.toggle("is-here", here);
            if (here) a.closest("ul").scrollTo({ left: a.offsetLeft - 24, behavior: "smooth" });
          });
        }),
      { rootMargin: "-35% 0px -60%" }
    );
    $$(".service").forEach((s) => spy.observe(s));
  }
})();
