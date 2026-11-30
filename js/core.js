window.addEventListener("DOMContentLoaded", () => {
  const navToggle = document.querySelector(".navbar-toggle");
  const navLinks = document.querySelector(".navbar-links");
  const navOverlay = document.querySelector(".nav-overlay");

  if (navToggle && navLinks) {
    const DESKTOP_BREAKPOINT = 1023;
    const FOCUSABLE =
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    let scrollPosition = 0;
    let returnFocusTo = null;

    function drawerIsOpen() {
      return navLinks.classList.contains("active");
    }

    // The nav is always the real navbar. Only the <=1023px presentation slides it
    // off-canvas, so "closed" must be derived from breakpoint AND open state —
    // otherwise a resize leaves a visible-but-inert (dead) navigation bar.
    function syncDrawerState() {
      const isDrawerLayout = window.innerWidth <= DESKTOP_BREAKPOINT;
      const inactive = isDrawerLayout && !drawerIsOpen();
      navLinks.inert = inactive;
      if (inactive) {
        navLinks.setAttribute("aria-hidden", "true");
      } else {
        navLinks.removeAttribute("aria-hidden");
      }
    }

    // Trap Tab inside the drawer while it is open. Returns a release function so
    // the listener can be detached again, instead of stacking handlers.
    function trapFocus(container) {
      function onKeydown(event) {
        if (event.key !== "Tab" || !drawerIsOpen()) return;
        const focusable = Array.prototype.filter.call(
          container.querySelectorAll(FOCUSABLE),
          function (el) {
            return el.offsetParent !== null || el.getClientRects().length > 0;
          },
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (
          event.shiftKey &&
          (active === first || !container.contains(active))
        ) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          (active === last || !container.contains(active))
        ) {
          event.preventDefault();
          first.focus();
        }
      }
      document.addEventListener("keydown", onKeydown, true);
      return function releaseFocus() {
        document.removeEventListener("keydown", onKeydown, true);
      };
    }

    var releaseTrap = null;

    function openMobileMenu() {
      scrollPosition = window.pageYOffset;
      returnFocusTo = document.activeElement;
      // Mount first, then force a reflow: without it the browser merges the
      // display change and the transform change into one frame and the drawer
      // snaps in instead of sliding.
      navLinks.classList.add("mounted");
      void navLinks.offsetWidth;
      navLinks.classList.add("active");
      navToggle.classList.add("active");
      navToggle.setAttribute("aria-expanded", "true");
      syncDrawerState();
      if (navOverlay) navOverlay.classList.add("active");
      document.body.classList.add("nav-open");
      releaseTrap = trapFocus(navLinks);
    }

    // Registered once at setup: a close whose transition never ends (reduced
    // motion) used to leave a fresh listener attached on every cycle.
    navLinks.addEventListener("transitionend", function (event) {
      if (event.target !== navLinks || event.propertyName !== "transform")
        return;
      if (!drawerIsOpen()) navLinks.classList.remove("mounted");
    });

    function closeMobileMenu() {
      if (!drawerIsOpen()) return;
      navLinks.classList.remove("active");
      navToggle.classList.remove("active");
      navToggle.setAttribute("aria-expanded", "false");
      // Unmount after the slide-out finishes. The timeout is the fallback for
      // reduced motion (no transition => no transitionend) and for a close
      // that never had an open transition to end.
      setTimeout(function () {
        if (!drawerIsOpen()) navLinks.classList.remove("mounted");
      }, 550);
      if (navOverlay) navOverlay.classList.remove("active");
      document.body.classList.remove("nav-open");
      if (releaseTrap) {
        releaseTrap();
        releaseTrap = null;
      }
      syncDrawerState();
      if (scrollPosition) {
        window.scrollTo(0, scrollPosition);
        scrollPosition = 0;
      }
      if (returnFocusTo) {
        returnFocusTo.focus();
        returnFocusTo = null;
      }
    }

    navToggle.addEventListener("click", function () {
      var isExpanded = navToggle.getAttribute("aria-expanded") === "true";
      if (!isExpanded) openMobileMenu();
      else closeMobileMenu();
    });

    var navLinkItems = navLinks.querySelectorAll("a:not(.dropdown-toggle)");
    navLinkItems.forEach(function (link) {
      link.addEventListener("click", function () {
        if (window.innerWidth < 1024) closeMobileMenu();
      });
    });

    if (navOverlay) {
      navOverlay.addEventListener("click", closeMobileMenu);
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && navLinks.classList.contains("active")) {
        closeMobileMenu();
      }
    });

    // Matches the CSS drawer breakpoint (1023px), not an older 768px value, so the
    // drawer never stays "closed but off-screen" in the 768-1023px gap.
    window.addEventListener("resize", function () {
      if (window.innerWidth > DESKTOP_BREAKPOINT && drawerIsOpen()) {
        closeMobileMenu();
      }
      syncDrawerState();
    });
    syncDrawerState();

    var navClose = document.querySelector(".navbar-close");
    if (navClose) {
      navClose.addEventListener("click", closeMobileMenu);
    }

    var dropdownToggles = document.querySelectorAll(".dropdown-toggle");

    function closeDropdown(toggle) {
      var dropdown = toggle.closest(".nav-dropdown");
      if (!dropdown) return;
      toggle.setAttribute("aria-expanded", "false");
      var menu = dropdown.querySelector(".dropdown-menu");
      if (menu) menu.classList.remove("show");
    }

    dropdownToggles.forEach(function (toggle) {
      var dropdown = toggle.closest(".nav-dropdown");
      var menu = dropdown.querySelector(".dropdown-menu");
      if (!menu) return;

      toggle.addEventListener("click", function (e) {
        e.preventDefault();
        var isExpanded = toggle.getAttribute("aria-expanded") === "true";
        dropdownToggles.forEach(function (other) {
          if (other !== toggle) closeDropdown(other);
        });
        toggle.setAttribute("aria-expanded", isExpanded ? "false" : "true");
        menu.classList.toggle("show", !isExpanded);
      });

      var dropdownLinks = menu.querySelectorAll("a");
      dropdownLinks.forEach(function (link) {
        link.addEventListener("click", function () {
          if (window.innerWidth < 1024) {
            closeMobileMenu();
          }
        });
      });
    });

    // One pair of document listeners for every dropdown, not one pair per
    // dropdown; they used to stack every time a toggle was initialised.
    document.addEventListener("click", function (e) {
      dropdownToggles.forEach(function (toggle) {
        var dropdown = toggle.closest(".nav-dropdown");
        if (!dropdown || !dropdown.contains(e.target)) closeDropdown(toggle);
      });
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      dropdownToggles.forEach(function (toggle) {
        if (toggle.getAttribute("aria-expanded") === "true") {
          closeDropdown(toggle);
          toggle.focus();
        }
      });
    });

    if (navToggle) {
      navToggle.addEventListener("click", function () {
        dropdownToggles.forEach(closeDropdown);
      });
    }
  }

  var progressBars = document.querySelectorAll(".progress-bar[data-width]");
  if (progressBars.length > 0) {
    function animateBar(bar) {
      var targetWidth = bar.getAttribute("data-width");
      var delay = bar.getAttribute("data-animation-delay") || "0s";
      var span = bar.querySelector("span");
      if (span && targetWidth) {
        span.style.setProperty("--animation-delay", delay);
        bar.classList.add("animate");
        requestAnimationFrame(function () {
          span.style.width = targetWidth + "%";
        });
      }
    }
    if ("IntersectionObserver" in window) {
      var obs = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (
              entry.isIntersecting &&
              !entry.target.classList.contains("animate")
            ) {
              animateBar(entry.target);
              obs.unobserve(entry.target);
            }
          });
        },
        { root: null, rootMargin: "0px 0px -10% 0px", threshold: 0.1 },
      );
      progressBars.forEach(function (bar) {
        obs.observe(bar);
      });
    } else {
      progressBars.forEach(animateBar);
    }
  }

  var timeline = document.querySelector(".timeline");
  if (timeline) {
    function animateTimeline() {
      timeline.classList.add("animate");
    }
    if ("IntersectionObserver" in window) {
      var tobs = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (
              entry.isIntersecting &&
              !entry.target.classList.contains("animate")
            ) {
              animateTimeline();
              tobs.unobserve(entry.target);
            }
          });
        },
        { root: null, rootMargin: "0px 0px -10% 0px", threshold: 0.1 },
      );
      tobs.observe(timeline);
    } else {
      animateTimeline();
    }
  }

  // Every scroll reveal on the site (timeline, achievement list, contact cards)
  // hides its pre-state behind .js-animate. Set it once, up front and
  // unconditionally: a blocked or failed script must leave content visible, and
  // one missing selector must never be able to blank a section.
  document.documentElement.classList.add("js-animate");

  // The career timeline is the page's one orchestrated entrance. The achievement
  // list and contact cards are static content — three separate scroll reveals
  // meant the page never settled.
});

// Delegated so the copy button needs no inline handler (CSP-friendly).
document.addEventListener("click", function (event) {
  var button = event.target.closest(".code-copy");
  if (button) copyCode(button);
});

function copyCode(button) {
  var codeBlock = button.closest(".code-block");
  if (!codeBlock) return;
  var code = codeBlock.querySelector("code");
  if (!code) return;
  var text = code.textContent;
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(function () {
      showCopySuccess(button);
    });
  } else {
    fallbackCopy(text, button);
  }
}

function fallbackCopy(text, button) {
  var ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.left = "-999999px";
  ta.style.top = "-999999px";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    document.execCommand("copy");
    showCopySuccess(button);
  } catch (e) {
    /* ignore */ void e;
  }
  document.body.removeChild(ta);
}

function showCopySuccess(button) {
  var original = button.innerHTML;
  button.innerHTML = '<i class="ph ph-check"></i>';
  button.classList.add("copy-success");
  setTimeout(function () {
    button.innerHTML = original;
    button.classList.remove("copy-success");
  }, 2000);
}

(function () {
  var backToTopButton = document.getElementById("back-to-top");
  if (!backToTopButton) return;

  function toggle() {
    if (window.scrollY > 300) {
      backToTopButton.classList.add("visible");
      backToTopButton.setAttribute("aria-hidden", "false");
      backToTopButton.setAttribute("tabindex", "0");
    } else {
      backToTopButton.classList.remove("visible");
      backToTopButton.setAttribute("aria-hidden", "true");
      backToTopButton.setAttribute("tabindex", "-1");
    }
  }
  toggle();
  window.addEventListener("scroll", toggle, { passive: true });

  backToTopButton.addEventListener("click", function () {
    // CSS already forces scroll-behavior:auto under reduced motion, but an
    // explicit behavior:"smooth" here would override it.
    var prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  });
})();
