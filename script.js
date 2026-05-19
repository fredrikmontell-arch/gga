// =========================================================
// Header scroll state
// =========================================================
const header = document.getElementById('siteHeader');
const onScroll = () => {
  if (window.scrollY > 40) header.classList.add('scrolled');
  else header.classList.remove('scrolled');
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// =========================================================
// Mega menu (hover-intent + click + ESC)
// =========================================================
(() => {
  const trigger = document.getElementById('megaTrigger');
  const panel = document.getElementById('megaPanel');
  if (!trigger || !panel) return;

  let closeTimer = null;
  const CLOSE_DELAY = 220; // ms — lets cursor cross gap between trigger and panel

  const open = () => {
    clearTimeout(closeTimer);
    panel.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    panel.setAttribute('aria-hidden', 'false');
  };
  const close = () => {
    panel.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    panel.setAttribute('aria-hidden', 'true');
  };
  const scheduleClose = () => {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(close, CLOSE_DELAY);
  };

  // Hover behavior
  trigger.addEventListener('mouseenter', open);
  trigger.addEventListener('mouseleave', scheduleClose);
  panel.addEventListener('mouseenter', () => clearTimeout(closeTimer));
  panel.addEventListener('mouseleave', scheduleClose);

  // Click on trigger toggles (and prevents jump to #destinations on first click)
  trigger.addEventListener('click', (e) => {
    if (panel.classList.contains('is-open')) {
      // Allow second click to navigate
      close();
    } else {
      e.preventDefault();
      open();
    }
  });

  // ESC closes
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('is-open')) close();
  });

  // Click outside closes
  document.addEventListener('click', (e) => {
    if (!panel.classList.contains('is-open')) return;
    if (panel.contains(e.target) || trigger.contains(e.target)) return;
    close();
  });

  // Klick på vilken länk som helst inuti panelen ska stänga den
  // (annars stannar fixed-panelen kvar med pointer-events: auto
  //  och blockerar knappar längre ner på sidan)
  panel.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => close());
  });

  // Stäng även vid hash-byte (säkerhetsnät om en länk skulle leda
  // till en annan ankarpunkt och vi missar click-eventet)
  window.addEventListener('hashchange', () => {
    if (panel.classList.contains('is-open')) close();
  });

  // Country tab switching (hover + click)
  const countries = panel.querySelectorAll('.mega-country-list [data-country]');
  const lists = panel.querySelectorAll('[data-resort-list]');
  const setActive = (key) => {
    countries.forEach((c) => c.classList.toggle('is-active', c.dataset.country === key));
    lists.forEach((l) => l.classList.toggle('is-active', l.dataset.resortList === key));
  };
  countries.forEach((c) => {
    c.addEventListener('mouseenter', () => setActive(c.dataset.country));
    c.addEventListener('focusin',   () => setActive(c.dataset.country));
  });
})();

// =========================================================
// Mobile drawer
// =========================================================
const hamburger = document.getElementById('hamburger');
const drawer = document.getElementById('mobileDrawer');
const mdClose = document.getElementById('mdClose');

if (hamburger && drawer) {
  const setDrawer = (open) => {
    hamburger.classList.toggle('is-open', open);
    drawer.classList.toggle('is-open', open);
    hamburger.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-locked', open);
  };

  hamburger.addEventListener('click', () => setDrawer(!drawer.classList.contains('is-open')));
  mdClose?.addEventListener('click', () => setDrawer(false));

  drawer.querySelectorAll('a[href^="#"], a[href^="mailto:"], a[href^="tel:"]').forEach((a) => {
    a.addEventListener('click', () => setDrawer(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) setDrawer(false);
  });

  drawer.querySelectorAll('.md-acc-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
    });
  });
}

// =========================================================
// Reveal on scroll (IntersectionObserver)
// =========================================================
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      const el = entry.target;
      const delay = Number(el.dataset.revealDelay || 0);
      setTimeout(() => el.classList.add('in-view'), delay);
      revealObserver.unobserve(el);
    }
  });
}, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });

document.querySelectorAll('[data-reveal]').forEach((el) => revealObserver.observe(el));

// Special: hero title char-stagger trigger (fires immediately on load)
window.addEventListener('load', () => {
  const heroTitle = document.querySelector('.hero-title');
  if (heroTitle) {
    requestAnimationFrame(() => heroTitle.classList.add('in-view'));
  }
});

// =========================================================
// Carousels
// =========================================================
document.querySelectorAll('[data-carousel]').forEach((root) => {
  const track = root.querySelector('[data-track]');
  const cards = Array.from(track.children);
  const prev = root.querySelector('.prev');
  const next = root.querySelector('.next');
  const dotsHost = root.parentElement.querySelector('[data-dots]') || root.querySelector('[data-dots]');
  const visible = Number(root.dataset.visible || 3);

  let index = 0;
  const maxIndex = Math.max(0, cards.length - visible);

  const update = () => {
    const cardWidth = cards[0].getBoundingClientRect().width;
    const gap = parseFloat(getComputedStyle(track).gap) || 0;
    track.style.transform = `translateX(-${index * (cardWidth + gap)}px)`;
    if (dotsHost) {
      Array.from(dotsHost.children).forEach((d, i) => {
        d.classList.toggle('is-active', i === index);
      });
    }
  };

  if (dotsHost) {
    for (let i = 0; i <= maxIndex; i++) {
      const b = document.createElement('button');
      b.setAttribute('aria-label', `Gå till slide ${i + 1}`);
      b.addEventListener('click', () => { index = i; update(); });
      dotsHost.appendChild(b);
    }
  }

  prev?.addEventListener('click', () => {
    index = (index - 1 + (maxIndex + 1)) % (maxIndex + 1);
    update();
  });
  next?.addEventListener('click', () => {
    index = (index + 1) % (maxIndex + 1);
    update();
  });

  // Touch swipe
  let startX = 0;
  let isDragging = false;
  track.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; isDragging = true; }, { passive: true });
  track.addEventListener('touchend', (e) => {
    if (!isDragging) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) {
      if (dx < 0) index = Math.min(maxIndex, index + 1);
      else index = Math.max(0, index - 1);
      update();
    }
    isDragging = false;
  }, { passive: true });

  window.addEventListener('resize', update);
  update();

  // Auto-rotation (data-autoplay="ms"). Skipped if reduced-motion is preferred.
  const autoplayMs = Number(root.dataset.autoplay || 0);
  if (autoplayMs > 0 && maxIndex > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let timer = setInterval(() => {
      index = (index + 1) % (maxIndex + 1);
      update();
    }, autoplayMs);
    // Pause on hover
    root.addEventListener('mouseenter', () => { clearInterval(timer); timer = null; });
    root.addEventListener('mouseleave', () => {
      if (!timer) timer = setInterval(() => {
        index = (index + 1) % (maxIndex + 1);
        update();
      }, autoplayMs);
    });
  }
});

// =========================================================
// Footer year
// =========================================================
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// =========================================================
// Subtle parallax on hero & tagline background images
// =========================================================
const parallaxTargets = [
  { el: document.querySelector('.hero-bg img'), factor: 0.25 },
  { el: document.querySelector('.tagline-bg img'), factor: 0.18 }
].filter((t) => t.el);

if (parallaxTargets.length) {
  let ticking = false;
  const onParallax = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      parallaxTargets.forEach(({ el, factor }) => {
        const rect = el.parentElement.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight) {
          ticking = false; return;
        }
        const offset = (rect.top + rect.height / 2 - window.innerHeight / 2) * -factor;
        // Combine with kenburns by setting parent translate via a CSS var
        el.style.setProperty('--parallax', `${offset}px`);
        el.style.transform = `translateY(var(--parallax)) scale(1.05)`;
      });
      ticking = false;
    });
  };
  // Only enable parallax if no reduced-motion preference
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Disable kenburns animation when parallax is active (parallax sets transform)
    parallaxTargets.forEach(({ el }) => { el.style.animation = 'none'; });
    window.addEventListener('scroll', onParallax, { passive: true });
    onParallax();
  }
}

// =========================================================
// Säkerhetsnät för rena placeholder-länkar (href="#"):
//   • Ta bort href helt så browsern inte visar "/#" i statusbar
//     när muspekaren råkar hovra över dem (t.ex. via hidden
//     mega-panel som ligger fixed över hero-arean).
//   • Behåll keyboard-tillgänglighet via role + tabindex.
//   • preventDefault på klick + stäng eventuellt öppna paneler.
// =========================================================
document.querySelectorAll('a[href="#"]').forEach((a) => {
  a.removeAttribute('href');
  if (!a.hasAttribute('role'))     a.setAttribute('role', 'button');
  if (!a.hasAttribute('tabindex')) a.setAttribute('tabindex', '0');
  const handle = (e) => {
    e.preventDefault();
    document.getElementById('megaPanel')?.classList.remove('is-open');
    const drw = document.getElementById('mobileDrawer');
    if (drw?.classList.contains('is-open')) {
      drw.classList.remove('is-open');
      document.getElementById('hamburger')?.classList.remove('is-open');
      document.body.classList.remove('menu-locked');
    }
  };
  a.addEventListener('click', handle);
  /* Aktivera även med Enter/Space för keyboard-användare */
  a.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handle(e); }
  });
});
