/* animations.js
   Animations: floating decorations, footer logo and band, intro screen.
   Libraries (jQuery, GSAP, ScrollTrigger, Lenis, Swup) load first, from js/libs/. */

/* ========================================================================
   Floating decorations
   ======================================================================== */
$(document)
  .off("click.decoBounce", ".deco img, .inlineDeco img")
  .on("click.decoBounce", ".deco img, .inlineDeco img", function (e) {
    var img = this,
      r = img.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var nx = gsap.utils.clamp(
      -1,
      1,
      (e.clientX - (r.left + r.width / 2)) / (r.width / 2)
    );
    var ny = gsap.utils.clamp(
      -1,
      1,
      (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
    );
    var edge = Math.min(1, Math.hypot(nx, ny));
    gsap.killTweensOf(img);
    gsap
      .timeline()
      .to(img, {
        xPercent: -nx * 24,
        yPercent: -ny * 24,
        rotation: nx * ny * -14 + nx * 6,
        scale: 1 - 0.22 * (1 - edge),
        duration: 0.22,
        ease: "power2.out",
      })
      .to(img, {
        xPercent: 0,
        yPercent: 0,
        rotation: 0,
        scale: 1,
        duration: 1,
        ease: "bounce.out",
      });
  });
$(document).on("initPage", function () {
  if (!("IntersectionObserver" in window)) return;
  var seen = function (el) {
    for (var o = 1; el && el.nodeType === 1; el = el.parentElement) {
      var s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden") return 0;
      o *= +s.opacity;
    }
    return o;
  };
  var restart = function (el) {
    el.style.animationDelay = "0s";
    el.style.animationName = "none";
    void el.offsetWidth;
    el.style.animationName = "";
    el.classList.add("floating");
  };
  document.documentElement.classList.add("decosLive");
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting || e.target.decoRestarted) return;
      var el = e.target,
        t0 = performance.now();
      el.decoRestarted = true;
      io.unobserve(el);
      var wait = function () {
        if (!el.isConnected) return;
        if (seen(el) > 0.5 || performance.now() - t0 > 4000) {
          restart(el);
          return;
        }
        setTimeout(wait, 120);
      };
      wait();
    });
  });
  $(".decoFloat").each(function () {
    if (!this.decoRestarted) io.observe(this);
  });
});

/* ========================================================================
   Footer: logo reveal and moving text band
   ======================================================================== */
var bandSpeed = 40;
var bandGap = 40;
var bandIcon = 40;
var bandIconBefore = 12;
var bandIconAfter = 8;
var bandTitleText = 12;
var bandPhoneBelow = 580;
var bandPhonePath =
  "M 250 282 C 347 269, 461 247, 540 242 C 619 237, 651 255, 726 253 C 801 251, 886 236, 990 228 C 1094 220, 1230 212, 1350 204";
var bandPhoneIcon = 32;
var logoStart = "top 95%";
var logoLead = 0.14;
var logoRipple = 0.03;
var logoBand = 12 / 1264;
var logoColours = ["#DCD0FF", "#B6E3A0", "#ECAF30"];
$(document).on("initPage", function () {
  $("footer .band").each(function () {
    initFooterBand(this);
  });
  $("footer .footerLogo .logoSvg").each(function () {
    initFooterLogo(this);
  });
  $("footer .band").each(function () {
    initFooterBandMask(this);
  });
});
var bandReveal = 1.4;
function initFooterBandMask(svg) {
  if (svg.maskReady) return;
  svg.maskReady = true;
  var calm =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !window.gsap || !("IntersectionObserver" in window)) return;
  var NS = "http://www.w3.org/2000/svg",
    W = 1600,
    H = 400,
    id = "footerBand" + Math.round(Math.random() * 1e6);
  var defs = document.createElementNS(NS, "defs"),
    clip = document.createElementNS(NS, "clipPath"),
    inside = document.createElementNS(NS, "path"),
    band = document.createElementNS(NS, "g");
  clip.setAttribute("id", id);
  inside.setAttribute("d", "M 0 0 Z");
  clip.appendChild(inside);
  defs.appendChild(clip);
  band.setAttribute("clip-path", "url(#" + id + ")");
  while (svg.firstChild) band.appendChild(svg.firstChild);
  svg.appendChild(defs);
  svg.appendChild(band);
  var lead = logoLead * H,
    rip = logoRipple * H,
    t0 = performance.now();
  var draw = function (x, wave) {
    var time = (performance.now() - t0) / 1000,
      d = "M " + (W + 400) + " -60";
    for (var k = 0; k <= 26; k++) {
      var y = -60 + ((H + 120) * k) / 26,
        u = (2 * y) / H - 1;
      d +=
        " L " +
        (
          x -
          lead * (1 - Math.min(1, u * u)) +
          rip *
            wave *
            (0.6 * Math.sin((y / H) * 7 + time * 4) +
              0.4 * Math.sin((y / H) * 17 - time * 7))
        ).toFixed(1) +
        " " +
        y.toFixed(1);
    }
    inside.setAttribute("d", d + " L " + (W + 400) + " " + (H + 60) + " Z");
  };
  var done = function () {
    band.removeAttribute("clip-path");
  };
  new IntersectionObserver(
    function (entries, observer) {
      var entry = entries[0];
      if (!entry.isIntersecting && entry.boundingClientRect.bottom >= 0) return;
      observer.disconnect();
      if (!entry.isIntersecting) {
        done();
        return;
      }
      var box = svg.getBoundingClientRect(),
        unit = W / box.width;
      var x0 = (window.innerWidth - box.left) * unit + lead + rip,
        x1 = -box.left * unit - rip,
        state = { p: 0 };
      gsap.to(state, {
        p: 1,
        duration: bandReveal,
        ease: "power2.inOut",
        onUpdate: function () {
          draw(x0 + (x1 - x0) * state.p, Math.sin(Math.PI * state.p));
        },
        onComplete: done,
      });
    },
    { rootMargin: "0px 0px -10% 0px" }
  ).observe(svg);
}
function initFooterLogo(svg) {
  if (svg.maskReady) return;
  svg.maskReady = true;
  var calm =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var shape = svg.querySelector("path, text"),
    vb = svg.viewBox && svg.viewBox.baseVal;
  if (calm || !shape || !vb || !vb.width) return;
  var NS = "http://www.w3.org/2000/svg",
    W = vb.width,
    H = vb.height,
    id = "footerLogoMask" + Math.round(Math.random() * 1e6);
  var defs = document.createElementNS(NS, "defs"),
    clip = document.createElementNS(NS, "clipPath"),
    g = document.createElementNS(NS, "g");
  clip.setAttribute("id", id);
  clip.appendChild(shape);
  defs.appendChild(clip);
  g.setAttribute("clip-path", "url(#" + id + ")");
  var layers = logoColours.concat(["currentColor"]).map(function (c) {
    var p = document.createElementNS(NS, "path");
    p.setAttribute("fill", c);
    g.appendChild(p);
    return p;
  });
  svg.appendChild(defs);
  svg.appendChild(g);
  var progress = 0;
  var st = ScrollTrigger.create({
    trigger: svg,
    start: logoStart,
    end: "max",
    onUpdate: function (self) {
      progress = self.progress;
    },
    onRefresh: function (self) {
      progress = self.progress;
    },
  });
  progress = st.progress;
  var at = function () {
    return progress > 0.998 ? 1 : progress;
  };
  var last = -1,
    t0 = performance.now();
  var draw = function (p, time) {
    var band = logoBand * W,
      lead = logoLead * H,
      rip = logoRipple * H;
    var e = p * p,
      wave = Math.sin(Math.PI * p);
    var front = -(lead + rip) + (H + 3 * band + 2 * rip + lead) * e;
    var edge = [];
    for (var k = 0; k <= 40; k++) {
      var x = (W * k) / 40,
        u = (2 * k) / 40 - 1;
      edge.push([
        x,
        front +
          lead * (1 - u * u) +
          rip *
            wave *
            (0.6 * Math.sin((x / W) * 7 + time * 4) +
              0.4 * Math.sin((x / W) * 17 - time * 7)),
      ]);
    }
    layers.forEach(function (el, i) {
      var top = i === layers.length - 1,
        d = top ? "M -2 -2 L " + (W + 2) + " -2" : "";
      if (!top)
        edge.forEach(function (q, k) {
          d +=
            (k ? " L " : "M ") +
            (k === 0 ? -2 : k === 40 ? W + 2 : q[0]).toFixed(1) +
            " " +
            (q[1] - (i + 1) * band).toFixed(1);
        });
      for (var k = 40; k >= 0; k--)
        d +=
          " L " +
          (k === 0 ? -2 : k === 40 ? W + 2 : edge[k][0]).toFixed(1) +
          " " +
          (edge[k][1] - i * band).toFixed(1);
      el.setAttribute("d", d + " Z");
    });
  };
  var onScreen = !("IntersectionObserver" in window);
  var tick = function () {
    if (!document.body.contains(svg)) {
      stopTick();
      st.kill();
      return;
    }
    if (!onScreen) return;
    var p = at();
    if ((p === 0 || p === 1) && p === last) return;
    last = p;
    draw(p, (performance.now() - t0) / 1000);
  };
  draw(at(), 0);
  var stopTick = window.gymTickWhileSeen
    ? gymTickWhileSeen(svg, tick, "100px 0px")
    : (gsap.ticker.add(tick),
      function () {
        gsap.ticker.remove(tick);
      });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      function (entries) {
        onScreen = entries[0].isIntersecting;
        svg.classList.toggle("still", !onScreen);
      },
      { rootMargin: "100px 0px" }
    ).observe(svg);
  }
}
function initFooterBand(svg) {
  if (svg.bandReady) return;
  svg.bandReady = true;
  var items = [];
  try {
    items = JSON.parse(svg.parentNode.querySelector(".bandData").textContent);
  } catch (e) {}
  var path = svg.querySelector(".bandPath"),
    line = svg.querySelector(".bandText textPath"),
    layer = svg.querySelector(".bandIcons");
  if (!items.length || !path || !line || !layer) return;
  var NS = "http://www.w3.org/2000/svg";
  var calm =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var phone = window.innerWidth <= bandPhoneBelow,
    icon = phone ? bandPhoneIcon : bandIcon;
  if (phone) path.setAttribute("d", bandPhonePath);
  var total = path.getTotalLength(),
    period = 0,
    spots = [],
    icons = [];
  var step = 4,
    pts = [];
  var pointAt = function (s, out) {
    if (!pts.length)
      for (var q = 0; q <= total + step; q += step) {
        var pt = path.getPointAtLength(Math.min(total, q));
        pts.push(pt.x, pt.y);
      }
    var f = Math.max(0, Math.min(total, s)) / step,
      i = Math.min(Math.floor(f), pts.length / 2 - 2),
      k = f - i;
    out.x = pts[i * 2] + (pts[i * 2 + 2] - pts[i * 2]) * k;
    out.y = pts[i * 2 + 1] + (pts[i * 2 + 3] - pts[i * 2 + 1]) * k;
    return out;
  };
  var pa = { x: 0, y: 0 },
    pb = { x: 0, y: 0 };
  var fill = function (el, rounds, end) {
    var chars = 0,
      dx = 0,
      found = [];
    var add = function (str, cls, move) {
      var t = document.createElementNS(NS, "tspan");
      t.textContent = str;
      if (cls) t.setAttribute("class", cls);
      if (move) t.setAttribute("dx", move);
      el.appendChild(t);
      chars += str.length;
    };
    for (var r = 0; r < rounds; r++) {
      items.forEach(function (it) {
        if (it.title) {
          add(it.title, "b", dx);
          dx = 0;
        }
        var before = it.icon
          ? (it.title ? bandIconBefore : 0) + icon + bandIconAfter
          : it.title && it.text
          ? bandTitleText
          : 0;
        if (it.icon) found.push({ at: chars, icon: it.icon, round: r });
        add(it.text || "​", "", dx + before);
        dx = bandGap;
      });
    }
    if (end) {
      found.end = chars;
      add("​", "", dx);
    }
    return found;
  };
  var build = function () {
    while (line.firstChild) line.removeChild(line.firstChild);
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    icons = [];
    var straight = document.createElementNS(NS, "text");
    straight.setAttribute("class", "bandText");
    straight.setAttribute("style", "visibility:hidden");
    svg.appendChild(straight);
    var found = fill(straight, 1, true);
    var x = function (i) {
      try {
        return straight.getStartPositionOfChar(i).x;
      } catch (e) {
        return 0;
      }
    };
    var x0 = x(0);
    period = x(found.end) - x0;
    spots = found.map(function (f) {
      return { x: x(f.at) - x0 - bandIconAfter - icon / 2, icon: f.icon };
    });
    svg.removeChild(straight);
    if (period <= 0) return;
    var rounds = Math.ceil(total / period) + 1;
    fill(line, rounds, false);
    for (var r = 0; r < rounds; r++) {
      spots.forEach(function (s) {
        var g = document.createElementNS(NS, "g"),
          im = document.createElementNS(NS, "image");
        im.setAttribute("href", s.icon);
        im.setAttribute("width", icon);
        im.setAttribute("height", icon);
        g.appendChild(im);
        layer.appendChild(g);
        icons.push({ el: g, x: r * period + s.x, shown: true });
      });
    }
    place();
  };
  var offset = 0;
  var place = function () {
    line.setAttribute("startOffset", (-offset).toFixed(1));
    icons.forEach(function (ic) {
      var s = ic.x - offset,
        show = s > -icon && s < total + icon;
      if (show !== ic.shown) {
        ic.el.style.display = show ? "" : "none";
        ic.shown = show;
      }
      if (!show) return;
      var a = pointAt(s, pa),
        b = pointAt(s + 2, pb);
      var turn = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      ic.el.setAttribute(
        "transform",
        "translate(" +
          a.x.toFixed(1) +
          " " +
          a.y.toFixed(1) +
          ") rotate(" +
          turn.toFixed(2) +
          ") translate(" +
          -icon / 2 +
          " " +
          -icon / 2 +
          ")"
      );
    });
  };
  var onScreen = !("IntersectionObserver" in window);
  var tick = function (time, dt) {
    if (!document.body.contains(svg)) {
      stopTick();
      return;
    }
    if (!onScreen || calm || period <= 0) return;
    offset = (offset + (bandSpeed * Math.min(dt, 50)) / 1000) % period;
    place();
  };
  var built = false;
  var buildNear = function () {
    if (built) return;
    built = true;
    build();
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(function () {
        if (document.body.contains(svg)) build();
      });
  };
  if ("IntersectionObserver" in window) {
    var near = new IntersectionObserver(
      function (entries) {
        if (entries[0].isIntersecting) {
          near.disconnect();
          buildNear();
        }
      },
      { rootMargin: "600px 0px" }
    );
    near.observe(svg);
  } else buildNear();
  var stopTick = window.gymTickWhileSeen
    ? gymTickWhileSeen(svg, tick, "100px 0px")
    : (gsap.ticker.add(tick),
      function () {
        gsap.ticker.remove(tick);
      });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      function (entries) {
        onScreen = entries[0].isIntersecting;
        svg.classList.toggle("still", !onScreen);
      },
      { rootMargin: "100px 0px" }
    ).observe(svg);
  }
}

/* ========================================================================
   Intro screen and page-change wipe
   ======================================================================== */
var gymBrandColours = ["#DCD0FF", "#B6E3A0", "#ECAF30"];
var introReveal = 0.4;
var introHold = 0.2;
var introBand = 14 / 340;
var introLeave = 0.85;
var introPageAt = 0;
var introWait = 4;
function gymLogoMask(svg, opts) {
  opts = opts || {};
  var shape = svg && svg.querySelector("path, text"),
    vb = svg && svg.viewBox && svg.viewBox.baseVal;
  if (!shape || !vb || !vb.width) return null;
  var NS = "http://www.w3.org/2000/svg",
    W = vb.width,
    H = vb.height,
    id = "gymLogoMask" + Math.round(Math.random() * 1e6);
  var band = (opts.band || 12 / 1264) * W,
    lead = (opts.lead || 0.14) * H,
    rip = (opts.ripple || 0.03) * H;
  var defs = document.createElementNS(NS, "defs"),
    clip = document.createElementNS(NS, "clipPath"),
    g = document.createElementNS(NS, "g");
  clip.setAttribute("id", id);
  clip.appendChild(shape);
  defs.appendChild(clip);
  g.setAttribute("clip-path", "url(#" + id + ")");
  var layers = (opts.colours || gymBrandColours)
    .concat(["currentColor"])
    .map(function (c) {
      var el = document.createElementNS(NS, "path");
      el.setAttribute("fill", c);
      g.appendChild(el);
      return el;
    });
  svg.appendChild(defs);
  svg.appendChild(g);
  var draw = function (p, time) {
    p = Math.max(0, Math.min(1, p));
    var wave = Math.sin(Math.PI * p),
      front = -(lead + rip) + (H + 3 * band + 2 * rip + lead) * p;
    layers.forEach(function (el, i) {
      var d = "M -2 -2 L " + (W + 2) + " -2";
      for (var k = 40; k >= 0; k--) {
        var x = (W * k) / 40,
          u = (2 * k) / 40 - 1;
        var y =
          front +
          lead * (1 - u * u) +
          rip *
            wave *
            (0.6 * Math.sin((x / W) * 7 + time * 4) +
              0.4 * Math.sin((x / W) * 17 - time * 7)) -
          i * band;
        d += " L " + x.toFixed(1) + " " + y.toFixed(1);
      }
      el.setAttribute("d", d + " Z");
    });
  };
  draw(0, 0);
  return { draw: draw };
}
var gymWaveEase = "cubic-bezier(.65, 0, .35, 1)";
function gymWaveSetup(layers) {
  var screen = layers.length ? layers[0].parentNode : null,
    de = document.documentElement,
    vv = window.visualViewport;
  var NS = "http://www.w3.org/2000/svg";
  var w =
    Math.max(de.clientWidth, screen ? screen.clientWidth : 0) ||
    window.innerWidth;
  var h =
    Math.max(
      de.clientHeight,
      vv ? Math.round(vv.height) : 0,
      screen ? screen.clientHeight : 0
    ) || window.innerHeight;
  var b = Math.max(6, (w / 1600) * 12),
    ld = h * 0.12,
    rp = h * 0.02,
    n = layers.length,
    E = Math.ceil(ld + 2 * rp);
  layers.forEach(function (el, i) {
    var dark = i === n - 1;
    if (dark && !el.querySelector(".introBody")) {
      var body = document.createElement("div");
      body.className = "introBody";
      while (el.firstChild) body.appendChild(el.firstChild);
      el.appendChild(body);
    }
    if (!dark) {
      el.style.top = "auto";
      el.style.height = b + 3 + "px";
    }
    var svg = el.querySelector(".introEdge");
    if (!svg) {
      svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "introEdge");
      svg.setAttribute("aria-hidden", "true");
      svg.appendChild(document.createElementNS(NS, "path"));
      el.appendChild(svg);
    }
    svg.setAttribute("viewBox", "0 0 " + w + " " + E);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.style.width = w + "px";
    svg.style.height = E + "px";
    var d = "M0 0 L" + w + " 0";
    for (var k = 48; k >= 0; k--) {
      var x = (w * k) / 48,
        u = (2 * k) / 48 - 1;
      var y =
        rp +
        ld * u * u +
        rp * 0.7 * (0.6 * Math.sin((x / w) * 7) + 0.4 * Math.sin((x / w) * 17));
      d += " L" + x.toFixed(1) + " " + y.toFixed(1);
    }
    svg.firstChild.setAttribute("d", d + " Z");
  });
  var at = function (i, q) {
    var off = (n - 1 - i) * b,
      front = h + ld + rp - (h + ld + 3 * b + 2 * rp) * q;
    return front + off - ld - rp - h;
  };
  return {
    tf: function (i, q) {
      return "translate3d(0," + at(i, q).toFixed(1) + "px,0)";
    },
    back: function (q) {
      return "translate3d(0," + (-at(n - 1, q)).toFixed(1) + "px,0)";
    },
  };
}
function gymWaveAt(layers, q, shape) {
  shape = shape || gymWaveSetup(layers);
  var logo = layers.length
    ? layers[layers.length - 1].querySelector(".introLogo")
    : null;
  layers.concat(logo ? [logo] : []).forEach(function (el) {
    (el.getAnimations ? el.getAnimations() : []).forEach(function (a) {
      a.cancel();
    });
  });
  layers.forEach(function (el, i) {
    el.style.transform = shape.tf(i, q);
  });
  if (logo) logo.style.transform = shape.back(q);
  return shape;
}
function gymWaveRun(layers, s, shape) {
  var logo = layers.length
    ? layers[layers.length - 1].querySelector(".introLogo")
    : null;
  var o = { duration: s * 1000, easing: gymWaveEase, fill: "forwards" };
  if (!layers.length || !layers[0].animate) return Promise.resolve();
  var runs = layers.map(function (el, i) {
    return el.animate(
      [{ transform: shape.tf(i, 0) }, { transform: shape.tf(i, 1) }],
      o
    );
  });
  if (logo)
    runs.push(
      logo.animate(
        [{ transform: shape.back(0) }, { transform: shape.back(1) }],
        o
      )
    );
  return Promise.all(
    runs.map(function (a) {
      return a.finished.catch(function () {});
    })
  );
}
var gymIntro = (function () {
  var html = document.documentElement,
    screen = document.querySelector(".introScreen"),
    waiting = [],
    left = false;
  var leave = function () {
    if (left) return;
    left = true;
    waiting.splice(0).forEach(function (fn) {
      try {
        fn();
      } catch (e) {}
    });
  };
  var api = {
    onLeave: function (fn) {
      if (left || !html.classList.contains("intro")) fn();
      else waiting.push(fn);
    },
    finish: function () {
      html.classList.remove("intro");
      leave();
    },
  };
  if (!screen || !html.classList.contains("intro")) {
    left = true;
    return api;
  }
  var mask = gymLogoMask(screen.querySelector(".logoSvg"), { band: introBand });
  var up = [].slice.call(screen.querySelectorAll(".introLayer"));
  var shape = gymWaveAt(up, 0);
  screen.classList.add("ready");
  var calm = function (t) {
    return 0.5 - Math.cos(Math.PI * t) / 2;
  };
  var t0 = performance.now(),
    masked = false,
    going = false,
    goAt = null;
  var frame = function (now) {
    if (!html.classList.contains("intro")) {
      leave();
      return;
    }
    var t = Math.max(0, (now - t0) / 1000);
    if (mask && !masked) {
      mask.draw(calm(Math.min(1, t / introReveal)), t);
      masked = t >= introReveal;
    }
    if (
      goAt === null &&
      t >= introReveal + introHold &&
      (window.gymReady || t >= introWait)
    )
      goAt = t;
    if (goAt !== null) {
      var tl = t - goAt;
      if (tl >= introPageAt) leave();
      if (!going) {
        going = true;
        gymWaveRun(up, introLeave, shape).then(function () {
          api.finish();
        });
      }
      if (tl >= introLeave) {
        api.finish();
        return;
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return api;
})();
var wipeIn = 0.7;
var gymWipe = (function () {
  var html = document.documentElement,
    run = 0,
    shape = null;
  var layers = function () {
    var s = document.querySelector(".introScreen");
    return s ? [].slice.call(s.querySelectorAll(".introLayer")) : [];
  };
  var calm = function () {
    return (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  };
  return {
    cover: function () {
      run++;
      if (html.classList.contains("intro")) gymIntro.finish();
      var l = layers();
      if (!l.length || calm()) return;
      html.classList.add("wipe");
      shape = gymWaveAt(l, 0);
    },
    reveal: function () {
      var id = ++run,
        l = layers();
      if (!l.length || !html.classList.contains("wipe") || !shape)
        return Promise.resolve();
      return gymWaveRun(l, wipeIn, shape).then(function () {
        if (id !== run) return;
      });
    },
    done: function () {
      html.classList.remove("wipe");
    },
  };
})();
