/* templates.js
   Page sections: hero video orbit, categories, toolkit words and pricing.
   Libraries (jQuery, GSAP, ScrollTrigger, Lenis, Swup) load first, from js/libs/. */

/* ========================================================================
   Hero: rotating words, video orbit and canvas sizes
   ======================================================================== */
var pillPush = 0.4;
var homeWordsEvery = 2400;
var homeOrbitTurn = 140;
var homeOrbitFlat = 1;
var homeOrbitScroll = 1.1;
var homeOrbitBoost = 22;
var homeRingScroll = 0.45;
var homeRingPace = [1.8, 1.35, 1, 0.75, 0.55];
var homeRingsPhone = 0;
var homeLater = 0.5;
$(document).on("initPage", function () {
  initHeaderHomeBlock();
  initHeaderHomeWords();
  initHeaderHomeCanvas();
  initHeaderHomePills();
});
function initHeaderHomeBlock() {
  $(".headerHomeBlock .titleWrapper").each(function (i, el) {
    gsap.set(el, { opacity: 1 });
    ScrollTrigger.create({
      start: 0,
      end: function () {
        return $(window).height() * 0.5;
      },
      scrub: true,
      onUpdate: function (self) {
        gsap.set(el, { opacity: 1 - self.progress });
      },
    });
  });
}
function initHeaderHomeWords() {
  $(".headerHomeBlock .ticker").each(function () {
    var box = this,
      words = [];
    try {
      words = JSON.parse(box.getAttribute("data-ticker") || "[]");
    } catch (e) {}
    clearInterval(box.homeTimer);
    if (words.length < 2) return;
    var n = words.length,
      on = n - 1;
    var word = function (i) {
      return words[((i % n) + n) % n];
    };
    var lines = [].slice.call(box.querySelectorAll(".tickerWord"));
    if (lines.length !== 5) return;
    box.homeTimer = setInterval(function () {
      if (!document.body.contains(box)) {
        clearInterval(box.homeTimer);
        return;
      }
      if (document.hidden) return;
      on--;
      lines.forEach(function (el) {
        var s = +el.getAttribute("data-s") + 1;
        if (s > 1) {
          el.classList.add("instant");
          el.setAttribute("data-s", -4);
          el.textContent = word(on - 3);
          el.offsetWidth;
          el.classList.remove("instant");
          el.setAttribute("data-s", -3);
        } else {
          el.setAttribute("data-s", s);
        }
        if (s === 0) el.removeAttribute("aria-hidden");
        else el.setAttribute("aria-hidden", "true");
      });
    }, homeWordsEvery);
  });
}
function initHeaderHomeCanvas() {
  $(".headerHomeBlock").each(function () {
    var block = this,
      canvas = block.querySelector(".canvas");
    if (!canvas || canvas.homeReady) return;
    canvas.homeReady = true;
    var pivot = canvas.querySelector(".pivot");
    var rings = [].slice.call(canvas.querySelectorAll(".rings i")),
      ringRush = { v: 1 };
    var ringsTurning = window.innerWidth <= 580 ? homeRingsPhone : rings.length;
    var ringRuns = rings
        .map(function (ring, i) {
          return ring.animate && i < ringsTurning
            ? ring.animate([{ rotate: "0deg" }, { rotate: "360deg" }], {
                duration: (homeOrbitTurn * 1000) / (homeRingPace[i] || 1),
                iterations: Infinity,
              })
            : null;
        })
        .filter(Boolean),
      ringRate = 1;
    var ringsGo = function (on) {
      ringRuns.forEach(function (a) {
        if (on) a.play();
        else a.pause();
      });
    };
    var cards = [].slice.call(canvas.querySelectorAll(".card"));
    var on = function (el, x, y, flat) {
      y = y / flat;
      return {
        el: el,
        r: Math.sqrt(x * x + y * y),
        a: Math.atan2(y, x),
        flat: flat,
      };
    };
    var orbit = [].slice
      .call(canvas.querySelectorAll(".card, .orbitLabel"))
      .map(function (el) {
        gsap.set(el, { xPercent: -50, yPercent: -50, force3D: true });
        var o = on(
          el,
          +el.getAttribute("data-x"),
          +el.getAttribute("data-y"),
          homeOrbitFlat
        );
        o.setX = gsap.quickSetter(el, "x", "px");
        o.setY = gsap.quickSetter(el, "y", "px");
        o.push = -1;
        return o;
      });
    var turn = 0,
      onScreen = true,
      entry = { turn: -0.55, r: 0.78 },
      entered = false,
      boost = 0,
      lastY = window.scrollY;
    var phone = null,
      frames = 0;
    var measure = function () {
      if (window.innerWidth > 580) {
        phone = null;
        cards.forEach(function (c) {
          c.style.removeProperty("--push");
        });
        orbit.forEach(function (o) {
          o.push = -1;
        });
        return;
      }
      var cb = canvas.getBoundingClientRect(),
        mid = canvas.querySelector(".center"),
        mb = mid ? mid.getBoundingClientRect() : null;
      phone = {
        seen: cards.filter(function (c) {
          return c.offsetParent !== null;
        }),
        r:
          rings.length > 1
            ? (rings[0].offsetWidth + rings[1].offsetWidth) / 4
            : pivot.offsetWidth,
        box: mb
          ? {
              l: mb.left - cb.left,
              t: mb.top - cb.top,
              r: mb.right - cb.left,
              b: mb.bottom - cb.top,
            }
          : null,
        size: cards.map(function (c) {
          return [c.offsetWidth, c.offsetHeight];
        }),
      };
    };
    var over = function (i, x, y) {
      var b = phone.box,
        s = phone.size[i];
      if (!b || !s[0]) return 0;
      var w = Math.max(
          0,
          Math.min(x + s[0] / 2, b.r) - Math.max(x - s[0] / 2, b.l)
        ),
        h = Math.max(
          0,
          Math.min(y + s[1] / 2, b.b) - Math.max(y - s[1] / 2, b.t)
        );
      return (w * h) / (s[0] * s[1]);
    };
    var place = function () {
      var u = pivot.offsetWidth / 100,
        cx = pivot.offsetLeft,
        cy = pivot.offsetTop;
      if (phone && ++frames % 30 === 0)
        phone.size = cards.map(function (c) {
          return [c.offsetWidth, c.offsetHeight];
        });
      orbit.forEach(function (o) {
        var a = o.a + turn + entry.turn,
          r = o.r * entry.r * u,
          i = cards.indexOf(o.el);
        if (phone && i >= 0) {
          var k = phone.seen.indexOf(o.el);
          if (k < 0) return;
          a =
            -Math.PI / 2 +
            (k * 2 * Math.PI) / phone.seen.length +
            turn +
            entry.turn;
          r = phone.r * entry.r;
        }
        var x = cx + Math.cos(a) * r,
          y = cy + Math.sin(a) * r * o.flat;
        o.setX(x);
        o.setY(y);
        if (phone && i >= 0) {
          var push = Math.round(over(i, x, y) * 200) / 200;
          if (push !== o.push) {
            o.push = push;
            o.el.style.setProperty("--push", push);
          }
        }
      });
    };
    measure();
    $(window).on("resize", function () {
      if (document.body.contains(block)) measure();
    });
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(measure);
    var tick = function (time, dt) {
      if (!document.body.contains(block)) {
        stopTick();
        return;
      }
      if (!onScreen) return;
      var y = window.scrollY,
        v = Math.max(
          Math.abs(
            window.scroller && typeof scroller.velocity === "number"
              ? scroller.velocity
              : 0
          ),
          Math.abs(y - lastY)
        );
      lastY = y;
      var aim = Math.min(homeOrbitBoost, Math.abs(v) * homeOrbitScroll);
      boost += (aim - boost) * (aim > boost ? 0.18 : 0.05);
      var step = ((((1 + boost) * dt) / 1000) * 360) / homeOrbitTurn;
      turn += (step * Math.PI) / 180;
      var rate = (1 + boost * homeRingScroll) * ringRush.v;
      if (
        Math.abs(rate - ringRate) > 0.03 ||
        (rate !== ringRate && Math.abs(rate - 1) < 0.03)
      ) {
        ringRate = Math.abs(rate - 1) < 0.03 ? 1 : rate;
        ringRuns.forEach(function (a) {
          if (a.updatePlaybackRate) a.updatePlaybackRate(ringRate);
          else a.playbackRate = ringRate;
        });
      }
      place();
    };
    var byTop = function (els) {
      var y = function (el) {
        var o = orbit.filter(function (o) {
          return o.el === el;
        })[0];
        return Math.sin(o.a + turn + entry.turn) * o.r * entry.r * o.flat;
      };
      return els.slice().sort(function (a, b) {
        return y(a) - y(b);
      });
    };
    byTop(cards).forEach(function (card, i) {
      card.style.transitionDelay =
        "0s, 0s, " + (homeLater + 0.7 + i * 0.08).toFixed(2) + "s";
    });
    place();
    var stopTick = window.gymTickWhileSeen
      ? gymTickWhileSeen(canvas, tick, "100px")
      : (gsap.ticker.add(tick),
        function () {
          gsap.ticker.remove(tick);
        });
    $(window).on("resize", place);
    var pageIn =
      document.readyState === "complete"
        ? Promise.resolve()
        : new Promise(function (done) {
            window.addEventListener("load", done, { once: true });
            setTimeout(done, 2500);
          });
    var introGone = new Promise(function (done) {
      var html = document.documentElement;
      if (!html.classList.contains("intro")) return done();
      var watch = new MutationObserver(function () {
        if (!html.classList.contains("intro")) {
          watch.disconnect();
          done();
        }
      });
      watch.observe(html, { attributes: true, attributeFilter: ["class"] });
      setTimeout(function () {
        watch.disconnect();
        done();
      }, 6000);
    });
    var loaded = Promise.all([pageIn, introGone]);
    var srcFor = function (card, v) {
      if (window.innerWidth <= 580 && v.getAttribute("data-mobile-src"))
        return v.getAttribute("data-mobile-src");
      var panel = canvas.querySelector(".canvasPanel");
      var u =
        panel && panel.offsetWidth
          ? panel.offsetWidth / 1264
          : window.innerWidth / 1600;
      var k = parseFloat(getComputedStyle(block).getPropertyValue("--k")) || 1;
      var need =
        (card.classList.contains("small") ? 99 : 175) *
        u *
        k *
        Math.min(window.devicePixelRatio || 1, 2);
      var sizes = [
        ["data-mobile-src", "data-mobile-w"],
        ["data-mid-src", "data-mid-w"],
      ];
      for (var i = 0; i < sizes.length; i++) {
        var s = v.getAttribute(sizes[i][0]),
          w = +v.getAttribute(sizes[i][1]) || 0;
        if (s && w >= need) return s;
      }
      return v.getAttribute("data-src");
    };
    var play = function () {
      loaded.then(function () {
        if (onScreen) playNow();
      });
    };
    var playNow = function () {
      cards.forEach(function (card) {
        var v = card.querySelector("video");
        if (!v || !v.getAttribute("data-src") || card.offsetParent === null)
          return;
        var src = srcFor(card, v);
        if (v.getAttribute("src") !== src) v.setAttribute("src", src);
        v.onplaying = function () {
          v.classList.add("playing");
        };
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      });
    };
    var pause = function () {
      cards.forEach(function (card) {
        var v = card.querySelector("video");
        if (v) v.pause();
      });
    };
    if (block.getBoundingClientRect().bottom < 0) {
      entered = true;
      entry.turn = 0;
      entry.r = 1;
      var items0 = canvas.querySelectorAll(".card, .orbitLabel");
      gsap.set(items0, { opacity: 1, transition: "none" });
      place();
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          gsap.set(items0, { clearProps: "transition" });
        });
      });
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          onScreen = entries[0].isIntersecting;
          if (onScreen && !entered) {
            entered = true;
            gsap.to(entry, {
              turn: 0,
              r: 1,
              duration: 2.6,
              ease: "expo.out",
              delay: homeLater + 0.65,
            });
          }
          if (onScreen) play();
          else pause();
          ringsGo(onScreen);
        },
        { rootMargin: "100px" }
      ).observe(canvas);
    } else {
      entry.turn = 0;
      entry.r = 1;
      play();
    }
  });
}
function initHeaderHomePills() {
  $(document).off("mousemove.headerHomePills");
  $(document).off("mouseleave.headerHomePills");
  var noHover =
    window.matchMedia &&
    window.matchMedia("(hover: none), (pointer: coarse)").matches;
  if (
    $("html").hasClass("touch") ||
    noHover ||
    $(window).width() <= 1080 ||
    $(".headerHomeBlock .pill").length === 0
  )
    return;
  var pills = $(".headerHomeBlock .pill")
    .get()
    .map(function (el) {
      gsap.set(el, { x: 0, y: 0 });
      return {
        el: el,
        toX: gsap.quickTo(el, "x", { duration: 0.6, ease: "power3.out" }),
        toY: gsap.quickTo(el, "y", { duration: 0.6, ease: "power3.out" }),
      };
    });
  $(document).on("mousemove.headerHomePills", function (e) {
    pills.forEach(function (p) {
      var rect = p.el.getBoundingClientRect();
      var w = rect.width,
        h = rect.height;
      var cx = rect.left - gsap.getProperty(p.el, "x") + w / 2,
        cy = rect.top - gsap.getProperty(p.el, "y") + h / 2;
      var dx = e.clientX - cx,
        dy = e.clientY - cy;
      var ex = Math.max(0, Math.abs(dx) - w / 2),
        ey = Math.max(0, Math.abs(dy) - h / 2);
      var edge = Math.sqrt(ex * ex + ey * ey),
        distance = Math.sqrt(dx * dx + dy * dy),
        k = 0;
      if (edge < h && distance > 0) {
        var t = 1 - edge / h,
          force = t * t * (3 - 2 * t);
        k = (-h * pillPush * force) / distance;
      }
      p.toX(dx * k);
      p.toY(dy * k);
    });
  });
  $(document).on("mouseleave.headerHomePills", function () {
    pills.forEach(function (p) {
      p.toX(0);
      p.toY(0);
    });
  });
}

/* ========================================================================
   Categories list with video strips
   ======================================================================== */
var catsDrift = 0.3;
var catsPush = 1.2;
var catsEase = 0.12;
var catsEvery = 2800;
var catsSpring = 11;
var catsSwing = 0.62;
var catsWave = 0.063;
var catsFade = 8;
var catsPhoneVideos = 3;
var catsPhoneKeep = 4;
var catsPhoneAt = 0.45;
$(document).on("initPage", function () {
  $(".categoriesBlock").each(function () {
    initCategories(this);
  });
});
var catsPointer = null;
$(document).on("mousemove", function (e) {
  catsPointer = { x: e.clientX, y: e.clientY };
});
$(document).on("mouseout", function (e) {
  if (!e.relatedTarget) catsPointer = null;
});
var catsHeader = null;
function catsMenuOpen() {
  if (!catsHeader || !catsHeader.isConnected)
    catsHeader = document.querySelector("header");
  return !!catsHeader && catsHeader.classList.contains("open");
}
function initCategories(block) {
  if (block.catsReady) return;
  block.catsReady = true;
  var strip = block.querySelector(".strip"),
    stick = block.querySelector(".catsStick"),
    words = [].slice.call(block.querySelectorAll(".cat")),
    sets = {};
  try {
    sets = JSON.parse(block.querySelector(".catsData").textContent);
  } catch (e) {}
  if (!strip || !stick || !words.length) return;
  var showcase = block.closest(".showcaseBlock"),
    edge = showcase && showcase.querySelector(".catsEdge"),
    band = showcase && showcase.querySelector(".below");
  var calm =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var mouse =
    !$("html").hasClass("touch") &&
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  var phone = window.innerWidth <= 580;
  block.classList.toggle("catsPhone", phone);
  var spring = function (o, k, to, w, h) {
    if (calm) {
      o[k] = to;
      o.v[k] = 0;
      return;
    }
    var d = o[k] - to,
      c = o.v[k] + w * d,
      e = Math.exp(-w * h);
    o[k] = to + (d + c * h) * e;
    o.v[k] = (c - w * (d + c * h)) * e;
  };
  var swing = function (o, k, to, w, h) {
    if (calm) {
      o[k] = to;
      o.v[k] = 0;
      return;
    }
    for (var n = Math.ceil(h * 120), dt = h / n; n > 0; n--) {
      o.v[k] += (w * w * (to - o[k]) - 2 * catsSwing * w * o.v[k]) * dt;
      o[k] += o.v[k] * dt;
    }
  };
  var lines = [],
    H = 1,
    gap = 0,
    W = 0,
    seqs = {};
  var bandTop = 0,
    bandGap = 0;
  var pinJs = !!band && $("html").hasClass("touch"),
    pinState = "flow",
    spacer = null,
    holder = band ? band.parentElement : null,
    padB = 0,
    bandH = 0;
  if (pinJs) {
    spacer = document.createElement("div");
    spacer.className = "belowSpacer";
    spacer.setAttribute("aria-hidden", "true");
    band.parentNode.insertBefore(spacer, band);
    if (getComputedStyle(holder).position === "static")
      holder.style.position = "relative";
    var box = band.closest(".blockContainer");
    if (box) {
      box.style.clipPath = "none";
      box.style.overflow = "visible";
    }
  }
  var pin = function (state, again) {
    if (!pinJs || (state === pinState && !again)) return;
    pinState = state;
    spacer.classList.toggle("on", state !== "flow");
    band.classList.toggle("pinFixed", state === "fixed");
    band.classList.toggle("pinEnd", state === "end");
    if (state === "flow") {
      band.style.left = band.style.width = band.style.top = "";
      return;
    }
    var sr = spacer.getBoundingClientRect();
    band.style.width = sr.width + "px";
    band.style.left = (state === "fixed" ? sr.left : spacer.offsetLeft) + "px";
    band.style.top =
      state === "fixed" ? "" : holder.clientHeight - padB - bandH + "px";
  };
  var at = function (el) {
    var x = 0,
      y = 0;
    for (; el && el !== stick; el = el.offsetParent) {
      x += el.offsetLeft;
      y += el.offsetTop;
    }
    return { x: x, y: y };
  };
  var measure = function () {
    var sh = stick.offsetHeight;
    block.style.setProperty(
      "--under",
      (edge && !phone ? sh : 0).toFixed(0) + "px"
    );
    var light = edge && edge.querySelector(".halfBackground"),
      box = edge && edge.closest(".blockContainer");
    if (light && box) {
      light.style.bottom = "auto";
      light.style.height =
        Math.ceil(
          box.getBoundingClientRect().bottom - edge.getBoundingClientRect().top
        ) + "px";
    }
    var bar = document.querySelector("header .innerHeader"),
      barBottom = bar ? bar.getBoundingClientRect().bottom : 0;
    if (pinState === "flow") {
      bandTop = band ? parseFloat(getComputedStyle(band).top) || 0 : 0;
      bandGap = band ? parseFloat(getComputedStyle(band).marginTop) || 0 : 0;
    }
    if (pinJs) {
      padB = parseFloat(getComputedStyle(holder).paddingBottom) || 0;
      bandH = band.offsetHeight;
      spacer.style.height = bandH + "px";
      spacer.style.marginTop = bandGap + "px";
      pin(pinState, true);
    }
    block.style.setProperty(
      "--stickTop",
      Math.max(
        barBottom,
        band ? bandTop + band.offsetHeight : 0,
        (window.innerHeight - sh) / 2
      ).toFixed(0) + "px"
    );
    var probe = document.createElement("span");
    probe.className = "thumb";
    strip.appendChild(probe);
    H = probe.offsetHeight || 1;
    gap = parseFloat(getComputedStyle(probe).marginRight) || 0;
    probe.remove();
    W = strip.offsetWidth;
    lines = words.map(function (w) {
      var p = at(w),
        sx = strip.offsetLeft,
        mid = p.y + w.offsetHeight / 2 - strip.offsetTop;
      if (phone)
        return {
          y: mid + w.offsetHeight / 2 + gap + H / 2,
          h: w.offsetHeight + H + gap * 2,
          L: -1e5,
          R: -1e5,
          wy: mid,
        };
      return {
        y: mid,
        h: w.offsetHeight,
        L: p.x - sx - gap,
        R: p.x + w.offsetWidth - sx + gap,
      };
    });
    seqs = {};
    Object.keys(sets).forEach(function (cat) {
      var x = 0,
        items = (sets[cat] || []).map(function (d) {
          var it = { d: d, x: x, w: H * (d.r || 0.75) };
          x += it.w + gap;
          return it;
        });
      seqs[cat] = { items: items, period: x };
    });
  };
  var sources = {};
  var source = function (url) {
    if (!sources[url]) {
      var v = document.createElement("video");
      v.className = "catsSrc";
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = "auto";
      v.setAttribute("muted", "");
      v.setAttribute("playsinline", "");
      v.setAttribute("aria-hidden", "true");
      v.src = url;
      strip.appendChild(v);
      sources[url] = { v: v, usedAt: 0 };
    }
    return sources[url];
  };
  var draw = function (c, v) {
    if (v.readyState < 2 || !v.videoWidth || v.currentTime === c.t) return;
    var cw = c.cv.width,
      ch = c.cv.height,
      k = Math.max(cw / v.videoWidth, ch / v.videoHeight),
      sw = cw / k,
      sh = ch / k;
    c.ctx.drawImage(
      v,
      (v.videoWidth - sw) / 2,
      (v.videoHeight - sh) / 2,
      sw,
      sh,
      0,
      0,
      cw,
      ch
    );
    if (c.t < 0) c.cv.classList.add("playing");
    c.t = v.currentTime;
  };
  var spare = [],
    z = 1;
  var place = function (it, from, zi) {
    var c = spare.pop();
    if (!c) {
      var el = document.createElement("span"),
        cv = document.createElement("canvas");
      el.className = "thumb";
      el.appendChild(cv);
      strip.appendChild(el);
      c = { el: el, cv: cv, ctx: cv.getContext("2d"), v: {} };
    }
    c.it = it;
    c.t = -1;
    c.op = -1;
    c.el.style.width = it.w.toFixed(1) + "px";
    c.el.style.backgroundImage = it.d.p ? 'url("' + it.d.p + '")' : "none";
    c.el.style.zIndex = zi;
    c.el.style.display = "";
    c.cv.width = Math.round(it.w * dpr);
    c.cv.height = Math.round(H * dpr);
    c.cv.classList.remove("playing");
    ["y", "L", "R"].forEach(function (k) {
      c[k] = from[k];
      c.v[k] = from.v[k] || 0;
    });
    c.x = 0;
    return c;
  };
  var drop = function (c) {
    c.el.style.display = "none";
    spare.push(c);
  };
  var nearest = function (s, x) {
    var best = null,
      d = Infinity;
    if (s)
      Object.keys(s.places).forEach(function (k) {
        var c = s.places[k],
          e = Math.abs(c.x + c.it.w / 2 - x);
        if (e < d) {
          d = e;
          best = c;
        }
      });
    return best;
  };
  var strips = [],
    shown = null,
    lead = null,
    on = mouse ? -1 : 0,
    last = 0,
    lastTurn = Date.now(),
    turns = [];
  var lineAt = function (t) {
    for (var j = turns.length - 1; j > 0 && turns[j].t > t; j--);
    return lines[turns[j].i];
  };
  var stripOf = function (cat) {
    return (
      strips.filter(function (s) {
        return s.cat === cat;
      })[0] || null
    );
  };
  var show = function (cat) {
    var prev = stripOf(shown),
      s = stripOf(cat);
    if (prev) prev.to = 0;
    if (s) s.to = 1;
    else
      strips.push({
        cat: cat,
        alpha: calm ? 1 : 0,
        to: 1,
        places: {},
        from: prev,
        z: ++z,
      });
    shown = cat;
  };
  var rebuild = function () {
    measure();
    strips.forEach(function (s) {
      Object.keys(s.places).forEach(function (k) {
        drop(s.places[k]);
      });
      s.places = {};
    });
    strips = [];
    shown = null;
    start(on < 0 ? last : on);
  };
  var start = function (i) {
    var l = lines[i];
    lead = { y: l.y, L: l.L, R: l.R, v: { y: 0, L: 0, R: 0 } };
    turns = [{ t: 0, i: i }];
  };
  rebuild();
  if (document.fonts && document.fonts.ready)
    document.fonts.ready.then(function () {
      if (document.body.contains(block)) rebuild();
    });
  var clipped = "",
    bandStuck = false,
    shownFrom = -Infinity;
  var cut = function () {
    if (!edge) return;
    var et = edge.getBoundingClientRect().top,
      y = et - stick.getBoundingClientRect().top;
    var clip =
      y > 0 ? "inset(" + y.toFixed(1) + "px -100vw -100vw -100vw)" : "none";
    if (clip !== clipped) {
      stick.style.clipPath = clip;
      clipped = clip;
    }
    var br = band ? band.getBoundingClientRect() : null,
      before = band && (spacer || band).previousElementSibling;
    var natural = br
        ? before
          ? before.getBoundingClientRect().bottom + bandGap
          : br.top
        : 0,
      stuck = !!br && natural <= bandTop + 0.5;
    if (stuck !== bandStuck) {
      band.classList.toggle("stuck", stuck);
      bandStuck = stuck;
    }
    if (pinJs)
      pin(
        !stuck
          ? "flow"
          : holder.getBoundingClientRect().bottom - padB - bandH > bandTop
          ? "fixed"
          : "end"
      );
    shownFrom = Math.max(et, br ? br.bottom : -Infinity);
  };
  cut();
  var offset = 0,
    target = 0,
    onScreen = !("IntersectionObserver" in window),
    stilled = false;
  var tick = function (time, dt) {
    if (!document.body.contains(block)) {
      stopTick();
      $(window).off("resize", rebuild);
      Object.keys(sources).forEach(function (u) {
        sources[u].v.pause();
        sources[u].v.removeAttribute("src");
        sources[u].v.load();
      });
      return;
    }
    if (!onScreen) return;
    if (catsMenuOpen()) {
      if (!stilled) {
        stilled = true;
        Object.keys(sources).forEach(function (u) {
          sources[u].v.pause();
        });
      }
      return;
    }
    stilled = false;
    cut();
    if (mouse) follow();
    else if (phone) middle();
    var h = Math.min(dt, 50) / 1000,
      now = performance.now(),
      line = lines[on < 0 ? last : on],
      cat = on < 0 ? null : words[on].getAttribute("data-cat");
    if (!calm) target += catsDrift * H * h;
    offset += (target - offset) * (1 - Math.pow(1 - catsEase, h * 60));
    spring(lead, "y", line.y, catsSpring, h);
    spring(lead, "L", line.L, catsSpring, h);
    spring(lead, "R", line.R, catsSpring, h);
    if (cat && shown !== cat && Math.abs(lead.y - line.y) < line.h / 2)
      show(cat);
    var mid = phone ? W / 2 : (line.L + line.R) / 2,
      margin = H * 2.5,
      wanted = [];
    strips = strips.filter(function (s) {
      s.alpha = calm
        ? s.to
        : s.alpha +
          (s.to - s.alpha) * (1 - Math.exp(-catsFade * (s.to ? 1 : 1.3) * h));
      var f = 0.8 + 0.2 * s.alpha;
      if (!s.to && s.alpha < 0.01) {
        Object.keys(s.places).forEach(function (k) {
          drop(s.places[k]);
        });
        s.places = {};
        return false;
      }
      var q = seqs[s.cat],
        seen = {};
      if (q && q.items.length) {
        var n = q.items.length;
        for (var k = Math.floor((offset - margin) / q.period) * n; ; k++) {
          var it = q.items[((k % n) + n) % n],
            x = it.x + Math.floor(k / n) * q.period - offset;
          if (x > W + margin) break;
          if (x + it.w < -margin) continue;
          var c =
            s.places[k] ||
            (s.places[k] = place(
              it,
              s.places[k - 1] ||
                s.places[k + 1] ||
                nearest(s.from, x + it.w / 2) ||
                lead,
              s.z
            ));
          seen[k] = 1;
          var to = calm
            ? line
            : lineAt(
                now - (catsWave * 1000 * Math.abs(x + it.w / 2 - mid)) / H
              );
          swing(c, "y", to.y, catsSpring, h);
          swing(c, "L", to.L, catsSpring, h);
          swing(c, "R", to.R, catsSpring, h);
          var side = Math.max(c.L - x - it.w, x - c.R),
            sc = Math.max(0, Math.min(1, 1 + side / it.w));
          var vx =
              (x + it.w / 2 < (c.L + c.R) / 2 ? x : x + it.w * (1 - sc)) +
              (it.w * sc * (1 - f)) / 2,
            S = sc * f;
          c.x = x;
          c.el.style.transform =
            "translate3d(" +
            vx.toFixed(1) +
            "px," +
            (c.y - (S * H) / 2).toFixed(1) +
            "px,0) scale(" +
            S.toFixed(3) +
            ")";
          var op = Math.round(s.alpha * 100) / 100;
          if (op !== c.op) {
            c.op = op;
            c.el.style.opacity = op;
          }
          if (it.d.v && sc > 0 && vx < W && vx + it.w * S > 0) {
            if (phone)
              wanted.push({
                c: c,
                url: it.d.vm || it.d.v,
                d: Math.abs(vx + (it.w * S) / 2 - W / 2) - (s.to ? 1e4 : 0),
              });
            else {
              var src = source(it.d.v);
              src.usedAt = now;
              draw(c, src.v);
            }
          }
        }
      }
      Object.keys(s.places).forEach(function (k) {
        if (!seen[k]) {
          drop(s.places[k]);
          delete s.places[k];
        }
      });
      return true;
    });
    wanted
      .sort(function (a, b) {
        return a.d - b.d;
      })
      .slice(0, catsPhoneVideos)
      .forEach(function (w) {
        var src = source(w.url);
        src.usedAt = now;
        draw(w.c, src.v);
      });
    Object.keys(sources).forEach(function (u) {
      var s = sources[u],
        used = now - s.usedAt < 1500;
      if (used && s.v.paused) {
        var p = s.v.play();
        if (p && p.catch) p.catch(function () {});
      } else if (!used && !s.v.paused) s.v.pause();
    });
    if (phone) {
      var kept = Object.keys(sources);
      if (kept.length > catsPhoneKeep)
        kept
          .sort(function (a, b) {
            return sources[a].usedAt - sources[b].usedAt;
          })
          .slice(0, kept.length - catsPhoneKeep)
          .forEach(function (u) {
            var s = sources[u];
            if (now - s.usedAt < 3000) return;
            s.v.pause();
            s.v.removeAttribute("src");
            s.v.load();
            s.v.remove();
            delete sources[u];
          });
    }
  };
  var stopTick = window.gymTickWhileSeen
    ? gymTickWhileSeen(block, tick, "200px 0px")
    : (gsap.ticker.add(tick),
      function () {
        gsap.ticker.remove(tick);
      });
  $(window).on("resize", rebuild);
  var mark = function () {
    words.forEach(function (w, j) {
      w.classList.toggle("on", j === on);
    });
  };
  mark();
  var turnOn = function (i) {
    lastTurn = Date.now();
    if (!lines[i] || i === on) return;
    var fresh = on < 0 && !strips.length;
    on = last = i;
    mark();
    if (fresh) {
      start(i);
      return;
    }
    var now = performance.now();
    turns.push({ t: now, i: i });
    while (turns.length > 1 && turns[1].t < now - 3000) turns.shift();
  };
  var turnOff = function () {
    if (on < 0) return;
    on = -1;
    mark();
    var s = stripOf(shown);
    if (s) s.to = 0;
    shown = null;
  };
  var over = false;
  var follow = function () {
    var p = catsPointer,
      was = over;
    over = false;
    if (p && p.y >= shownFrom) {
      var y = p.y - strip.getBoundingClientRect().top,
        first = lines[0],
        end = lines[lines.length - 1];
      if (y >= first.y - first.h / 2 && y <= end.y + end.h / 2) {
        over = true;
        var best = 0;
        lines.forEach(function (l, i) {
          if (Math.abs(l.y - y) < Math.abs(lines[best].y - y)) best = i;
        });
        turnOn(best);
      }
    }
    if (was && !over) turnOff();
  };
  if (mouse) {
    var lastX = null;
    $(block)
      .on("mousemove", function (e) {
        if (lastX !== null && !calm && !catsMenuOpen())
          target += (e.clientX - lastX) * catsPush;
        lastX = e.clientX;
      })
      .on("mouseleave", function () {
        lastX = null;
      });
  }
  var middle = function () {
    var from = Math.max(0, Math.min(window.innerHeight / 2, shownFrom));
    var top = strip.getBoundingClientRect().top,
      aim = from + (window.innerHeight - from) * catsPhoneAt,
      best = on < 0 ? 0 : on;
    lines.forEach(function (l, i) {
      if (
        Math.abs(top + l.wy - aim) <
        Math.abs(top + lines[best].wy - aim) - 12
      )
        best = i;
    });
    if (best !== on) turnOn(best);
  };
  if (!mouse && !phone) {
    var cycle = setInterval(function () {
      if (!document.body.contains(block)) {
        clearInterval(cycle);
        return;
      }
      if (onScreen && !catsMenuOpen() && Date.now() - lastTurn >= catsEvery)
        turnOn((on + 1) % words.length);
    }, 200);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      function (entries) {
        onScreen = entries[0].isIntersecting;
        if (!onScreen)
          Object.keys(sources).forEach(function (u) {
            sources[u].v.pause();
          });
      },
      { rootMargin: "200px 0px" }
    ).observe(block);
  }
}

/* ========================================================================
   Toolkit: pinned rolling word list
   ======================================================================== */
var toolkitPinFor = 0.8;
var toolkitBend = [258, 228, 201, 141, 81, 41, 0];
var toolkitBendPhone = 0.55;
var toolkitLit = 1.08;
var toolkitSpin = 24;
var toolkitSpinScroll = 0.1;
var toolkitLine = 0.45;
var toolkitTravel = 0;
$(document).on("initPage", function () {
  $(".toolkitBlock").each(function () {
    initToolkit(this);
  });
});
function initToolkit(block) {
  if (block.toolkitReady) return;
  block.toolkitReady = true;
  var pin = block.querySelector(".toolkitPin"),
    words = [].slice.call(block.querySelectorAll(".words li")),
    label = block.querySelector(".stage .label");
  if (!pin || !words.length) return;
  if ("IntersectionObserver" in window) {
    var early = new IntersectionObserver(
      function (entries) {
        if (
          entries[0].isIntersecting ||
          entries[0].boundingClientRect.bottom < 0
        ) {
          block.classList.add("inview");
          early.disconnect();
        }
      },
      { rootMargin: "0px 0px 50% 0px" }
    );
    early.observe(block);
  }
  var n = words.length,
    spans = words.map(function (li) {
      return li.firstElementChild;
    });
  var dim = getComputedStyle(words[0]).color,
    lit = $(block).closest(".defaultStyle").length ? "#171717" : "#F3F3ED";
  var bend = function (d) {
    d = Math.abs(d);
    var last = toolkitBend.length - 1,
      step = toolkitBend[last - 1] - toolkitBend[last];
    if (d >= last) return toolkitBend[last] - (d - last) * step;
    var i = Math.floor(d),
      f = d - i;
    return toolkitBend[i] + (toolkitBend[i + 1] - toolkitBend[i]) * f;
  };
  var c = (n - 1) / 2,
    line = 0;
  var place = function () {
    var row = words[0].offsetHeight,
      k = (row / 61) * (window.innerWidth <= 580 ? toolkitBendPhone : 1);
    words.forEach(function (li, i) {
      var d = i - c,
        w = Math.max(0, 1 - Math.abs(d));
      gsap.set(li, {
        y: (d + line) * row,
        x: Math.max(0, bend(d)) * k,
        scale: 1 + (toolkitLit - 1) * w,
      });
      gsap.set(spans[i], { color: gsap.utils.interpolate(dim, lit, w) });
    });
    if (label && getComputedStyle(label).position === "absolute")
      gsap.set(label, { yPercent: -50, y: line * row });
    else if (label) gsap.set(label, { clearProps: "transform" });
  };
  place();
  ScrollTrigger.create({
    trigger: pin,
    start: "center center",
    end: function () {
      return "+=" + window.innerHeight * toolkitPinFor;
    },
    pin: true,
    invalidateOnRefresh: true,
  });
  var roll = function (self) {
    c = self.progress * (n - 1);
    line = (self.progress - 0.5) * 2 * toolkitTravel;
    place();
  };
  var st = ScrollTrigger.create({
    trigger: pin,
    start: "center 80%",
    end: function () {
      return "+=" + window.innerHeight * (0.3 + toolkitPinFor);
    },
    refreshPriority: -1,
    onUpdate: roll,
    onRefresh: roll,
  });
  roll(st);
  var decos = [].slice.call(block.querySelectorAll(".deco"));
  var list = block.querySelector(".words");
  var level = function () {
    if (!label) return;
    var on = getComputedStyle(label).position === "absolute",
      p = pin.getBoundingClientRect();
    var y = on
      ? (function (l) {
          return l.top + l.height / 2;
        })(label.getBoundingClientRect())
      : (function (w) {
          return w.top + w.height * toolkitLine;
        })(list.getBoundingClientRect());
    decos.forEach(function (d) {
      d.style.top = y - p.top + "px";
    });
  };
  level();
  $(window).on("resize", level);
  if (decos.length) {
    gsap.set(decos, { transformOrigin: "0% 0%" });
    var turn = 0,
      push = 0,
      way = 1,
      lastY = window.scrollY,
      seen = !("IntersectionObserver" in window);
    if (!seen)
      new IntersectionObserver(
        function (entries) {
          seen = entries[0].isIntersecting;
          lastY = window.scrollY;
        },
        { rootMargin: "100px 0px" }
      ).observe(block);
    var spin = function (time, dt) {
      if (!document.body.contains(block)) {
        stopSpin();
        return;
      }
      if (!seen) return;
      var y = window.scrollY,
        v =
          window.scroller && typeof scroller.velocity === "number"
            ? scroller.velocity
            : y - lastY;
      lastY = y;
      if (Math.abs(v) > 0.5) way = v > 0 ? 1 : -1;
      push += (gsap.utils.clamp(-5, 5, v * toolkitSpinScroll) - push) * 0.12;
      turn += (way * toolkitSpin * dt) / 1000 + push;
      gsap.set(decos, { rotation: turn });
    };
    var stopSpin = window.gymTickWhileSeen
      ? gymTickWhileSeen(block, spin, "100px 0px")
      : (gsap.ticker.add(spin),
        function () {
          gsap.ticker.remove(spin);
        });
  }
  $(window).on("resize", place);
}

/* ========================================================================
   Membership: plan toggle
   ======================================================================== */
// Each plan's price and text come from the card's data-plans attribute in
// index.html. A number as "amount" shows as "Rs 3,000"; text (like "Call")
// is shown as it is. A list with data-perks="<plan>" only shows for that plan.
$(document).on("initPage", function () {
  $(document)
    .off("click.planToggle", ".planToggle [data-plan]")
    .on("click.planToggle", ".planToggle [data-plan]", function () {
      var plan = $(this).data("plan"),
        $card = $(this).closest(".planCard"),
        $toggle = $card.find(".planToggle");
      if ($toggle.attr("data-active") === plan) return;
      $toggle.attr("data-active", plan);
      $toggle.find("[data-plan]").attr("aria-checked", "false");
      $(this).attr("aria-checked", "true");
      var plans = $card.data("plans") || {};
      if (plans[plan]) animatePlanPrice($card.find(".price")[0], plans[plan]);
      $card.find("[data-perks]").each(function () {
        this.hidden = $(this).data("perks") !== plan;
      });
    });
});
function planAmount(amount) {
  return typeof amount === "number"
    ? "Rs " + amount.toLocaleString("en-US")
    : String(amount);
}
function animatePlanPrice(el, to) {
  if (!el) return;
  var fill = function () {
    el.querySelector("[data-amount]").textContent = planAmount(to.amount);
    var per = el.querySelector("[data-per]");
    if (per && to.per !== undefined) per.textContent = to.per;
    el.querySelector("[data-billed]").textContent = to.billed;
  };
  clearTimeout(el._t);
  if (
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    fill();
    return;
  }
  el.classList.remove("from");
  el.classList.add("out");
  el._t = setTimeout(function () {
    fill();
    el.classList.remove("out");
    el.classList.add("from");
    void el.offsetWidth;
    el.classList.remove("from");
  }, 200);
}
