/*
  CHARDHO GO+ - Scene Effects & Smooth Animations
*/

(() => {
  "use strict";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const reduceToggle = document.getElementById("reduceMotionToggle");
  if (reduceToggle) {
    reduceToggle.checked = reduceMotion;
    reduceToggle.addEventListener("change", () => {
      root.dataset.motion = reduceToggle.checked ? "reduced" : "";
    });
  }

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -80px 0px" });

  function initReveals() {
    const selectors = [
      ".section h2", ".section-intro", ".service", ".steps li",
      ".why-grid article", ".safety-card", ".contact-list li",
      ".contact-form", ".auth-card", ".auth-story", ".fare-card",
      ".vehicle-option", ".booking-form"
    ];
    document.querySelectorAll(selectors.join(",")).forEach((el) => {
      el.classList.add("reveal");
      revealObserver.observe(el);
    });
  }

  function initTiltCards() {
    const cards = document.querySelectorAll(".service, .safety-card, .auth-card, .vehicle-card");
    cards.forEach((card) => {
      card.addEventListener("mousemove", (event) => {
        if (reduceMotion) return;
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        const rx = ((y - cy) / cy) * -5;
        const ry = ((x - cx) / cx) * 5;
        card.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(1.02, 1.02, 1.02)`;
      });
      card.addEventListener("mouseleave", () => { card.style.transform = ""; });
      card.addEventListener("mouseenter", () => { card.style.transition = "transform 0.1s ease-out"; });
    });
  }

  function initParallax() {
    const layers = document.querySelectorAll("[data-parallax]");
    if (!layers.length || reduceMotion) return;
    window.addEventListener("mousemove", (event) => {
      const x = (window.innerWidth - event.clientX * 2) / 100;
      const y = (window.innerHeight - event.clientY * 2) / 100;
      layers.forEach((layer) => {
        const depth = layer.dataset.parallax || 1;
        layer.style.transform = `translate(${x * depth}px, ${y * depth}px)`;
      });
    });
  }

  function initHeroStagger() {
    const heroCopy = document.querySelector(".hero-copy");
    if (!heroCopy) return;
    const children = heroCopy.children;
    children.forEach((child, index) => {
      child.style.opacity = "0";
      child.style.transform = "translateY(20px)";
      child.style.transition = `all 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${index * 0.12}s`;
    });
    setTimeout(() => {
      children.forEach((child) => {
        child.style.opacity = "1";
        child.style.transform = "translateY(0)";
      });
    }, 100);
  }

  function initFloating() {
    const floaters = document.querySelectorAll("[data-float]");
    if (!floaters.length || reduceMotion) return;
    const start = Date.now();
    function animate() {
      const t = (Date.now() - start) / 1000;
      floaters.forEach((floater) => {
        const speed = parseFloat(floater.dataset.floatSpeed || "1");
        const range = parseFloat(floater.dataset.floatRange || "10");
        const y = Math.sin(t * speed) * range;
        floater.style.transform = `translateY(${y}px)`;
      });
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }

  function initSectionTitles() {
    const titles = document.querySelectorAll(".section h2, .auth-card-heading h2");
    titles.forEach((title) => {
      title.style.position = "relative";
      title.style.display = "inline-block";
      const accent = document.createElement("span");
      accent.className = "title-accent";
      accent.style.cssText = "position:absolute;left:0;bottom:-8px;width:0;height:4px;background:var(--marigold);border-radius:2px;transition:width 0.6s cubic-bezier(0.22,1,0.36,1);";
      title.appendChild(accent);
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) accent.style.width = "100%";
        });
      }, { threshold: 0.5 });
      observer.observe(title);
    });
  }

  function initButtonRipple() {
    document.querySelectorAll(".btn, .auth-submit").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        const rect = btn.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const ripple = document.createElement("span");
        ripple.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:0;height:0;border-radius:50%;background:rgba(255,255,255,0.4);transform:translate(-50%,-50%);animation:ripple 0.6s ease-out;pointer-events:none;z-index:10;`;
        btn.style.position = "relative";
        btn.style.overflow = "hidden";
        btn.appendChild(ripple);
        setTimeout(() => ripple.remove(), 600);
      });
    });
  }

  function initNavbarScroll() {
    const header = document.querySelector(".site-header");
    if (!header) return;
    let ticking = false;
    window.addEventListener("scroll", () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (window.scrollY > 20) header.classList.add("is-scrolled");
          else header.classList.remove("is-scrolled");
          ticking = false;
        });
        ticking = true;
      }
    });
  }

  function initMobileMenu() {
    const toggle = document.getElementById("navToggle");
    const menu = document.getElementById("navMenu");
    if (!toggle || !menu) return;
    toggle.addEventListener("click", () => {
      const isOpen = menu.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
      document.body.style.overflow = isOpen ? "hidden" : "";
    });
    menu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        menu.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        document.body.style.overflow = "";
      });
    });
  }

  function init() {
    initReveals();
    initTiltCards();
    initParallax();
    initHeroStagger();
    initFloating();
    initSectionTitles();
    initButtonRipple();
    initNavbarScroll();
    initMobileMenu();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.CHARDHO_SCENE = { revealObserver, initReveals };
})();