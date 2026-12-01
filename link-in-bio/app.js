/**
 * Renders Srashti's link-in-bio page from window.BIO_CONFIG (content.js)
 * and sets up smooth scroll-reveal animations and subtle parallax.
 */

(function () {
  const config = window.BIO_CONFIG;
  if (!config) return;

  const ACCENT_MAP = {
    blush: "var(--pastel-blush)",
    lavender: "var(--pastel-lavender)",
    sage: "var(--pastel-sage)",
    peach: "var(--pastel-peach)",
    butter: "var(--pastel-butter)",
  };

  const ICONS = {
    sparkles: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`,
    globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a14 14 0 0 0 0 18 14 14 0 0 0 0-18Z"/></svg>`,
    book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>`,
    camera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/></svg>`,
    music: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`,
    bag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
    play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>`,
    arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>`,
    share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>`,
  };

  const SOCIAL_ICONS = {
    instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>`,
    pinterest: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 20l4-9"/><path d="M10.7 14c.437 1.263 1.43 2 2.55 2c2.071 0 3.75-1.554 3.75-4a5 5 0 1 0-9.7 1.7"/></svg>`,
    youtube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3v6Z"/></svg>`,
    spotify: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14.5c2.5-1 5.5-1 8 .5"/><path d="M7 11.5c3-1.2 7-1 10 .8"/><path d="M6.5 8.5c3.5-1.3 8.5-1 11.5 1"/></svg>`,
    linkedin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>`,
    tiktok: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>`,
    x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l16 16"/><path d="M20 4L4 20"/></svg>`,
    github: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>`,
  };

  function applyTheme(theme) {
    if (!theme) return;
    const root = document.documentElement;
    const vars = {
      "--bg": theme.pageBackground,
      "--surface": theme.surface,
      "--surface-muted": theme.surfaceMuted,
      "--ink-primary": theme.inkPrimary,
      "--ink-secondary": theme.inkSecondary,
      "--border-soft": theme.borderSoft,
      "--pastel-blush": theme.pastels?.blush,
      "--pastel-lavender": theme.pastels?.lavender,
      "--pastel-sage": theme.pastels?.sage,
      "--pastel-peach": theme.pastels?.peach,
      "--pastel-butter": theme.pastels?.butter,
    };
    Object.entries(vars).forEach(([key, val]) => {
      if (val) root.style.setProperty(key, val);
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getAccent(name) {
    return ACCENT_MAP[name] || ACCENT_MAP.lavender;
  }

  function renderProfile() {
    const p = config.profile || {};
    document.title = `${p.name || "Srashti"} — Links`;

    const avatarWrap = document.getElementById("avatarWrap");
    if (p.avatarUrl) {
      avatarWrap.innerHTML = `<img class="profile__avatar" src="${escapeHtml(p.avatarUrl)}" alt="${escapeHtml(p.name)}" />`;
    } else {
      const initial = p.monogram || (p.name ? p.name.charAt(0) : "S");
      avatarWrap.innerHTML = `<div class="profile__monogram" aria-hidden="true">${escapeHtml(initial)}</div>`;
    }

    const statusPill = document.getElementById("statusPill");
    if (p.statusPill) {
      statusPill.innerHTML = `<span class="profile__status-dot" aria-hidden="true"></span><span>${escapeHtml(p.statusPill)}</span>`;
    } else {
      statusPill.style.display = "none";
    }

    document.getElementById("profileName").textContent = p.name || "Srashti";
    document.getElementById("profileHandle").textContent = p.handle || "";
    document.getElementById("profileLocation").textContent = p.location || "";
    document.getElementById("profileBio").textContent = p.bio || "";

    const socialsNav = document.getElementById("socialsNav");
    socialsNav.innerHTML = (config.socials || [])
      .map((s) => {
        const icon = SOCIAL_ICONS[s.platform] || ICONS.globe;
        return `<a class="social-btn" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(s.label)}">${icon}</a>`;
      })
      .join("");
  }

  function renderFeatured() {
    const mount = document.getElementById("featuredMount");
    const f = config.featured;
    if (!f || !f.enabled) {
      mount.remove();
      return;
    }

    mount.innerHTML = `
      <a
        class="featured-card reveal"
        data-reveal
        style="--accent-bg: ${getAccent(f.accent)}; --reveal-delay: 80ms;"
        href="${escapeHtml(f.url)}"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span class="featured-card__eyebrow">${escapeHtml(f.eyebrow)}</span>
        <h2 class="featured-card__title">${escapeHtml(f.title)}</h2>
        <p class="featured-card__desc">${escapeHtml(f.description)}</p>
        <span class="featured-card__cta">
          <span>${escapeHtml(f.ctaLabel)}</span>
          ${ICONS.arrow}
        </span>
      </a>
    `;
  }

  function renderSections() {
    const mount = document.getElementById("sectionsMount");
    mount.innerHTML = (config.sections || [])
      .map((section) => {
        const cards = (section.links || [])
          .map((link, idx) => {
            const icon = ICONS[link.icon] || ICONS.sparkles;
            const accent = getAccent(link.accent);
            const delay = Math.min(idx * 55, 220);
            const isMail = String(link.url || "").startsWith("mailto:");
            const targetAttrs = isMail ? "" : `target="_blank" rel="noopener noreferrer"`;

            return `
              <a
                class="link-card reveal"
                data-reveal
                style="--accent-bg: ${accent}; --reveal-delay: ${delay}ms;"
                href="${escapeHtml(link.url)}"
                ${targetAttrs}
              >
                <span class="link-card__icon" aria-hidden="true">${icon}</span>
                <span class="link-card__body">
                  <span class="link-card__heading">
                    <span class="link-card__title">${escapeHtml(link.title)}</span>
                    ${link.tag ? `<span class="link-card__tag">${escapeHtml(link.tag)}</span>` : ""}
                  </span>
                  ${link.subtitle ? `<span class="link-card__subtitle">${escapeHtml(link.subtitle)}</span>` : ""}
                </span>
                <span class="link-card__arrow" aria-hidden="true">${ICONS.arrow}</span>
              </a>
            `;
          })
          .join("");

        return `
          <section class="section">
            <h2 class="section__title reveal" data-reveal>${escapeHtml(section.title)}</h2>
            <div class="link-list">${cards}</div>
          </section>
        `;
      })
      .join("");
  }

  function renderFooter() {
    const mount = document.getElementById("footerMount");
    const f = config.footer || {};
    const name = config.profile?.name || "Srashti";

    mount.innerHTML = `
      <span class="footer__note">${escapeHtml(f.note || "Crafted with care")} · ${escapeHtml(name)}</span>
      ${
        f.showShareButton
          ? `<button type="button" class="footer__share" id="shareBtn">${ICONS.share}<span>${escapeHtml(f.shareLabel || "Share")}</span></button>`
          : ""
      }
    `;

    const shareBtn = document.getElementById("shareBtn");
    if (shareBtn) {
      shareBtn.addEventListener("click", async () => {
        const labelEl = shareBtn.querySelector("span");
        const original = labelEl.textContent;
        const shareData = {
          title: `${name} — Links`,
          text: config.profile?.bio || `Check out ${name}'s links`,
          url: window.location.href,
        };

        try {
          if (navigator.share) {
            await navigator.share(shareData);
          } else if (navigator.clipboard) {
            await navigator.clipboard.writeText(window.location.href);
            labelEl.textContent = f.copiedLabel || "Link copied!";
            setTimeout(() => {
              labelEl.textContent = original;
            }, 2000);
          }
        } catch (_) {
          // User cancelled share sheet
        }
      });
    }
  }

  function initScrollReveal() {
    const elements = document.querySelectorAll("[data-reveal]");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || !("IntersectionObserver" in window)) {
      elements.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -24px 0px" }
    );

    elements.forEach((el) => observer.observe(el));
  }

  function initScrollEffects() {
    const progressBar = document.getElementById("scrollProgress");
    const orbs = document.querySelectorAll("[data-parallax]");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let ticking = false;
    function update() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      if (progressBar) progressBar.style.width = `${pct}%`;

      if (!reducedMotion) {
        orbs.forEach((orb) => {
          const speed = parseFloat(orb.getAttribute("data-parallax") || "0");
          orb.style.transform = `translate3d(0, ${scrollTop * speed}px, 0)`;
        });
      }
      ticking = false;
    }

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          requestAnimationFrame(update);
          ticking = true;
        }
      },
      { passive: true }
    );
    update();
  }

  applyTheme(config.theme);
  renderProfile();
  renderFeatured();
  renderSections();
  renderFooter();
  initScrollReveal();
  initScrollEffects();
})();
