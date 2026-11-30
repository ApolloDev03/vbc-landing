/* Apply saved theme before the page is painted. */
(function(){let theme;try{theme=localStorage.getItem('vbc-theme')}catch(e){}document.documentElement.setAttribute('data-theme',theme||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'));})();
document.addEventListener('DOMContentLoaded',function(){
/* ==========================================================================
   Shared behaviour: theme, header, nav lens, buttons, modal, toast, reveal
   ========================================================================== */
(function () {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Theme (circular reveal from the toggle) ---------- */
  function setTheme(t) {
    root.setAttribute("data-theme", t);
    try { localStorage.setItem("vbc-theme", t); } catch (e) {}
    $$(".theme-toggle").forEach(b => b.setAttribute("aria-label", t === "dark" ? "Switch to light theme" : "Switch to dark theme"));
  }
  $$(".theme-toggle").forEach(btn => {
    btn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      if (!document.startViewTransition || reduceMotion) return setTheme(next);
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const vt = document.startViewTransition(() => setTheme(next));
      vt.ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 650, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)" }
        );
      });
    });
  });
  let savedTheme; try { savedTheme = localStorage.getItem("vbc-theme"); } catch(e) {}
  setTheme(savedTheme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));

  /* ---------- Header: compact on scroll, mobile menu ---------- */
  const header = $(".site-header");
  if (header) {
    const onScroll = () => header.classList.toggle("scrolled", scrollY > 20);
    onScroll(); addEventListener("scroll", onScroll, { passive: true });
    const mt = $(".menu-toggle");
    mt && mt.addEventListener("click", () => {
      const open = header.classList.toggle("nav-open");
      mt.setAttribute("aria-expanded", open);
    });
    $$(".nav-links a").forEach(a => a.addEventListener("click", () => header.classList.remove("nav-open")));
  }

  /* ---------- Nav lens: a pill that slides to the hovered link ---------- */
  const links = $(".nav-links");
  if (links) {
    const lens = $(".nav-lens", links);
    const moveTo = a => {
      if (!a) { lens.style.opacity = 0; return; }
      lens.style.width = a.offsetWidth + "px";
      lens.style.transform = `translateX(${a.parentElement.offsetLeft}px)`;
      lens.style.opacity = 1;
    };
    $$("a", links).forEach(a => {
      a.addEventListener("mouseenter", () => moveTo(a));
      a.addEventListener("focus", () => moveTo(a));
    });
    links.addEventListener("mouseleave", () => moveTo($("a.active", links)));
    moveTo($("a.active", links));

    // highlight the section in view
    const sections = $$("a[href^='#']", links).filter(a => a.getAttribute("href").length > 1).map(a => $(a.getAttribute("href"))).filter(Boolean);
    if (sections.length && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          $$("a", links).forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
          if (!links.matches(":hover")) moveTo($("a.active", links));
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      sections.forEach(s => io.observe(s));
    }
  }

  /* ---------- Buttons: click ripple + pointer-tracked fill ---------- */
  document.addEventListener("pointerdown", e => {
    const b = e.target.closest(".btn");
    if (!b || reduceMotion) return;
    const r = b.getBoundingClientRect();
    const s = Math.max(r.width, r.height);
    const span = $("#rippleTemplate").content.firstElementChild.cloneNode(true);
    span.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.appendChild(span);
    setTimeout(() => span.remove(), 700);
  });
  document.addEventListener("pointermove", e => {
    const b = e.target.closest(".btn-ghost");
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--mx", e.clientX - r.left + "px");
    b.style.setProperty("--my", e.clientY - r.top + "px");
  });

  /* ---------- Toast ---------- */
  let toastTimer;
  window.vbcToast = function (msg) {
    let t = $(".toast");

    $("span", t).textContent = msg;
    requestAnimationFrame(() => t.classList.add("show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
  };

  /* ---------- Modal ("Talk to us") ---------- */
  const modal = $("#talkModal");
  let lastFocus;
  function openModal() {
    if (!modal) return;
    lastFocus = document.activeElement;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => $("input", modal)?.focus(), 200);
  }
  function closeModal() {
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    lastFocus && lastFocus.focus();
  }
  $$("[data-open-modal]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); openModal(); }));
  if (modal) {
    $(".modal-close", modal).addEventListener("click", closeModal);
    modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && modal.classList.contains("open")) closeModal(); });
    $("form", modal).addEventListener("submit", e => {
      e.preventDefault();
      if (!window.vbcValidate(e.target)) return;
      e.target.reset();
      closeModal();
      vbcToast("Message sent. We'll call you back shortly.");
    });
  }

  /* ---------- Simple form validation (shared) ---------- */
  window.vbcValidate = function (form) {
    let ok = true;
    $$("[required]", form).forEach(input => {
      const field = input.closest(".field");
      let valid = input.value.trim() !== "";
      if (valid && input.type === "email") valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
      if (valid && input.dataset.type === "mobile") valid = /^[6-9]\d{9}$/.test(input.value.replace(/\D/g, "").slice(-10)) && input.value.replace(/\D/g, "").length >= 10;
      if (valid && input.minLength > 0) valid = input.value.length >= input.minLength;
      field && field.classList.toggle("invalid", !valid);
      if (!valid && ok) { input.focus(); ok = false; }
    });
    return ok;
  };
  document.addEventListener("input", e => {
    const f = e.target.closest(".field.invalid");
    f && f.classList.remove("invalid");
  });

  /* ---------- Password show / hide ---------- */
  $$(".eye").forEach(btn => btn.addEventListener("click", () => {
    const input = btn.parentElement.querySelector("input");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    $("i", btn).classList.toggle("fa-eye-slash", show);
    $("i", btn).classList.toggle("fa-eye", !show);
    btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
  }));

  /* ---------- Reveal on scroll (quiet, once) ---------- */
  const revealEls = $$(".reveal, .steps");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { threshold: .18 });
    revealEls.forEach(el => io.observe(el));
  } else revealEls.forEach(el => el.classList.add("in"));

  /* ---------- Footer year ---------- */
  $$("[data-year]").forEach(el => el.textContent = new Date().getFullYear());
})();

/* ==========================================================================
   Landing page: hero tap sequence, card-deck slider, NFC flip card
   Uses card markup declared in index.html
   ========================================================================== */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Hero: NFC card taps the phone, profile opens (loops) ---------- */
  const stage = $("#stage");
  if (stage) {
    if (reduceMotion) { stage.classList.add("ready", "tapped"); }
    else {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const tap = async () => {
        stage.classList.add("tapping");
        await wait(800);
        stage.classList.remove("tapping");
        stage.classList.add("tapped");
      };
      (async function loop() {
        await wait(1300);
        stage.classList.add("ready");
        await wait(400);
        await tap();
        while (true) {
          await wait(4500);                       // show the opened profile
          if (document.hidden) { await wait(1000); continue; }
          stage.classList.remove("tapped");      // profile closes, card returns
          await wait(1100);
          await tap();
        }
      })();
    }
  }

  /* ---------- Card deck: a hand of cards that fans around the active one ---------- */
  const deck = $("#deck");
  if (deck) {
    const nameEl = $("#deckName"), subEl = $("#deckSub"), useEl = $("#deckUse");
    let list = [], cards = [], active = 0, drag = null, auto = null, paused = false;

    const angleStep = () => (innerWidth < 600 ? 9 : 11);

    function build() {
      cards = $$(".deck-card", deck);
      list = cards.map(c => ({id:c.dataset.layout,title:c.dataset.title,category:c.dataset.category}));
      active = Math.min(Math.floor(list.length / 2), list.length - 1);
      // deal-in: start stacked below, then fan out
      cards.forEach(c => { c.style.transition = "none"; c.style.transform = "translateY(140px) scale(.8)"; c.style.opacity = 0; });
      deck.offsetHeight;
      cards.forEach((c, i) => {
        c.style.transition = "";
        c.style.transitionDelay = reduceMotion ? "0ms" : Math.abs(i - active) * 60 + "ms";
      });
      layout();
      setTimeout(() => cards.forEach(c => (c.style.transitionDelay = "")), 900);
    }

    // signed shortest distance between j and active on a loop
    function rel(j, shift = 0) {
      const n = list.length;
      let o = j - active - shift;
      if (n > 2) { o = ((o % n) + n) % n; if (o > n / 2) o -= n; }
      return o;
    }

    function layout(shift = 0) {
      const step = angleStep();
      cards.forEach((c, j) => {
        const o = rel(j, shift);
        const a = Math.abs(o);
        const visible = a <= 3.2;
        c.style.zIndex = String(100 - Math.round(a * 10));
        c.style.opacity = visible ? String(Math.max(0, 1 - Math.max(0, a - 2) * .9)) : "0";
        c.style.pointerEvents = a < 2.5 ? "auto" : "none";
        c.style.transform =
          `translateY(${a * 14}px) rotate(${o * step}deg) scale(${1 - Math.min(a, 3) * .07})`;
        c.classList.toggle("is-active", Math.round(o) === 0 && shift === 0);
        c.setAttribute("aria-hidden", Math.round(o) !== 0);
      });
      const d = list[active];
      if (d && shift === 0) {
        nameEl.textContent = d.title;
        subEl.textContent = `Layout ${d.id}, ${d.category}`;
        useEl.href = `register.html?layout=${d.id}`;
      }
    }

    function go(delta) {
      if (!list.length) return;
      active = (active + delta + list.length) % list.length;
      layout();
    }

    $("#deckPrev").addEventListener("click", () => { go(-1); restart(); });
    $("#deckNext").addEventListener("click", () => { go(1); restart(); });
    deck.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") { go(1); restart(); }
      if (e.key === "ArrowLeft") { go(-1); restart(); }
    });

    // drag: the whole hand rotates with your finger
    const PX_PER_CARD = 150;
    deck.addEventListener("pointerdown", e => {
      const card = e.target.closest(".deck-card"); if (!card) return;
      drag = { x: e.clientX, dx: 0, card, moved: false };
      deck.setPointerCapture(e.pointerId);
      cards.forEach(c => c.classList.add("dragging"));
    });
    deck.addEventListener("pointermove", e => {
      if (!drag) return;
      drag.dx = e.clientX - drag.x;
      if (Math.abs(drag.dx) > 4) drag.moved = true;
      layout(-drag.dx / PX_PER_CARD);
    });
    const endDrag = () => {
      if (!drag) return;
      cards.forEach(c => c.classList.remove("dragging"));
      const steps = Math.round(-drag.dx / PX_PER_CARD) || (Math.abs(drag.dx) > 50 ? -Math.sign(drag.dx) : 0);
      if (!drag.moved) {
        // a click on a side card brings it to the front
        const j = +drag.card.dataset.i;
        if (j !== active) { active = j; }
        layout();
      } else go(steps);
      drag = null; restart();
    };
    deck.addEventListener("pointerup", endDrag);
    deck.addEventListener("pointercancel", endDrag);

    // autoplay: pauses on hover, focus, off-screen; off for reduced motion
    function restart() {
      clearInterval(auto);
      if (reduceMotion) return;
      auto = setInterval(() => { if (!paused && !drag) go(1); }, 3800);
    }
    deck.addEventListener("mouseenter", () => (paused = true));
    deck.addEventListener("mouseleave", () => (paused = false));
    deck.addEventListener("focusin", () => (paused = true));
    deck.addEventListener("focusout", () => (paused = false));
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => { paused = !en.isIntersecting; }).observe(deck);
    }
    addEventListener("resize", () => layout());

    build();
    restart();
  }

  /* ---------- FAQ: one open at a time ---------- */
  const faq = $("#faqList");
  if (faq) {
    faq.addEventListener("click", e => {
      const q = e.target.closest(".faq-q"); if (!q) return;
      const item = q.closest(".faq-item");
      const willOpen = !item.classList.contains("open");
      $$(".faq-item", faq).forEach(it => {
        const on = it === item && willOpen;
        it.classList.toggle("open", on);
        $(".faq-q", it).setAttribute("aria-expanded", on);
      });
    });
  }

  /* ---------- NFC flip card ---------- */
  const flip = $("#flipCard");
  if (flip) {
    const toggle = () => {
      flip.classList.toggle("flipped");
      flip.setAttribute("aria-pressed", flip.classList.contains("flipped"));
    };
    flip.addEventListener("click", toggle);
    flip.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });

  }
})();

/* ==========================================================================
   Login + register pages
   Hook your backend where you see "TODO: backend".
   ========================================================================== */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- LOGIN ---------- */

  const seg = $("#loginMode");
  if (seg) {
    const pwForm = $("#pwForm"), otpForm = $("#otpForm");
    const setMode = m => {
      seg.dataset.mode = m;
      $$("button", seg).forEach(b => b.setAttribute("aria-selected", b.dataset.mode === m));
      pwForm.hidden = m !== "password";
      otpForm.hidden = m !== "otp";
      // carry the number across
      const from = m === "otp" ? $("#lMobile") : $("#oMobile");
      const to = m === "otp" ? $("#oMobile") : $("#lMobile");
      if (from.value && !to.value) to.value = from.value;
    };
    $$("button", seg).forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
    $$("[data-switch]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); setMode(a.dataset.switch); }));

    pwForm.addEventListener("submit", e => {
      e.preventDefault();
      if (!vbcValidate(pwForm)) return;
      // TODO: backend — POST mobile + password, then redirect to the dashboard
      vbcToast("Logged in. Opening your dashboard…");
    });

    // OTP boxes: auto-advance, backspace, paste
    const boxes = $$(".otp input");
    boxes.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(-1);
        if (inp.value && boxes[i + 1]) boxes[i + 1].focus();
      });
      inp.addEventListener("keydown", e => { if (e.key === "Backspace" && !inp.value && boxes[i - 1]) boxes[i - 1].focus(); });
      inp.addEventListener("paste", e => {
        const d = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
        if (!d) return; e.preventDefault();
        d.split("").forEach((ch, k) => boxes[k] && (boxes[k].value = ch));
        boxes[Math.min(d.length, 5)].focus();
      });
    });

    let codeSent = false;
    otpForm.addEventListener("submit", e => {
      e.preventDefault();
      if (!vbcValidate(otpForm)) return;
      if (!codeSent) {
        // TODO: backend — request an SMS code for this number
        codeSent = true;
        $("#otpBoxes").hidden = false;
        $("#otpBtn span").textContent = "Verify and log in";
        $("#otpBtn i").classList.replace("fa-paper-plane", "fa-arrow-right");
        boxes[0].focus();
        vbcToast("Code sent by SMS.");
        return;
      }
      const code = boxes.map(b => b.value).join("");
      if (code.length < 6) { boxes.find(b => !b.value).focus(); return; }
      // TODO: backend — verify the code
      vbcToast("Verified. Opening your dashboard…");
    });
  }

  /* ---------- REGISTER: the NFC card fills in as you type ---------- */
  const reg = $("#regForm");
  if (reg) {
    const card = $("#regCard");
    const val = id => ($("#" + id)?.value || "").trim();
    const outs = key => $$(`[data-out="${key}"]`, card);
    const blank = { company: "Your company", name: "Your name", phone: "+91 98XXX XXXXX", email: "you@company.com", place: "Your city, State" };
    const slug = t => t.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
    const initials = t => t.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "YC";
    const phoneFmt = t => {
      const d = t.replace(/\D/g, "").slice(-10);
      if (!d) return "";
      return "+91 " + (d.length > 5 ? d.slice(0, 5) + " " + d.slice(5) : d);
    };

    // which side of the card each field lives on, and what it updates
    const map = {
      rCompany: { side: "front", keys: ["company", "initials", "url"] },
      rGst:     { side: "front", keys: ["gst"] },
      rAddress: { side: "front", keys: ["place"] },
      rCity:    { side: "front", keys: ["place"] },
      rState:   { side: "front", keys: ["place"] },
      rPin:     { side: "front", keys: ["place"] },
      rName:    { side: "back",  keys: ["name"] },
      rEmail:   { side: "back",  keys: ["email"] },
      rMobile:  { side: "back",  keys: ["phone"] }
    };

    function compute() {
      const company = val("rCompany");
      const place = [val("rCity"), val("rState")].filter(Boolean).join(", ") + (val("rPin") ? " " + val("rPin") : "");
      return {
        company: company || blank.company,
        initials: initials(company),
        url: "vbcardindia.com/" + (slug(company) || "your-company"),
        gst: val("rGst").toUpperCase(),
        place: place || (val("rAddress") ? val("rAddress") : blank.place),
        name: val("rName") || blank.name,
        email: val("rEmail") || blank.email,
        phone: phoneFmt(val("rMobile")) || blank.phone
      };
    }

    function paint(changedKeys = []) {
      const data = compute();
      Object.entries(data).forEach(([k, v]) => outs(k).forEach(el => {
        if (el.textContent !== v) {
          el.textContent = v;
          if (changedKeys.includes(k)) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
        }
      }));
      const gst = outs("gst")[0]; if (gst) gst.hidden = !data.gst;
      if (gst && data.gst) gst.textContent = "GSTIN " + data.gst;
    }

    function setSide(side) { card.classList.toggle("show-back", side === "back"); }

    function setTyping(id, on) {
      $$("[data-out].typing", card).forEach(el => el.classList.remove("typing"));
      if (!on || !map[id]) return;
      const key = map[id].keys[0];
      outs(key).forEach(el => el.classList.add("typing"));
    }

    // progress checklist
    const steps = $$("#rpSteps li");
    const required = ["rCompany", "rName", "rEmail", "rMobile"];
    const okField = id => {
      const el = $("#" + id), v = val(id);
      if (!v) return false;
      if (el.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      if (el.dataset.type === "mobile") return /^[6-9]\d{9}$/.test(v.replace(/\D/g, "").slice(-10));
      return true;
    };
    let wasComplete = false;
    function progress(activeId) {
      const all = steps.map(li => li.dataset.f);
      const done = all.filter(okField);
      steps.forEach(li => {
        li.classList.toggle("done", okField(li.dataset.f));
        li.classList.toggle("now", li.dataset.f === activeId);
      });
      const pct = Math.round((done.length / all.length) * 100);
      $("#rpBar").style.width = pct + "%";
      $("#rpPct").textContent = pct + "%";
      const nextReq = required.find(id => !okField(id));
      const labels = { rCompany: "Let's start with your company name", rName: "Now, who should customers contact?",
                       rEmail: "Add your email address", rMobile: "Add your mobile number" };
      const complete = !nextReq;
      $("#rpLabel").textContent = complete ? (pct === 100 ? "Your card is complete" : "Ready to start. Add your city to finish") : labels[nextReq];
      if (complete && !wasComplete) {
        card.classList.remove("celebrate"); void card.offsetWidth; card.classList.add("celebrate");
        const b = $("#tapBurst"); b.classList.remove("go"); void b.offsetWidth; b.classList.add("go");
      }
      wasComplete = complete;
    }

    Object.keys(map).forEach(id => {
      const el = $("#" + id); if (!el) return;
      el.addEventListener("focus", () => { setSide(map[id].side); setTyping(id, true); progress(id); });
      el.addEventListener("blur", () => setTyping(id, false));
      el.addEventListener("input", () => { setSide(map[id].side); paint(map[id].keys); progress(id); });
    });

    // layout chosen on the landing page (register.html?layout=106)
    const layoutId = new URLSearchParams(location.search).get("layout");
    if (layoutId) {
      $("#rLayout").value = layoutId;
      const l = [...($("#layoutNames")?.content.querySelectorAll("[data-layout]") || [])].find(x => x.dataset.layout === layoutId);
      const chip = $("#rpLayout");
      chip.textContent = `Layout ${layoutId}${l ? ", " + l.textContent : ""} selected`;
      chip.hidden = false;
    }

    paint(); progress();

    reg.addEventListener("submit", e => {
      e.preventDefault();
      if (!vbcValidate(reg)) { const f = reg.querySelector(".field.invalid input"); f && setSide(map[f.id]?.side); return; }
      // TODO: backend - POST the form fields (and #rLayout) to create the account
      card.classList.remove("celebrate"); void card.offsetWidth; card.classList.add("celebrate");
      vbcToast("Account created. Opening your dashboard…");
    });
  }
})();


(function(){
 const content=document.querySelector('#postContent'); if(!content)return;
 const slug=new URLSearchParams(location.search).get('post');
 if(slug && content.firstElementChild.dataset.post!==slug){
  const template=[...document.querySelectorAll('template[data-blog]')].find(t=>t.dataset.blog===slug);
  if(template)content.replaceChildren(template.content.cloneNode(true));else document.querySelector('#notFound').hidden=false;
 }
 const art=document.querySelector('#article'), title=art.querySelector('h1').textContent;
 document.title=title+' | Virtual Business Card India';
 document.querySelector('meta[name="description"]').content=art.querySelector('.detail-excerpt').textContent;
 const ring=document.querySelector('#readRing'),val=document.querySelector('#ringVal'),pct=document.querySelector('#ringPct');
 const update=()=>{const r=art.getBoundingClientRect(),k=Math.min(1,Math.max(0,(innerHeight*.5-r.top)/(r.height-innerHeight*.5||1)));val.style.strokeDashoffset=132*(1-k);pct.textContent=Math.round(k*100)+'%';ring.classList.toggle('show',scrollY>innerHeight*.5);};
 addEventListener('scroll',update,{passive:true});update();ring.addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'}));
})();

});
