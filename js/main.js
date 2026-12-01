/* main.js
   Core: page setup, smooth scrolling, page transitions, header and menu,
   scroll reveals, video loading, button blobs, cursor and video morph.
   Libraries (jQuery, GSAP, ScrollTrigger, Lenis, Swup) load first, from js/libs/. */

/* ========================================================================
   Page setup, smooth scroll (Lenis) and page transitions (Swup)
   ======================================================================== */
(function () {
  var own = window.requestAnimationFrame;
  if (!own || /Firefox\//.test(navigator.userAgent)) return;
  window.requestAnimationFrame = function (fn) {
    return fn && fn.name === "_rafBugFix" ? 0 : own.call(window, fn);
  };
})();
var pageContainerWrap;
var scroller;
var scrollerHeight = 0;
var currentScrollY = 0;
var scrollValues = {};
var dynamicScripts = [];
var resizeFunction;
var inlineStyles = null;
var hash = "";
var popScrollY = null;
var restoreY = (function () {
  var nav = performance.getEntriesByType
    ? performance.getEntriesByType("navigation")[0]
    : null;
  if (
    !nav ||
    (nav.type !== "reload" && nav.type !== "back_forward") ||
    window.location.hash
  )
    return null;
  try {
    var y = sessionStorage.getItem("gym:scroll:" + window.location.href);
    return y === null || isNaN(+y) ? null : +y;
  } catch (e) {
    return null;
  }
})();
function saveScroll() {
  try {
    sessionStorage.setItem(
      "gym:scroll:" + window.location.href,
      String(Math.round(window.scrollY))
    );
  } catch (e) {}
}
window.addEventListener("pagehide", saveScroll);
window.onbeforeunload = function () {
  saveScroll();
  $("html, body").addClass("overflow");
  gsap.to("header, .blocks, footer, .colorBackground", 0, { opacity: 0 });
};
$(document).ready(function () {
  window.gymReady = true;
  function setVh() {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty("--vh", `${vh * 100}px`);
  }
  setVh();
  window.addEventListener("resize", setVh);
  if ("ontouchstart" in document.documentElement) {
    $("html").addClass("touch");
  }
  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }
  updateDynamicScriptsArray();
  $(document)
    .off("click.hashtagLink", ".hashtagLink")
    .on("click.hashtagLink", ".hashtagLink", function (e) {
      var hash = $(this).attr("href").replace("#", "").replace("/", "");
      if ($("[data-anchor='" + hash + "']").length > 0) {
        if (hash == "home") {
          scroller.scrollTo(0, { force: true });
        } else {
          scroller.scrollTo(
            $("[data-anchor='" + hash + "']").offset().top -
              $("header .innerHeader").height() * 2.5,
            { lock: 1, force: 1 }
          );
        }
        history.pushState(
          "",
          document.title,
          window.location.pathname + window.location.search
        );
      }
    });
  pageContainerWrap = new Swup({
    cache: true,
    ignoreVisit: (url, { el } = {}) => !!(el && el.closest("[data-no-swup]")),
    containers: ["#pageContainer"],
    animateHistoryBrowsing: true,
    plugins: [
      new SwupHeadPlugin({
        persistAssets: true,
        persistTags: "link[rel=stylesheet], style",
      }),
    ],
  });
  pageContainerWrap.hooks.on("history:popstate", () => {
    var savedY = scrollValues[window.location.href];
    popScrollY = savedY !== undefined ? savedY : null;
  });
  if (window.gymWipe) {
    var nextInit = null;
    pageContainerWrap.hooks.before("content:replace", () => {
      gymWipe.cover();
      nextInit = new Promise((resolve) => {
        $(document).one("initPage", () => resolve());
        setTimeout(resolve, 600);
      });
    });
    pageContainerWrap.hooks.replace("animation:in:await", () =>
      (nextInit || Promise.resolve()).then(() => gymWipe.reveal())
    );
    pageContainerWrap.hooks.on("visit:end", () => gymWipe.done());
  }
  prefetchPages();
  containerWidth = $(window).width();
  preloadPage();
  pageContainerWrap.hooks.before("content:replace", () => {
    inlineStyles = $("head style");
  });
  pageContainerWrap.hooks.on("link:self", (event) => {
    const link = event.to.url;
    pageContainerWrap.navigate(link);
  });
  pageContainerWrap.hooks.on("page:view", () => {
    dynamicScriptLoad();
    updateDynamicScriptsArray();
    if (inlineStyles) {
      $("head").append($(inlineStyles));
      inlineStyles = null;
    }
    initPage();
  });
  pageContainerWrap.hooks.on("animation:out:start", () => {
    hash = window.location.hash;
  });
  pageContainerWrap.hooks.on("animation:out:end", () => {
    $("header").removeClass("scrollDown");
    scroller.stop();
    $("html, body").addClass("overflow");
  });
});
var prefetching = {};
function prefetchPages() {
  if (
    !pageContainerWrap ||
    !pageContainerWrap.fetchPage ||
    !pageContainerWrap.cache
  )
    return;
  var key = function (a) {
    if (
      !a ||
      !a.href ||
      a.target === "_blank" ||
      a.hasAttribute("download") ||
      a.closest("[data-no-swup]")
    )
      return null;
    var u;
    try {
      u = new URL(a.href, location.href);
    } catch (e) {
      return null;
    }
    if (
      u.origin !== location.origin ||
      /\.[a-z0-9]{2,4}$/i.test(u.pathname)
    )
      return null;
    var k = u.pathname + u.search;
    return k === location.pathname + location.search ? null : k;
  };
  var ask = function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null,
      k = key(a);
    if (!k || prefetching[k] || pageContainerWrap.cache.has(k)) return;
    prefetching[k] = Promise.resolve(pageContainerWrap.fetchPage(k)).then(
      function (page) {
        setTimeout(function () {
          delete prefetching[k];
        }, 0);
        return page;
      },
      function (err) {
        delete prefetching[k];
        throw err;
      }
    );
    prefetching[k].catch(function () {});
  };
  document.addEventListener("touchstart", ask, {
    passive: true,
    capture: true,
  });
  document.addEventListener("mouseover", ask, { passive: true, capture: true });
  pageContainerWrap.hooks.replace(
    "page:load",
    function (visit, args, defaultHandler) {
      var waiting = prefetching[visit.to.url];
      if (!waiting || (visit.cache && !visit.cache.read))
        return defaultHandler(visit, args);
      return waiting.then(
        function (page) {
          args.page = page;
          args.cache = true;
          return page;
        },
        function () {
          return defaultHandler(visit, args);
        }
      );
    }
  );
}
function updateUrlWithoutNavigation(url) {
  var state = window.history.state || {};
  state.url = url;
  window.history.replaceState(state, "", url);
}
function scrollToTopOf($el) {
  var headerOffset = $("header .innerHeader").outerHeight() * 2 || 0;
  scroller.scrollTo($el.offset().top - headerOffset, { force: true });
}
function updateDynamicScriptsArray() {
  $("head script").each(function (i, el) {
    if ($.inArray($(el).attr("src"), dynamicScripts) == -1) {
      dynamicScripts.push($(el).attr("src"));
    }
  });
}
function dynamicScriptLoad() {
  $("head script").each(function (i, el) {
    if ($.inArray($(el).attr("src"), dynamicScripts) == -1) {
      let scriptEle = document.createElement("script");
      scriptEle.setAttribute("src", $(el).attr("src"));
      $(el).remove();
      document.head.appendChild(scriptEle);
    }
  });
  var container = $("#pageContainer")[0];
  var arr = container.getElementsByTagName("script");
  for (var n = 0; n < arr.length; n++) {
    var type = arr[n].getAttribute("type");
    if (type && !/javascript|ecmascript/i.test(type)) continue;
    eval(arr[n].innerHTML);
  }
}
function initLenis() {
  scroller = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    orientation: "vertical",
    gestureOrientation: "vertical",
    smoothWheel: true,
    smoothTouch: false,
  });
  scroller.stop();
  scroller.on("scroll", function (e) {
    $(document).trigger("scrollTrigger", currentScrollY);
  });
}
var rafOn = false,
  rafUntil = 0;
function raf(time) {
  scroller.raf(time);
  ScrollTrigger.update();
  if (scroller.isScrolling || performance.now() < rafUntil)
    requestAnimationFrame(raf);
  else rafOn = false;
}
function wakeScroller(ms) {
  rafUntil = Math.max(rafUntil, performance.now() + (ms || 600));
  if (rafOn || !scroller) return;
  rafOn = true;
  scroller.time = 0;
  requestAnimationFrame(raf);
}
function gymTickWhileSeen(el, fn, margin) {
  var on = false,
    io = null;
  var set = function (seen) {
    if (seen === on) return;
    on = seen;
    if (on) gsap.ticker.add(fn);
    else gsap.ticker.remove(fn);
  };
  if (!el || !("IntersectionObserver" in window)) set(true);
  else {
    io = new IntersectionObserver(
      function (entries) {
        set(entries[entries.length - 1].isIntersecting);
      },
      { rootMargin: margin || "100px 0px" }
    );
    io.observe(el);
  }
  return function () {
    if (io) io.disconnect();
    io = null;
    set(false);
  };
}
function preloadPage() {
  initLenis();
  initPage(true);
  currentScrollY = $(window).scrollTop();
  scrollValues[window.location.href] = currentScrollY;
  scroller.on("scroll", function (e) {
    currentScrollY = $(window).scrollTop();
    scrollValues[window.location.href] = currentScrollY;
  });
  [
    "wheel",
    "touchstart",
    "touchmove",
    "keydown",
    "pointerdown",
    "scroll",
  ].forEach(function (type) {
    window.addEventListener(
      type,
      function () {
        wakeScroller();
      },
      { passive: true, capture: true }
    );
  });
  ["scrollTo", "start"].forEach(function (k) {
    var own = scroller[k];
    scroller[k] = function () {
      wakeScroller(1500);
      return own.apply(scroller, arguments);
    };
  });
  wakeScroller(1500);
  setTimeout(function () {
    $(".content").removeClass("fade");
  }, 300);
}
function anchorEl(name) {
  return $("[data-anchor]").filter(function () {
    return this.getAttribute("data-anchor") === name;
  });
}
function initPage(isInitialLoad) {
  $("a[href*=\\#]").addClass("hashtagLink");
  $("html").removeClass("stopScroll fade");
  if (window.location.hash || hash) {
    if (hash) {
      var hashAnchor = hash.replace("#", "").replace("/", "");
    } else {
      var hashAnchor = window.location.hash.replace("#", "").replace("/", "");
    }
    var $anchor = anchorEl(hashAnchor);
    if ($anchor.length > 0) {
      scroller.scrollTo(
        $anchor.offset().top - $("header .innerHeader").height() * 2.5,
        { lock: 1, force: 1 }
      );
      history.pushState(
        "",
        document.title,
        window.location.pathname + window.location.search
      );
    }
    hash = "";
  }
  if (!initPage.viewHook)
    initPage.viewHook = pageContainerWrap.hooks.on("page:view", () => {
      setTimeout(function () {
        if (window.location.hash || hash) {
          if (hash) {
            var hashAnchor = hash.replace("#", "").replace("/", "");
          } else {
            var hashAnchor = window.location.hash
              .replace("#", "")
              .replace("/", "");
          }
          var $anchor = anchorEl(hashAnchor);
          if ($anchor.length > 0) {
            scroller.scrollTo(
              $anchor.offset().top - $("header .innerHeader").height() * 2.5,
              { lock: 1, force: 1 }
            );
            history.pushState(
              "",
              document.title,
              window.location.pathname + window.location.search
            );
          }
          hash = "";
        }
      }, 150);
    });
  setTimeout(function () {
    if (!isInitialLoad) {
      var toY = popScrollY !== null ? popScrollY : 0;
      popScrollY = null;
      if (scroller) scroller.scrollTo(toY, { force: true, immediate: true });
      window.scrollTo({ top: toY, behavior: "instant" });
      currentScrollY = window.scrollY;
    } else if (scroller) {
      scroller.scrollTo(window.scrollY, {
        force: true,
        duration: 0,
        immediate: true,
      });
      currentScrollY = window.scrollY;
    }
    whenIntroLeaves(isInitialLoad, function () {
      $(document).trigger("preInitPage");
      gsap.to(".blocks", 0, { opacity: 1 });
      $(document).trigger("initPage");
      if (isInitialLoad) restoreScroll();
      else if (toY && Math.abs(window.scrollY - toY) > 1)
        window.scrollTo({ top: toY, behavior: "instant" });
    });
  }, 100);
  setTimeout(function () {
    whenIntroLeaves(isInitialLoad, function () {
      $("html, body").removeClass("overflow");
      scroller.start();
    });
  }, 300);
}
function restoreScroll() {
  var reveal = function () {
    document.documentElement.classList.remove("restoring");
  };
  if (restoreY === null || !scroller) {
    reveal();
    return;
  }
  var y = restoreY;
  var go = function () {
    if (restoreY === null) return;
    var to = Math.min(
      y,
      document.documentElement.scrollHeight - window.innerHeight
    );
    if (Math.abs(window.scrollY - to) > 1)
      window.scrollTo({ top: to, behavior: "instant" });
    currentScrollY = window.scrollY;
  };
  var stop = function () {
    restoreY = null;
    ScrollTrigger.removeEventListener("refresh", go);
  };
  try {
    ScrollTrigger.refresh();
    go();
  } catch (e) {}
  requestAnimationFrame(function () {
    go();
    reveal();
  });
  ScrollTrigger.addEventListener("refresh", go);
  window.addEventListener("load", go);
  $(window).one("wheel touchstart keydown mousedown", stop);
  setTimeout(stop, 4000);
}
function whenIntroLeaves(isInitialLoad, fn) {
  if (!isInitialLoad || !window.gymIntro) {
    fn();
    return;
  }
  var done = false,
    once = function () {
      if (!done) {
        done = true;
        fn();
      }
    };
  gymIntro.onLeave(once);
  setTimeout(once, 5500);
}

/* ========================================================================
   Header and menu
   ======================================================================== */
var disabledHeaderScroll = false;
var anchor = "";
var lastScrollY = 0;
var disableHamburger = false;
$(document).ready(function () {
  $("header")
    .find(".panelLabel, .menuList li, .latestExample, .panelBottom")
    .each(function (i) {
      this.style.setProperty("--i", i);
    });
  $(document).on("initPage", function () {
    disabledHeaderScroll = false;
    $("header").removeClass("dark scrolledDown scrolled");
    watchHeaderTheme();
    checkHeaderScroll();
    markCurrentMenuItem();
    $("header").addClass("active");
  });
  pageContainerWrap.hooks.on("animation:out:start", () => {
    disabledHeaderScroll = true;
  });
  scroller.on("scroll", function () {
    checkHeaderScroll();
  });
  var themeResize = null;
  $(window).on("resize", function () {
    checkHeaderScroll();
    clearTimeout(themeResize);
    themeResize = setTimeout(watchHeaderTheme, 150);
  });
  $(document)
    .off("click.hamburger", ".hamburgerIcon")
    .on("click.hamburger", ".hamburgerIcon", function (e) {
      toggleMenu();
    });
  $(document)
    .off(
      "click.hamburgerMenua",
      ".hamburgerMenu a, header .logo, .headerOverlay"
    )
    .on(
      "click.hamburgerMenua",
      ".hamburgerMenu a, header .logo, .headerOverlay",
      function (e) {
        if ($("header").hasClass("open")) {
          toggleMenu();
        }
      }
    );
  $(document)
    .off("keydown.hamburger")
    .on("keydown.hamburger", function (e) {
      if (e.key === "Escape" && $("header").hasClass("open")) {
        toggleMenu();
        $(".hamburgerIcon").trigger("focus");
      }
    });
});
function toggleMenu() {
  if (disableHamburger) return;
  disableHamburger = true;
  var $header = $("header"),
    open = !$header.hasClass("open");
  $header.toggleClass("open", open);
  $(".hamburgerIcon").attr("aria-expanded", open ? "true" : "false");
  $("html, body").toggleClass("overflow", open);
  if (scroller) {
    if (open) scroller.stop();
    else scroller.start();
  }
  var video = $header.find(".latestExample video")[0];
  if (video) {
    if (open) {
      if (!video.src && video.dataset.src) video.src = video.dataset.src;
      var play = video.play();
      if (play && play.catch) play.catch(function () {});
    } else {
      setTimeout(function () {
        if (!$header.hasClass("open")) video.pause();
      }, 500);
    }
  }
  setTimeout(
    function () {
      disableHamburger = false;
    },
    open ? 900 : 950
  );
}
function markCurrentMenuItem() {
  var here = location.pathname.replace(/\/+$/, "");
  $("header .menuLink").each(function () {
    var path = this.pathname ? this.pathname.replace(/\/+$/, "") : null;
    $(this).toggleClass(
      "current",
      this.host === location.host && path === here && !this.hash
    );
  });
}
function checkHeaderScroll() {
  if (!disabledHeaderScroll) {
    if (!headerThemeWatch) checkHeaderTheme();
    if (currentScrollY > 20) {
      $("header").addClass("scrolled");
    } else {
      $("header").removeClass("scrolled");
    }
    if (currentScrollY > 50) {
      if (currentScrollY > lastScrollY) {
        $("header").addClass("scrolledDown");
      } else if (currentScrollY < lastScrollY - 0.3) {
        $("header").removeClass("scrolledDown");
      }
    }
    lastScrollY = currentScrollY;
  }
}
var headerThemeWatch = null,
  headerThemeUnder = [];
function watchHeaderTheme() {
  if (headerThemeWatch) headerThemeWatch.disconnect();
  headerThemeWatch = null;
  headerThemeUnder = [];
  var $header = $("header");
  if (!$header.length || !("IntersectionObserver" in window)) return;
  var y = Math.round($header.find(".innerHeader").outerHeight() * 0.5 + 1);
  headerThemeWatch = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        var i = headerThemeUnder.indexOf(e.target);
        if (e.isIntersecting && i < 0) headerThemeUnder.push(e.target);
        else if (!e.isIntersecting && i >= 0) headerThemeUnder.splice(i, 1);
      });
      var under = null;
      headerThemeUnder.forEach(function (el) {
        if (
          el.isConnected &&
          (!under ||
            under.compareDocumentPosition(el) &
              Node.DOCUMENT_POSITION_FOLLOWING)
        )
          under = el;
      });
      if (under)
        $header.toggleClass("dark", !under.classList.contains("darkStyle"));
    },
    {
      rootMargin:
        -y + "px 0px " + -Math.max(0, window.innerHeight - y - 1) + "px 0px",
    }
  );
  $(".blockContainer, footer").each(function () {
    headerThemeWatch.observe(this);
  });
}
function checkHeaderTheme() {
  var $header = $("header");
  if (!$header.length) return;
  var y = $header.find(".innerHeader").outerHeight() * 0.5 + 1,
    under = null;
  var stack = document.elementsFromPoint
    ? document.elementsFromPoint(window.innerWidth / 2, y)
    : [];
  for (var i = 0; i < stack.length; i++) {
    if ($header[0].contains(stack[i])) continue;
    under = $(stack[i]).closest(".blockContainer, footer");
    if (under.length) break;
  }
  var dark = under && under.length && under.hasClass("darkStyle");
  $header.toggleClass("dark", !dark);
}

/* ========================================================================
   Big title: fit to screen width
   ======================================================================== */
var hugeTitleMax = 88;
$(document).on("initPage", function () {
  fitHugeTitles();
});
$(window).on("resize", function () {
  fitHugeTitles();
});
if (document.fonts && document.fonts.ready)
  document.fonts.ready.then(function () {
    fitHugeTitles();
  });
function fitHugeTitles() {
  var phone = window.innerWidth <= 580,
    room = window.innerWidth * (1 - (2 * 40) / 580);
  $(".hugeTitle").each(function () {
    var el = this;
    el.style.fontSize = "";
    if (!phone || !el.getClientRects().length) return;
    for (var i = 0; i < 3; i++) {
      var w = hugeTitleWidest(el),
        fs = parseFloat(getComputedStyle(el).fontSize);
      if (!w) break;
      var to = Math.min(hugeTitleMax, (fs * room) / w);
      if (Math.abs(to - fs) < 0.5) break;
      el.style.fontSize = to.toFixed(2) + "px";
    }
  });
}
function hugeTitleWidest(el) {
  var r = document.createRange(),
    lines = {};
  r.selectNodeContents(el);
  [].forEach.call(r.getClientRects(), function (b) {
    if (b.width < 1) return;
    var k = Math.round(b.top / 4),
      l = lines[k] || (lines[k] = { l: b.left, r: b.right });
    l.l = Math.min(l.l, b.left);
    l.r = Math.max(l.r, b.right);
  });
  return Object.keys(lines).reduce(function (w, k) {
    return Math.max(w, lines[k].r - lines[k].l);
  }, 0);
}

/* ========================================================================
   Buttons: blob hover effect
   ======================================================================== */
var blobButtonSelector = ".button, header .barItem, footer .tag";
var blobOutSpeed = 1.8;
var blobTouchAt = 0;
var blobNoTouch = "[data-no-blob]";
var blobMouse = window.matchMedia
  ? window.matchMedia("(hover: hover) and (pointer: fine)")
  : null;
var blobSteps = [
  [".a1", 0, 0.42, "out"],
  [".a3", 0.04, 0.42, "out"],
  [".a2", 0.05, 0.42, "out"],
  [".a4", 0.09, 0.42, "out"],
  [".a5", 0.06, 0.55, "inOut"],
  [".b1", 0.14, 0.42, "out"],
  [".b3", 0.18, 0.42, "out"],
  [".b2", 0.19, 0.42, "out"],
  [".b4", 0.23, 0.42, "out"],
  [".b5", 0.2, 0.5, "inOut"],
];
var blobTotal = 0.7;
var blobFill = [0.2, 0.5];
var blobEase = {
  out: "cubic-bezier(.33, 1, .68, 1)",
  inOut: "cubic-bezier(.65, 0, .35, 1)",
  roll: "cubic-bezier(.76, 0, .24, 1)",
};
$(document).ready(function () {
  initBlobButtons();
  $(document).on("initPage", function () {
    initBlobButtons();
  });
  $(document).on(
    "mouseenter.blob mouseleave.blob",
    ".blobBtn, .blobHost",
    function (e) {
      var btn = this.classList.contains("blobBtn")
        ? this
        : this.querySelector(".blobBtn");
      if (!btn || (this === btn && $(btn).closest(".blobHost").length)) return;
      if (Date.now() - blobTouchAt < 1000) return;
      if (blobMouse && !blobMouse.matches && this.closest(blobNoTouch)) return;
      blobHover(btn, e.type === "mouseenter", e);
    }
  );
  $(document).on("pointerdown.blob", ".blobBtn, .blobHost", function (e) {
    var o = e.originalEvent;
    if (!o || o.pointerType === "mouse") return;
    var btn = this.classList.contains("blobBtn")
      ? this
      : this.querySelector(".blobBtn");
    if (!btn || (this === btn && $(btn).closest(".blobHost").length)) return;
    blobTouchAt = Date.now();
    if (this.closest(blobNoTouch)) return;
    blobTap(btn, o);
  });
  $(document).on(
    "focusin.blob focusout.blob",
    ".blobBtn, .blobHost",
    function (e) {
      var btn = this.classList.contains("blobBtn")
        ? this
        : this.querySelector(".blobBtn");
      if (!btn || (this === btn && $(btn).closest(".blobHost").length)) return;
      if (e.type === "focusin") {
        if (!this.matches(":focus-visible")) return;
        btn.blobFocus = true;
        blobHover(btn, true, null);
      } else {
        if (!btn.blobFocus) return;
        btn.blobFocus = false;
        if (this.matches(":hover")) return;
        blobHover(btn, false, null);
      }
    }
  );
});
function initBlobButtons() {
  $(blobButtonSelector).each(function () {
    if (this.tagName === "INPUT" || this.classList.contains("blobBtn")) return;
    this.classList.add("blobBtn");
    if (this.tagName !== "A" && this.tagName !== "BUTTON") {
      $(this).closest("a").addClass("blobHost");
    }
    if (blobIsYellow(this)) this.classList.add("blobYellow");
    var first = document.createElement("span");
    while (this.firstChild) first.appendChild(this.firstChild);
    var second = first.cloneNode(true);
    second.setAttribute("aria-hidden", "true");
    $(second).find("[id]").removeAttr("id");
    var roll = document.createElement("span");
    roll.className = "roll";
    roll.appendChild(first);
    roll.appendChild(second);
    var blobs = document.createElement("span");
    blobs.className = "blobs";
    blobs.setAttribute("aria-hidden", "true");
    blobs.innerHTML =
      '<i class="a a1"></i><i class="a a2"></i><i class="a a3"></i><i class="a a4"></i><i class="a a5"></i>' +
      '<i class="b b1"></i><i class="b b2"></i><i class="b b3"></i><i class="b b4"></i><i class="b b5"></i>';
    this.appendChild(blobs);
    this.appendChild(roll);
  });
}
// Buttons inside [data-blob-yellow] get the yellow hover blob.
function blobIsYellow(el) {
  return !!el.closest("[data-blob-yellow]");
}
function blobHover(btn, enter, e) {
  var tl = btn.blobTl || (btn.blobTl = blobTimeline(btn));
  if (!tl) return;
  if (e && tl.progress() === (enter ? 0 : 1)) {
    blobOrigin(btn, e);
  }
  btn.blobTapped = false;
  clearTimeout(btn.blobOut);
  btn.classList.toggle("blobIn", !!enter);
  if (enter) {
    if (tl.progress() === 0 || tl.reversed()) blobRoll(btn);
    tl.go(1);
  } else {
    tl.go(-blobOutSpeed);
  }
}
function blobTap(btn, e) {
  var tl = btn.blobTl || (btn.blobTl = blobTimeline(btn));
  if (!tl) return;
  if (tl.progress() === 0) {
    blobOrigin(btn, e, true);
  }
  if (tl.progress() === 0 || tl.reversed()) blobRoll(btn);
  btn.blobTapped = true;
  btn.classList.add("blobIn");
  tl.go(1);
  var cover = blobCoverScale(btn),
    at = blobFill[0] + blobFill[1] * blobEaseBack(cover);
  clearTimeout(btn.blobOut);
  btn.blobOut = setTimeout(function () {
    if (btn.blobTapped) blobTapOut(btn, tl);
  }, Math.max(0, at * 1000 - tl.time()));
}
function blobEaseBack(y) {
  y = Math.max(0, Math.min(1, y));
  return y < 0.5 ? Math.cbrt(y / 4) : 1 - Math.cbrt(2 * (1 - y)) / 2;
}
function blobCoverScale(btn) {
  var r = btn.getBoundingClientRect(),
    to = blobOpposite(btn);
  if (!r.width || !r.height || !to) return 1;
  var bx = parseFloat(btn.style.getPropertyValue("--bx")),
    by = parseFloat(btn.style.getPropertyValue("--by"));
  var pts = [
    [
      ((isNaN(bx) ? 0 : bx) / 100) * r.width,
      ((isNaN(by) ? 100 : by) / 100) * r.height,
    ],
    [(to.x / 100) * r.width, (to.y / 100) * r.height],
  ];
  var far = 0;
  pts.forEach(function (p) {
    [
      [0, 0],
      [r.width, 0],
      [0, r.height],
      [r.width, r.height],
    ].forEach(function (c) {
      far = Math.max(far, Math.hypot(c[0] - p[0], c[1] - p[1]));
    });
  });
  return Math.min(1, far / (1.5 * r.width) + 0.04);
}
function blobTapOut(btn, tl) {
  btn.blobTapped = false;
  btn.classList.remove("blobIn");
  var to = blobOpposite(btn);
  if (to) {
    btn.style.setProperty("--bx", to.x + "%");
    btn.style.setProperty("--by", to.y + "%");
  }
  tl.go(-1);
}
function blobRoll(btn) {
  var roll = btn.querySelector(".roll"),
    copies = roll ? roll.children : [];
  if (copies.length !== 2 || !copies[0].animate || btn.blobRolling) return;
  var shown = copies[btn.blobShown || 0],
    next = copies[1 - (btn.blobShown || 0)];
  btn.blobShown = 1 - (btn.blobShown || 0);
  var how = { duration: 600, delay: 60, easing: blobEase.roll, fill: "both" };
  var out = shown.animate(
    [{ transform: "translateY(0%)" }, { transform: "translateY(-105%)" }],
    how
  );
  next.animate(
    [{ transform: "translateY(105%)" }, { transform: "translateY(0%)" }],
    how
  );
  btn.blobRolling = true;
  out.onfinish = function () {
    shown.style.transform = "translateY(105%)";
    next.style.transform = "translateY(0%)";
    shown
      .getAnimations()
      .concat(next.getAnimations())
      .forEach(function (a) {
        a.cancel();
      });
    btn.blobRolling = false;
  };
}
function blobOpposite(btn) {
  var r = btn.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  var x = parseFloat(btn.style.getPropertyValue("--bx")),
    y = parseFloat(btn.style.getPropertyValue("--by"));
  var dx = -((isNaN(x) ? 0 : x) / 100 - 0.5) * r.width,
    dy = -((isNaN(y) ? 100 : y) / 100 - 0.5) * r.height;
  if (!dx && !dy) dx = 1;
  var k = Math.min(
    dx ? r.width / 2 / Math.abs(dx) : Infinity,
    dy ? r.height / 2 / Math.abs(dy) : Infinity
  );
  return {
    x: +((0.5 + (dx * k) / r.width) * 100).toFixed(1),
    y: +((0.5 + (dy * k) / r.height) * 100).toFixed(1),
  };
}
function blobOrigin(btn, e, exact) {
  var r = btn.getBoundingClientRect();
  if (!r.width || !r.height) return;
  var x = Math.min(r.width, Math.max(0, e.clientX - r.left)),
    y = Math.min(r.height, Math.max(0, e.clientY - r.top));
  var edge = exact ? -1 : Math.min(x, r.width - x, y, r.height - y);
  if (edge === x) x = 0;
  else if (edge === r.width - x) x = r.width;
  else if (edge === y) y = 0;
  else if (edge === r.height - y) y = r.height;
  btn.style.setProperty("--bx", ((x / r.width) * 100).toFixed(1) + "%");
  btn.style.setProperty("--by", ((y / r.height) * 100).toFixed(1) + "%");
}
function blobTimeline(btn) {
  var T = blobTotal * 1000,
    last = getComputedStyle(btn).getPropertyValue("--c2").trim();
  var anims = blobSteps
    .map(function (st) {
      var el = btn.querySelector(".blobs " + st[0]);
      if (!el || !el.animate) return null;
      var a = el.animate(
        [
          { transform: "translate(-50%, -50%) scale(0)" },
          { transform: "translate(-50%, -50%) scale(1)" },
        ],
        {
          duration: st[2] * 1000,
          delay: st[1] * 1000,
          endDelay: T - (st[1] + st[2]) * 1000,
          easing: blobEase[st[3]],
          fill: "both",
        }
      );
      a.pause();
      a.currentTime = 0;
      return a;
    })
    .filter(Boolean);
  if (!anims.length) return null;
  var roll = btn.querySelector(".roll"),
    copies = roll ? roll.children : [];
  if (copies.length === 2 && !btn.blobRolling) {
    copies[btn.blobShown || 0].style.transform = "translateY(0%)";
    copies[1 - (btn.blobShown || 0)].style.transform = "translateY(105%)";
  }
  var tl = { rate: 1 };
  tl.time = function () {
    var t = anims[0].currentTime;
    return t === null ? 0 : Math.max(0, Math.min(T, t));
  };
  tl.progress = function () {
    return tl.time() / T;
  };
  tl.reversed = function () {
    return tl.rate < 0;
  };
  tl.go = function (rate) {
    var at = tl.time();
    tl.rate = rate;
    if (rate < 0) btn.style.backgroundColor = "";
    if ((rate > 0 && at >= T) || (rate < 0 && at <= 0)) return;
    anims.forEach(function (a) {
      a.playbackRate = rate;
      a.currentTime = at;
      a.play();
    });
  };
  anims[0].onfinish = function () {
    if (tl.rate > 0) {
      if (last) btn.style.backgroundColor = last;
      if (btn.blobTapped) blobTapOut(btn, tl);
    } else {
      btn.style.backgroundColor = "";
      anims.forEach(function (a) {
        a.cancel();
      });
      if (btn.blobTl === tl) btn.blobTl = null;
    }
  };
  return tl;
}

/* ========================================================================
   Scroll reveal (adds .inview)
   ======================================================================== */
var disableInview = false;
var currentWidth = 0;
$(document).ready(function () {
  currentWidth = $(window).width();
  $(window).on("resize", function (e) {
    if (currentWidth != $(window).width()) {
      addInviewClasses();
      currentWidth = $(window).width();
    }
  });
  $(document).on("initPage", function () {
    addInviewClasses();
    disableInview = false;
  });
});
var inviewObservers = null;
function addInviewClasses() {
  if (!("IntersectionObserver" in window)) {
    $("[data-scroll-inview]").each(function (i, el) {
      ScrollTrigger.create({
        trigger: $(el),
        start: $(el).data("scroll-direct") == true ? "0% 100%" : "0% 90%",
        end: $(el).data("scroll-direct") == true ? "0% 100%" : "0% 90%",
        onEnter() {
          $(el).addClass("inview");
        },
      });
    });
    return;
  }
  if (inviewObservers) {
    inviewObservers.normal.disconnect();
    inviewObservers.direct.disconnect();
  } else {
    var seen = function (entries, observer) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
          entry.target.classList.add("inview");
          observer.unobserve(entry.target);
        }
      });
    };
    inviewObservers = {
      normal: new IntersectionObserver(seen, {
        rootMargin: "0px 0px -10% 0px",
      }),
      direct: new IntersectionObserver(seen, { rootMargin: "0px" }),
    };
  }
  $("[data-scroll-inview]")
    .not(".inview")
    .each(function (i, el) {
      ($(el).data("scroll-direct") == true
        ? inviewObservers.direct
        : inviewObservers.normal
      ).observe(el);
    });
}

/* ========================================================================
   Parallax speed (data-scroll-speed)
   ======================================================================== */
var speedLoadOffset = 1000;
var speedIndicator = 20;
$(document).ready(function () {
  if ($(window).width() < $(window).height()) {
    speedIndicator = 30;
  }
  $(document).on("initPage", function () {
    changeSpeedElements();
  });
});
function changeSpeedElements() {
  $("[data-scroll-speed]").each(function (i, el) {
    if ($(el).offset().top < $(window).height()) {
      $(el).attr("data-scroll-position", "top");
    }
    gsap.set(el, { force3D: true });
    var setX = gsap.quickSetter(el, "x", "px"),
      setY = gsap.quickSetter(el, "y", "px");
    var speed = +$(el).data("scroll-speed") || 0,
      top = $(el).data("scroll-position") == "top",
      sideways = $(el).data("scroll-direction") == "horizontal";
    ScrollTrigger.create({
      trigger: $(el),
      start:
        $(el).attr("data-scroll-position") == "top"
          ? 0
          : function () {
              return (
                el.getBoundingClientRect().top +
                window.scrollY -
                (gsap.getProperty(el, "y") || 0) -
                window.innerHeight
              );
            },
      end:
        $(el).attr("data-scroll-position") == "top"
          ? function () {
              var rect = el.getBoundingClientRect();
              var bottom =
                rect.top +
                window.scrollY -
                (gsap.getProperty(el, "y") || 0) +
                Math.max(rect.height, rect.width);
              var lag = Math.min(
                0.9,
                Math.abs($(el).data("scroll-speed")) / (speedIndicator * 2)
              );
              return bottom / (1 - lag) + $(window).height() / 2;
            }
          : "100% 0%",
      onUpdate(self) {
        if (self.isActive || top) {
          if (top) {
            if ((window.scrollY / speedIndicator) * speed < 0) {
              var position = Math.abs(
                (currentScrollY / (speedIndicator * 2)) * speed
              );
            } else {
              var position = -Math.abs(
                (currentScrollY / (speedIndicator * 2)) * speed
              );
            }
            if (sideways) {
              setX(position);
            } else {
              if (speed < 0) {
                if (position < 0) {
                  position = 0;
                }
              }
              setY(position);
            }
          } else {
            var rect = el.getBoundingClientRect();
            var position =
              ((rect.top +
                window.scrollY -
                currentScrollY -
                (document.documentElement.clientHeight / 2 -
                  $(el).height() / 2)) /
                speedIndicator) *
              speed;
            if (sideways) {
              setX(position);
            } else {
              setY(position);
            }
          }
        }
      },
    });
  });
}

/* ========================================================================
   Videos: load and play on scroll
   ======================================================================== */
$(function () {
  if (document.readyState === "complete") {
    initPageVideos();
  } else {
    $(window).on("load", initPageVideos);
  }
});
function initPageVideos() {
  initVideos();
  initVideoOnScroll();
  currentWidth = $(window).width();
  pageContainerWrap.hooks.on("animation:in:start", () => {
    initVideos();
    initVideoOnScroll();
    currentWidth = $(window).width();
  });
  pageContainerWrap.hooks.before("content:replace", () => {
    document.querySelectorAll("video").forEach((v) => {
      safePause(v);
      v.removeAttribute("src");
      while (v.firstChild) {
        v.removeChild(v.firstChild);
      }
      v.load();
    });
  });
  $(window).on("resize", function () {
    let newWidth = $(window).width();
    if (
      (currentWidth <= 580 && newWidth > 580) ||
      (currentWidth > 580 && newWidth <= 580)
    ) {
      initVideos();
      initVideoOnScroll();
      currentWidth = newWidth;
    }
  });
}
const playPromises = new WeakMap();
function safePause(el) {
  const promise = playPromises.get(el);
  if (promise) {
    promise
      .then(() => {
        el.pause();
        playPromises.delete(el);
      })
      .catch(() => {});
  } else {
    el.pause();
  }
}
function safePlay(el) {
  const promise = el.play();
  if (promise !== undefined) {
    playPromises.set(el, promise);
    promise
      .then(() => {
        playPromises.delete(el);
      })
      .catch((err) => {
        playPromises.delete(el);
        if (err.name !== "AbortError") {
          console.warn("Video play error:", err);
        }
      });
  }
}
function initVideos() {
  $(".video:not(.initVideoOnScroll):not(.initVideoOnHover)").each(function (
    i,
    el
  ) {
    const src =
      ($(window).width() <= 580 && $(el).data("mobile-src")) || $(el).data("src");
    $(el).html("<source src='" + src + "' type='video/mp4'>");
  });
}
function loadAndPlay(el) {
  if (!$(el).hasClass("playVideoOnScroll")) return;
  if (!el.getClientRects().length) return;
  if (!$(el).hasClass("loaded")) {
    $(el).addClass("loaded");
    const src =
      ($(window).width() <= 580 && $(el).data("mobile-src")) || $(el).data("src");
    setVideoSrc(el, src);
  }
  safePlay(el);
}
function initVideoOnScroll() {
  $(".initVideoOnScroll").each(function (i, el) {
    ScrollTrigger.create({
      trigger: el,
      start: "0% 150%",
      end: "150% 0%",
      onEnter() {
        loadAndPlay(el);
      },
      onEnterBack() {
        loadAndPlay(el);
      },
      onLeave() {
        if ($(el).hasClass("playVideoOnScroll")) safePause(el);
      },
      onLeaveBack() {
        if ($(el).hasClass("playVideoOnScroll")) safePause(el);
      },
    });
    const rect = el.getBoundingClientRect();
    if (
      rect.top < window.innerHeight &&
      rect.bottom > 0 &&
      !$(el).hasClass("loaded")
    ) {
      loadAndPlay(el);
    }
  });
}
function setVideoSrc(el, src) {
  if (el.tagName === "VIDEO") {
    el.src = src;
    el.addEventListener(
      "playing",
      () => {
        const bg = el.closest(".playerBackground");
        if (bg) bg.style.background = "none";
        $(bg).addClass("hiddenBackground");
      },
      { once: true }
    );
  } else {
    console.warn("Element is geen video:", el);
  }
}

/* ========================================================================
   Custom cursor
   ======================================================================== */
var cursorSizes = [8, 6, 4.5];
var cursorFollow = [0.4, 0.32, 0.27];
var cursorBig = 30;
var cursorDim = 0.35;
var cursorGather = 1.8;
var cursorSink = [0.15, 0.12, 0.1];
var cursorDrag = 43;
var cursorDragDown = 0.86;
window.gymCursor = { on: false, balls: [] };
$(document).ready(function () {
  var fine =
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!fine || $("html").hasClass("touch")) return;
  var wrap = document.createElement("div");
  wrap.className = "siteCursor";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML =
    '<svg width="0" height="0"><filter id="cursorGoo"><feGaussianBlur in="SourceGraphic" stdDeviation="3.5"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter></svg><div class="balls"><i></i><i></i><i></i></div><span class="cursorLabel">Drag</span>';
  document.body.appendChild(wrap);
  var els = [].slice.call(wrap.querySelectorAll(".balls i")),
    box = wrap.querySelector(".balls"),
    label = wrap.querySelector(".cursorLabel");
  var cur = window.gymCursor;
  cur.balls = els.map(function (el, i) {
    var c = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || [0, 0, 0])
      .slice(0, 3)
      .map(function (v) {
        return v / 255;
      });
    var most = Math.max(cursorBig, cursorDrag * 1.5);
    el.style.width = el.style.height = most * 2 + "px";
    return {
      el: el,
      x: -100,
      y: -100,
      r: cursorSizes[i],
      big: most,
      c: c,
      sink: 0,
    };
  });
  var mouse = { x: -100, y: -100 },
    seen = false,
    big = 0,
    bigAim = 0,
    shown = 0,
    showAim = 0,
    drawn = "",
    into = null;
  var drag = 0,
    dragAim = 0,
    held = 0,
    heldAim = 0;
  $(document).on("mousemove.cursor", function (e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (!seen) {
      seen = true;
      cur.balls.forEach(function (b) {
        b.x = mouse.x;
        b.y = mouse.y;
      });
    }
    var t = e.target,
      text =
        t.closest &&
        t.closest(
          "input:not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]), textarea, select, iframe, [contenteditable]"
        );
    var host = !text && t.closest && t.closest(".blobBtn, .blobHost"),
      fade = false;
    if (host && t.closest("[data-cursor-big]")) {
      fade = !!t.closest(".blobBtn");
      host = null;
    }
    into = host
      ? host.classList.contains("blobBtn")
        ? host
        : host.querySelector(".blobBtn")
      : null;
    dragAim = !text && t.closest && t.closest("[data-cursor-drag]") ? 1 : 0;
    bigAim =
      !dragAim &&
      !text &&
      !into &&
      t.closest &&
      t.closest(
        "a[href], button, [role=button], label, summary, .deco img, .inlineDeco img"
      )
        ? 1
        : 0;
    showAim =
      text || fade || (t.closest && t.closest("[data-cursor-hide]")) ? 0 : 1;
  });
  $(document).on("mousedown.cursor", function (e) {
    if (e.button === 0 && dragAim) heldAim = 1;
  });
  $(document).on("mouseup.cursor", function () {
    heldAim = 0;
  });
  $(document).on("mouseout.cursor", function (e) {
    if (!e.relatedTarget) {
      showAim = 0;
      seen = false;
      into = null;
    }
  });
  if (window.pageContainerWrap && pageContainerWrap.hooks) {
    pageContainerWrap.hooks.on("visit:start", function () {
      bigAim = 0;
      dragAim = 0;
      heldAim = 0;
      into = null;
      showAim = seen ? 1 : 0;
    });
  }
  gsap.ticker.add(function (time, dt) {
    var k = Math.min(3, dt / 16.667);
    big += (bigAim - big) * Math.min(1, 0.16 * k);
    drag += (dragAim - drag) * Math.min(1, 0.14 * k);
    if ((dragAim === 1) !== wrap.classList.contains("dragging"))
      wrap.classList.toggle("dragging", dragAim === 1);
    held += (heldAim - held) * Math.min(1, 0.3 * k);
    shown += (showAim - shown) * Math.min(1, 0.25 * k);
    cur.on = shown > 0.02;
    wrap.style.opacity = (shown * (1 - (1 - cursorDim) * big)).toFixed(3);
    var dragR =
      ((cursorDrag * window.innerWidth) / 1600) *
      (1 - (1 - cursorDragDown) * held);
    var aim = mouse;
    if (into) {
      if (!document.body.contains(into)) into = null;
      else {
        var br = into.getBoundingClientRect(),
          bx = parseFloat(into.style.getPropertyValue("--bx")),
          by = parseFloat(into.style.getPropertyValue("--by"));
        aim = {
          x: br.left + (br.width * (isNaN(bx) ? 0 : bx)) / 100,
          y: br.top + (br.height * (isNaN(by) ? 100 : by)) / 100,
        };
      }
    }
    var x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    cur.balls.forEach(function (b, i) {
      b.sink +=
        ((into ? 1 : 0) - b.sink) * (1 - Math.pow(1 - cursorSink[i], k));
      var lead = i ? cur.balls[i - 1] : aim,
        f =
          cursorFollow[i] *
          (i ? 1 + (cursorGather - 1) * Math.max(big, b.sink, drag) : 1);
      f = 1 - Math.pow(1 - Math.min(0.95, f), k);
      b.x += (lead.x - b.x) * f;
      b.y += (lead.y - b.y) * f;
      var s = 1 - b.sink;
      b.r =
        (cursorSizes[i] + ((i ? 0.8 : 1) * cursorBig - cursorSizes[i]) * big) *
        s *
        s;
      b.r = i ? b.r * (1 - drag) : b.r + (dragR - b.r) * drag;
      var m = b.r + 1;
      x0 = Math.min(x0, b.x - m);
      y0 = Math.min(y0, b.y - m);
      x1 = Math.max(x1, b.x + m);
      y1 = Math.max(y1, b.y + m);
    });
    var m = 12;
    x0 = Math.floor(x0 - m);
    y0 = Math.floor(y0 - m);
    var css =
      x0 +
      "," +
      y0 +
      "," +
      Math.ceil(x1 + m - x0) +
      "," +
      Math.ceil(y1 + m - y0) +
      cur.balls
        .map(function (b) {
          return (b.x - x0).toFixed(1) + (b.y - y0).toFixed(1) + b.r.toFixed(2);
        })
        .join();
    css += drag.toFixed(3);
    if (css === drawn || !cur.on) return;
    drawn = css;
    var lead0 = cur.balls[0];
    label.style.opacity = Math.max(0, (drag - 0.55) / 0.45).toFixed(3);
    label.style.transform =
      "translate(" +
      lead0.x.toFixed(1) +
      "px," +
      lead0.y.toFixed(1) +
      "px) translate(-50%,-50%) scale(" +
      (lead0.r / Math.max(1, dragR)).toFixed(3) +
      ")";
    box.style.transform = "translate(" + x0 + "px," + y0 + "px)";
    box.style.width = Math.ceil(x1 + m - x0) + "px";
    box.style.height = Math.ceil(y1 + m - y0) + "px";
    cur.balls.forEach(function (b) {
      b.el.style.transform =
        "translate(" +
        (b.x - x0 - b.big).toFixed(2) +
        "px," +
        (b.y - y0 - b.big).toFixed(2) +
        "px) scale(" +
        (b.r / b.big).toFixed(4) +
        ")";
    });
  });
});

/* ========================================================================
   Video morph reveal (WebGL)
   ======================================================================== */
var morphTime = 2.6;
var morphShownAt = 0.4;
var morphPad = 0.1;
var morphBow = 0;
var morphZoom = 0.12;
var morphLead = 0.16;
var morphPull = 0.75;
var morphFlow = 0.035;
var morphSplit = 0.018;
var morphLayer = 12;
var morphWave = 0.9;
var morphEndLead = 0.03;
var morphEndRipple = 0.5;
var morphPicture = 0;
var morphFadeBelow = 580;
var morphFadeTime = 0.7;
var morphFadeGap = 0.12;
$(document).on("initPage", function () {
  var reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var holders = $(".mediaHolder[data-morph]").toArray();
  if (reduced) {
    holders.forEach(function (h) {
      h.classList.add("morphDone");
    });
    return;
  }
  var at =
    (typeof restoreY === "number" ? restoreY : window.scrollY) - window.scrollY;
  var over = holders.map(function (h) {
    return h.offsetHeight > 0 && h.getBoundingClientRect().bottom <= at;
  });
  holders.forEach(function (h, i) {
    initMorph(h, false, over[i]);
  });
});
var MORPH_VS =
  "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
var MORPH_FS = [
  "precision highp float;",
  "uniform sampler2D uTex;",
  "uniform vec2 uRes;",
  "uniform vec4 uBox;",
  "uniform float uRadius;",
  "uniform vec2 uCover;",
  "uniform float uTime;",
  "uniform float uBow, uZoom;",
  "uniform float uFront, uLead, uRipple;",
  "uniform float uPull, uLayer;",
  "uniform float uRatio;",
  "float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }",
  "vec2 cover(vec2 s){ return (s - .5) * uCover + .5; }",
  "vec3 tex(vec2 s){ return texture2D(uTex, cover(clamp(s, 0., 1.))).rgb; }",
  "void main(){",
  "  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);",
  "  vec2 q = (px - uBox.xy) / uBox.zw;",
  "  vec2 s = q;",
  "  float mid = 1. - pow(2. * s.x - 1., 2.);",
  "  s.y -= uBow * mid;",
  "  float shape = clamp(.5 - box((s - .5) * uBox.zw, uBox.zw * .5, uRadius), 0., 1.);",
  "  if (shape <= 0.) { gl_FragColor = vec4(0.); return; }",
  "  float front = uFront - uLead * mid + uRipple * (.02 * sin(s.x * 7. + uTime * 4.) + .008 * sin(s.x * 17. - uTime * 7.));",
  "  float dd = s.y - front, ad = abs(dd);",
  "  float dp = dd * uBox.w, L = " +
    morphLayer.toFixed(1) +
    " * uRatio * uLayer;",
  "  float near = exp(-ad / .2) * uPull;",
  "  vec2 t = vec2(s.x, front + dd * (1. - " +
    morphPull.toFixed(3) +
    " * near));",
  "  float flow = " + morphFlow.toFixed(4) + " * exp(-ad / .3) * uPull;",
  "  t += flow * vec2(.5 * sin(s.y * 9. + uTime * 3.), sin(s.x * 5. - uTime * 2.6) + .5 * sin(s.x * 11. + uTime * 4.));",
  "  t = (t - .5) / uZoom + .5;",
  "  t = mix(q, t, " + morphPicture.toFixed(2) + ");",
  "  vec3 P = vec3(.863, .816, 1.), G = vec3(.714, .89, .627), Y = vec3(.925, .686, .188);",
  "  float k = " +
    (morphSplit * morphPicture).toFixed(4) +
    " * exp(-ad / .07) * uPull;",
  "  vec3 c = (tex(t + vec2(0., k)) * P + tex(t) * G + tex(t - vec2(0., k * 1.6)) * Y) / (P + G + Y);",
  "  float w = " +
    morphWave.toFixed(2) +
    " * (.5 + .5 * sin(s.x * 5. - uTime * 2.6));",
  "  float b1 = L * (1. + w + .3 * sin(s.x * 9. + uTime * 4. + 1.));",
  "  float b2 = L * (2. + w * 1.3 + .3 * sin(s.x * 7. - uTime * 5. + 2.5));",
  "  float b3 = L * (3. + w * 1.6 + .3 * sin(s.x * 11. + uTime * 3.5 + 4.));",
  "  c = mix(Y, c, clamp(dp - b3 + .5, 0., 1.));",
  "  c = mix(G, c, clamp(dp - b2 + .5, 0., 1.));",
  "  c = mix(P, c, clamp(dp - b1 + .5, 0., 1.));",
  "  float a = shape * clamp(dp + .5, 0., 1.);",
  "  gl_FragColor = vec4(c * a, a);",
  "}",
].join("\n");
function initMorph(holder, again, over) {
  if (holder.morphReady) return;
  holder.morphReady = true;
  if (holder.classList.contains("morphDone")) return;
  var video = holder.querySelector("video"),
    bg = holder.querySelector(".background");
  if (!video || !bg) {
    holder.classList.add("morphDone");
    return;
  }
  var opensOver =
    !again &&
    (over !== undefined
      ? over
      : holder.offsetHeight > 0 && holder.getBoundingClientRect().bottom <= 0);
  holder.classList.add("morphWaiting");
  if (!("IntersectionObserver" in window)) {
    morphStart(holder, video, bg, opensOver);
    return;
  }
  var near = (holder.morphNear = new IntersectionObserver(
    function (entries) {
      if (!entries[0].isIntersecting) return;
      near.disconnect();
      morphStart(holder, video, bg, opensOver);
    },
    { rootMargin: "200px 0px" }
  ));
  near.observe(holder);
}
function morphReplay(holder) {
  if (
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  if (holder.morphStop) holder.morphStop();
  if (holder.morphNear) holder.morphNear.disconnect();
  holder.classList.remove("morphDone", "morphOn", "morphShown");
  holder.morphReady = false;
  initMorph(holder, true);
}
function morphStart(holder, video, bg, opensOver) {
  var plain = function () {
    holder.classList.add("morphDone");
  };
  var canvas = document.createElement("canvas");
  canvas.className = "morphCanvas";
  canvas.setAttribute("aria-hidden", "true");
  var gl = canvas.getContext("webgl", {
    premultipliedAlpha: true,
    alpha: true,
    antialias: false,
  });
  if (!gl) {
    plain();
    return;
  }
  var shader = function (type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, MORPH_VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, MORPH_FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    plain();
    return;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  var u = {};
  [
    "uRes",
    "uBox",
    "uRadius",
    "uCover",
    "uTime",
    "uBow",
    "uZoom",
    "uFront",
    "uLead",
    "uRipple",
    "uPull",
    "uLayer",
    "uRatio",
  ].forEach(function (k) {
    u[k] = gl.getUniformLocation(prog, k);
  });
  var W = 0,
    H = 0,
    pad = 0,
    dpr = 1,
    radius = 0;
  var size = function () {
    var w = holder.offsetWidth,
      h = holder.offsetHeight;
    if (!w || !h) return;
    dpr = Math.min(
      window.innerWidth <= 580 ? 1.5 : 2,
      window.devicePixelRatio || 1
    );
    pad = Math.round(h * morphPad);
    W = w + pad * 2;
    H = h + pad * 2;
    canvas.style.left = canvas.style.top = -pad + "px";
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    radius = parseFloat(getComputedStyle(holder).borderTopLeftRadius) || 0;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  holder.appendChild(canvas);
  size();
  var resize = "ResizeObserver" in window ? new ResizeObserver(size) : null;
  if (resize) resize.observe(holder);
  var set = function (on, done) {
    holder.classList.toggle("morphOn", on);
    holder.classList.toggle("morphDone", done);
  };
  var observers = [];
  var stop = (holder.morphStop = function () {
    holder.morphStop = null;
    stopTick();
    observers.forEach(function (o) {
      o.disconnect();
    });
    if (resize) resize.disconnect();
    set(false, true);
    canvas.remove();
    var lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
  });
  var frame = -1,
    size0 = null;
  var poster =
    (bg.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/) || [])[1] ||
    bg.getAttribute("data-bg");
  if (poster) {
    var img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = function () {
      if (frame >= 0 || !img.naturalWidth) return;
      try {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          img
        );
        size0 = [img.naturalWidth, img.naturalHeight];
      } catch (err) {}
    };
    img.src = poster;
  }
  var grab = function () {
    if (
      video.readyState < 2 ||
      !video.videoWidth ||
      video.currentTime === frame
    )
      return true;
    try {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        video
      );
    } catch (err) {
      stop();
      return false;
    }
    frame = video.currentTime;
    size0 = [video.videoWidth, video.videoHeight];
    return true;
  };
  var state = "wait";
  var visible = false,
    startAt = 0,
    waitAt = 0,
    t0 = performance.now();
  var render = function () {
    if (!document.body.contains(holder)) {
      stop();
      return;
    }
    if (!visible || !W) return;
    var r = holder.getBoundingClientRect(),
      now = performance.now();
    if (state === "wait") {
      if (r.top >= window.innerHeight || r.bottom <= 0) return;
      if (r.top < 0 && opensOver) {
        stop();
        return;
      }
      if (!size0 && !grab()) return;
      if (!size0) {
        waitAt = waitAt || now;
        if (now - waitAt > 2500) stop();
        return;
      }
      state = "intro";
      startAt = now;
    }
    var t = (now - startAt) / 1000 / morphTime;
    if (t >= 1) {
      stop();
      return;
    }
    var reveal = 1 - Math.pow(1 - Math.min(1, t / 0.92), 3);
    var front = 1.25 - 1.4 * reveal;
    var lead = morphLead + (morphEndLead - morphLead) * reveal;
    var ripple = 1 + (morphEndRipple - 1) * reveal;
    var pull = (1 - reveal * reveal * reveal) * Math.min(1, t * 6);
    var layer = pull;
    var swell = Math.sin(Math.PI * t) * (1 - t) * 1.5;
    set(true, false);
    if (t >= morphShownAt) holder.classList.add("morphShown");
    if (!grab() || !size0) return;
    var ar = r.width / r.height,
      va = size0[0] / size0[1];
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform4f(
      u.uBox,
      pad * dpr,
      pad * dpr,
      (W - pad * 2) * dpr,
      (H - pad * 2) * dpr
    );
    gl.uniform1f(u.uRadius, radius * dpr);
    gl.uniform2f(u.uCover, ar < va ? ar / va : 1, ar < va ? 1 : va / ar);
    gl.uniform1f(u.uTime, (now - t0) / 1000);
    gl.uniform1f(u.uBow, morphBow * swell);
    gl.uniform1f(u.uZoom, 1 + morphZoom * swell);
    gl.uniform1f(u.uFront, front);
    gl.uniform1f(u.uLead, lead);
    gl.uniform1f(u.uRipple, ripple);
    gl.uniform1f(u.uPull, pull);
    gl.uniform1f(u.uLayer, layer);
    gl.uniform1f(u.uRatio, (dpr * window.innerWidth) / 1600);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  var stopTick = window.gymTickWhileSeen
    ? gymTickWhileSeen(holder, render, "200px 0px")
    : (gsap.ticker.add(render),
      function () {
        gsap.ticker.remove(render);
      });
  if ("IntersectionObserver" in window) {
    observers.push(
      new IntersectionObserver(
        function (entries) {
          visible = entries[0].isIntersecting;
        },
        { rootMargin: "200px 0px" }
      )
    );
    observers.forEach(function (o) {
      o.observe(holder);
    });
  } else {
    visible = true;
  }
}
var morphFadeNext = 0;
function morphFade(holder, bg, opensOver) {
  holder.classList.add("morphFade");
  var done = function () {
    holder.classList.add("morphDone", "morphShown");
    setTimeout(
      function () {
        holder.dispatchEvent(new CustomEvent("morphdone"));
      },
      opensOver ? 0 : morphFadeTime * 1000
    );
  };
  if (opensOver) {
    done();
    return;
  }
  var go = function () {
    var at = Math.max(performance.now(), morphFadeNext);
    morphFadeNext = at + morphFadeGap * 1000;
    var url =
        bg.getAttribute("data-bg") ||
        (bg.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/) || [])[1],
      ready = false;
    var later = function () {
      if (ready) return;
      ready = true;
      setTimeout(done, Math.max(0, at - performance.now()));
    };
    if (url) {
      var img = new Image();
      img.onload = img.onerror = later;
      img.src = url;
      setTimeout(later, 1200);
    } else later();
  };
  if (!("IntersectionObserver" in window)) {
    go();
    return;
  }
  var seen = (holder.morphNear = new IntersectionObserver(
    function (entries) {
      if (!entries[0].isIntersecting) return;
      seen.disconnect();
      go();
    },
    { rootMargin: "0px 0px -8% 0px" }
  ));
  seen.observe(holder);
}
