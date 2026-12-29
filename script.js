(function () {
  "use strict";

  const data = window.SITE_DATA;
  if (!data) return;

  const pad2 = (n) => String(n).padStart(2, "0");

  const STAR_SVG =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.9 8.6L22 9.3L16.6 14L18.2 21L12 17.3L5.8 21L7.4 14L2 9.3L9.1 8.6L12 2Z"/></svg>';

  const stripEmojis = (str) =>
    String(str || "")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
      .replace(/[·•]/g, "/")
      .replace(/\s+/g, " ")
      .trim();

  const escapeHtml = (str) =>
    String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  function getByPath(obj, path) {
    return path.split(".").reduce((acc, key) => (acc ? acc[key] : undefined), obj);
  }

  function applyRiseDelays() {
    document.querySelectorAll(".rise[data-delay]").forEach((el) => {
      el.style.setProperty("--d", `${el.dataset.delay}ms`);
    });
  }

  function hydrateBindings() {
    document.querySelectorAll("[data-bind]").forEach((el) => {
      const value = getByPath(data, el.dataset.bind);
      if (typeof value === "string" || typeof value === "number") {
        el.textContent = value;
      }
    });

    const telHref = `tel:${data.business.phoneRaw}`;
    ["header-phone", "mobile-phone", "mobile-call-btn", "footer-phone"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute("href", telHref);
    });

    const tel2 = document.getElementById("footer-phone-2");
    if (tel2 && data.business.phoneSecondRaw) {
      tel2.setAttribute("href", `tel:${data.business.phoneSecondRaw}`);
    }

    ["reviews-rating-badge", "reviews-yandex-btn", "link-ymaps"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && data.business.yandexMapsUrl) el.setAttribute("href", data.business.yandexMapsUrl);
    });

    ["reviews-2gis-btn", "link-2gis"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && data.business.twoGisUrl) el.setAttribute("href", data.business.twoGisUrl);
    });

    ["link-telegram", "tg-channel-btn"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && data.business.socials.telegram) el.setAttribute("href", data.business.socials.telegram);
    });

    const vkEl = document.getElementById("link-vk");
    if (vkEl && data.business.socials.vk) vkEl.setAttribute("href", data.business.socials.vk);

    const heroImg = document.getElementById("hero-bg-image");
    if (heroImg && data.hero.image) heroImg.src = data.hero.image;

    const advGrid = document.getElementById("advantages-grid");
    if (advGrid && Array.isArray(data.advantages)) {
      advGrid.innerHTML = data.advantages
        .map(
          (adv, idx) => `
          <article class="adv-card rise" data-delay="${idx * 60}">
            <span class="adv-num">${escapeHtml(adv.num)}</span>
            <h3 class="adv-title">${escapeHtml(adv.title)}</h3>
            <p class="adv-text">${escapeHtml(adv.text)}</p>
          </article>
        `
        )
        .join("");
    }

    const yearEl = document.getElementById("current-year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

  function initServicesScrolly() {
    const items = data.servicesScrolly || [];
    if (!items.length) return;

    const totalStr = pad2(items.length);
    document.documentElement.style.setProperty("--catalog-steps", String(items.length));

    const totalEl = document.getElementById("catalog-total");
    const mobileTotalEl = document.getElementById("mobile-catalog-total");
    if (totalEl) totalEl.textContent = totalStr;
    if (mobileTotalEl) mobileTotalEl.textContent = totalStr;

    const panelsEl = document.getElementById("catalog-panels");
    const stageEl = document.getElementById("catalog-stage");
    const dotsEl = document.getElementById("catalog-step-dots");

    if (panelsEl && stageEl && dotsEl) {
      panelsEl.innerHTML = items
        .map(
          (item, i) => `
          <article class="catalog-panel ${i === 0 ? "is-active" : ""}" data-index="${i}">
            <span class="micro-label">${escapeHtml(item.category)}</span>
            <h3 class="catalog-title">${escapeHtml(item.title)}</h3>
            <p class="catalog-desc">${escapeHtml(item.description)}</p>
            <div class="catalog-specs">
              ${item.specs
                .map(
                  (spec) => `
                  <div class="spec-chip">
                    <span class="spec-chip-label">${escapeHtml(spec.label)}</span>
                    <span class="spec-chip-value">${escapeHtml(spec.value)}</span>
                  </div>
                `
                )
                .join("")}
            </div>
            <ul class="catalog-highlights">
              ${item.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
            </ul>
            <div class="catalog-price-row">
              <div>
                <span class="catalog-price">${escapeHtml(item.price)}</span>
                <span class="catalog-price-note">${escapeHtml(item.priceNote)}</span>
              </div>
              <button
                type="button"
                class="btn btn-solid"
                data-open-modal="${escapeHtml(item.title)}"
              >
                <span class="btn__fill"></span>
                <span class="btn__label">${escapeHtml(item.ctaText)}</span>
              </button>
            </div>
          </article>
        `
        )
        .join("");

      stageEl.innerHTML = items
        .map(
          (item, i) => `
          <div class="catalog-visual ${i === 0 ? "is-active" : ""}" data-index="${i}">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="${i === 0 ? "eager" : "lazy"}" />
            ${
              item.imageBadge
                ? `<div class="catalog-visual-badge"><span>${escapeHtml(item.imageBadge)}</span></div>`
                : ""
            }
          </div>
        `
        )
        .join("");

      dotsEl.innerHTML = items
        .map(
          (_, i) => `
          <button
            type="button"
            class="step-dot ${i === 0 ? "is-active" : ""}"
            role="tab"
            aria-selected="${i === 0 ? "true" : "false"}"
            aria-label="Направление ${i + 1}"
            data-step-index="${i}"
          >
            ${pad2(i + 1)}
          </button>
        `
        )
        .join("");
    }

    const scrollyEl = document.getElementById("catalog-scrolly");
    const currentEl = document.getElementById("catalog-current");
    const progressFill = document.getElementById("catalog-progress-fill");
    const panels = Array.from(document.querySelectorAll(".catalog-panel"));
    const visuals = Array.from(document.querySelectorAll(".catalog-visual"));
    const stepDots = Array.from(document.querySelectorAll(".step-dot"));

    let activeIndex = 0;
    let ticking = false;

    function setDesktopStep(index) {
      if (index === activeIndex) return;
      activeIndex = index;

      panels.forEach((panel, i) => {
        panel.classList.toggle("is-active", i === index);
        panel.classList.toggle("is-prev", i < index);
      });

      visuals.forEach((visual, i) => {
        visual.classList.toggle("is-active", i === index);
      });

      stepDots.forEach((dot, i) => {
        dot.classList.toggle("is-active", i === index);
        dot.setAttribute("aria-selected", i === index ? "true" : "false");
      });

      if (currentEl) currentEl.textContent = pad2(index + 1);
    }

    function updateScrolly() {
      ticking = false;
      if (!scrollyEl || window.innerWidth <= 960) return;

      const rect = scrollyEl.getBoundingClientRect();
      const scrollableDistance = scrollyEl.offsetHeight - window.innerHeight;
      if (scrollableDistance <= 0) return;

      const scrolled = Math.min(Math.max(-rect.top, 0), scrollableDistance);
      const progress = scrolled / scrollableDistance;

      if (progressFill) {
        const minPct = 100 / items.length;
        const pct = minPct + progress * (100 - minPct);
        progressFill.style.width = `${pct.toFixed(2)}%`;
      }

      const nextIndex = Math.min(items.length - 1, Math.floor(progress * items.length));
      setDesktopStep(nextIndex);
    }

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          window.requestAnimationFrame(updateScrolly);
          ticking = true;
        }
      },
      { passive: true }
    );
    window.addEventListener("resize", updateScrolly);
    updateScrolly();

    stepDots.forEach((dot) => {
      dot.addEventListener("click", () => {
        const targetIndex = Number(dot.dataset.stepIndex);
        if (!scrollyEl) return;
        const scrollyTop = scrollyEl.getBoundingClientRect().top + window.scrollY;
        const scrollableDistance = scrollyEl.offsetHeight - window.innerHeight;
        const targetProgress = items.length > 1 ? (targetIndex + 0.12) / items.length : 0;
        const targetY = scrollyTop + scrollableDistance * Math.min(targetProgress, 0.99);
        window.scrollTo({ top: targetY, behavior: "smooth" });
      });
    });

    const mobileTrack = document.getElementById("catalog-mobile-track");
    const mobileDotsWrap = document.getElementById("catalog-mobile-dots");
    const mobileCurrentEl = document.getElementById("mobile-catalog-current");
    const mobilePrev = document.getElementById("mobile-prev");
    const mobileNext = document.getElementById("mobile-next");

    if (mobileTrack && mobileDotsWrap) {
      mobileTrack.innerHTML = items
        .map(
          (item) => `
          <article class="mobile-catalog-card">
            <div class="mobile-card-media">
              <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />
              ${
                item.imageBadge
                  ? `<div class="catalog-visual-badge"><span>${escapeHtml(item.imageBadge)}</span></div>`
                  : ""
              }
            </div>
            <div class="mobile-card-body">
              <span class="micro-label">${escapeHtml(item.category)}</span>
              <h3 class="catalog-title">${escapeHtml(item.title)}</h3>
              <p class="catalog-desc">${escapeHtml(item.description)}</p>
              <div class="catalog-price-row">
                <div>
                  <span class="catalog-price">${escapeHtml(item.price)}</span>
                  <span class="catalog-price-note">${escapeHtml(item.priceNote)}</span>
                </div>
                <button
                  type="button"
                  class="btn btn-solid btn-full"
                  data-open-modal="${escapeHtml(item.title)}"
                >
                  <span class="btn__fill"></span>
                  <span class="btn__label">${escapeHtml(item.ctaText)}</span>
                </button>
              </div>
            </div>
          </article>
        `
        )
        .join("");

      mobileDotsWrap.innerHTML = items
        .map(
          (_, i) =>
            `<button type="button" class="mobile-dot ${i === 0 ? "is-active" : ""}" aria-label="Слайд ${i + 1}" data-mobile-idx="${i}"></button>`
        )
        .join("");

      const mobileDots = Array.from(mobileDotsWrap.querySelectorAll(".mobile-dot"));
      let mobileIdx = 0;

      const syncMobileUI = (idx) => {
        mobileIdx = idx;
        if (mobileCurrentEl) mobileCurrentEl.textContent = pad2(idx + 1);
        mobileDots.forEach((d, i) => d.classList.toggle("is-active", i === idx));
      };

      const scrollToMobileCard = (idx) => {
        const clamped = Math.max(0, Math.min(items.length - 1, idx));
        const card = mobileTrack.children[clamped];
        if (card) {
          card.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
          syncMobileUI(clamped);
        }
      };

      mobileTrack.addEventListener(
        "scroll",
        () => {
          const cardWidth = mobileTrack.firstElementChild
            ? mobileTrack.firstElementChild.getBoundingClientRect().width + 16
            : 1;
          const idx = Math.round(mobileTrack.scrollLeft / cardWidth);
          syncMobileUI(Math.max(0, Math.min(items.length - 1, idx)));
        },
        { passive: true }
      );

      mobileDots.forEach((dot) => {
        dot.addEventListener("click", () => scrollToMobileCard(Number(dot.dataset.mobileIdx)));
      });
      if (mobilePrev) mobilePrev.addEventListener("click", () => scrollToMobileCard(mobileIdx - 1));
      if (mobileNext) mobileNext.addEventListener("click", () => scrollToMobileCard(mobileIdx + 1));
    }
  }

  function getItemMedia(item) {
    if (Array.isArray(item.media) && item.media.length) return item.media;
    if (Array.isArray(item.photos) && item.photos.length) {
      return item.photos.map((src) => ({ type: "image", src }));
    }
    if (item.image) return [{ type: item.mediaType || "image", src: item.image }];
    return [];
  }

  function initTelegramCatalog() {
    const statusEl = document.getElementById("tg-sync-status");
    const promoEl = document.getElementById("tg-promo-banner");
    const tabsEl = document.getElementById("tg-category-tabs");
    const gridEl = document.getElementById("tg-products-grid");
    const searchEl = document.getElementById("tg-search-input");
    const sortEl = document.getElementById("tg-sort-select");
    const refreshBtn = document.getElementById("tg-refresh-btn");
    const moreWrap = document.getElementById("tg-more-wrap");
    const moreBtn = document.getElementById("tg-show-more-btn");
    const mobileNav = document.getElementById("tg-mobile-nav");
    const mobileCounter = document.getElementById("tg-mobile-counter");
    const mobilePrevBtn = document.getElementById("tg-carousel-prev");
    const mobileNextBtn = document.getElementById("tg-carousel-next");

    if (!gridEl || !tabsEl) return;

    const state = {
      allItems: [],
      categories: [],
      activeCategory: "Все",
      search: "",
      sort: "newest",
      visibleLimit: 9,
      cardIndices: {},
      mobileSlideIdx: 0,
    };

    const isMobileCarousel = () => window.innerWidth <= 640;

    async function fetchCatalog(forceRefresh) {
      if (statusEl) {
        statusEl.textContent = forceRefresh
          ? "Обновляем каталог из @Tula_Zona71..."
          : "Синхронизация с @Tula_Zona71...";
      }

      let payload = null;
      try {
        const res = await fetch(forceRefresh ? "/api/catalog/refresh" : "/api/catalog", {
          method: forceRefresh ? "POST" : "GET",
          cache: "no-store",
        });
        if (res.ok) payload = await res.json();
      } catch (_) {}

      if (!payload) {
        try {
          const fallbackRes = await fetch("data/catalog.json", { cache: "no-store" });
          if (fallbackRes.ok) payload = await fallbackRes.json();
        } catch (_) {}
      }

      if (!payload || !Array.isArray(payload.items)) {
        gridEl.innerHTML =
          '<div class="tg-empty">Не удалось загрузить каталог. Запустите сервер python server.py.</div>';
        return;
      }

      state.allItems = payload.items;
      state.categories = payload.categories || [];

      if (statusEl) {
        const updatedTime = payload.updatedAt
          ? new Date(payload.updatedAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
          : "";
        statusEl.textContent = `В наличии ${payload.totalInStock} товаров / @Tula_Zona71${updatedTime ? ` (${updatedTime})` : ""}`;
      }

      if (promoEl) {
        if (payload.promoBanner) {
          promoEl.textContent = stripEmojis(payload.promoBanner);
          promoEl.hidden = false;
        } else {
          promoEl.hidden = true;
        }
      }

      renderTabs();
      renderProducts();
    }

    function renderTabs() {
      const tabs = [{ name: "Все", count: state.allItems.length }, ...state.categories];
      tabsEl.innerHTML = tabs
        .map(
          (cat) => `
          <button
            type="button"
            class="tg-tab ${state.activeCategory === cat.name ? "is-active" : ""}"
            role="tab"
            aria-selected="${state.activeCategory === cat.name ? "true" : "false"}"
            data-cat="${escapeHtml(cat.name)}"
          >
            <span>${escapeHtml(cat.name)}</span>
            <span class="tg-tab-count">${cat.count}</span>
          </button>
        `
        )
        .join("");
    }

    function getFilteredItems() {
      let list = state.allItems.slice();

      if (state.activeCategory !== "Все") {
        list = list.filter((it) => it.category === state.activeCategory);
      }

      const q = state.search.trim().toLowerCase();
      if (q) {
        list = list.filter((it) => {
          const hay = `${it.title} ${it.category} ${it.description} ${(it.bullets || []).join(" ")}`.toLowerCase();
          return hay.includes(q);
        });
      }

      if (state.sort === "price-asc") {
        list.sort((a, b) => (a.priceNumeric || 9999999) - (b.priceNumeric || 9999999));
      } else if (state.sort === "price-desc") {
        list.sort((a, b) => (b.priceNumeric || 0) - (a.priceNumeric || 0));
      } else {
        list.sort((a, b) => b.id - a.id);
      }

      return list;
    }

    function renderPriceHtml(item) {
      if (item.channelPrice && item.price && item.channelPrice !== item.price) {
        return `
          <div class="tg-price-stack">
            <span class="tg-price-old">${escapeHtml(item.price)}</span>
            <span class="tg-price-main">${escapeHtml(item.channelPrice)}</span>
            <span class="tg-price-label">Для подписчиков TG</span>
          </div>
        `;
      }
      if (item.channelPrice || item.price) {
        return `
          <div class="tg-price-stack">
            <span class="tg-price-main">${escapeHtml(item.channelPrice || item.price)}</span>
            <span class="tg-price-label">В наличии в Туле</span>
          </div>
        `;
      }
      return `
        <div class="tg-price-stack">
          <span class="tg-price-main">По запросу</span>
          <span class="tg-price-label">В наличии в Туле</span>
        </div>
      `;
    }

    function renderCardMediaInner(entry, title) {
      if (entry.type === "video") {
        return `
          <video src="${escapeHtml(entry.src)}#t=0.4" muted playsinline loop preload="metadata"></video>
          <span class="tg-card-video-badge">Видео HD</span>
        `;
      }
      return `<img src="${escapeHtml(entry.src)}" alt="${escapeHtml(title)}" loading="lazy" />`;
    }

    function renderProducts() {
      const filtered = getFilteredItems();

      if (!filtered.length) {
        gridEl.innerHTML =
          '<div class="tg-empty">По вашему запросу ничего не найдено. Выберите другую категорию или очистите поиск.</div>';
        if (moreWrap) moreWrap.hidden = true;
        return;
      }

      const visible = isMobileCarousel() ? filtered : filtered.slice(0, state.visibleLimit);
      state.mobileSlideIdx = 0;
      if (gridEl) gridEl.scrollLeft = 0;
      if (mobileNav) mobileNav.hidden = filtered.length <= 1;
      if (mobileCounter) {
        mobileCounter.textContent = `${pad2(1)} / ${pad2(visible.length)}`;
      }
      gridEl.innerHTML = visible
        .map((item) => {
          const cleanTitle = stripEmojis(item.title);
          const bullets = (item.bullets || []).map(stripEmojis).filter(Boolean).slice(0, 3);
          const mediaList = getItemMedia(item);
          const curIdx = state.cardIndices[item.id] || 0;
          const activeMedia = mediaList[curIdx] || { type: "image", src: item.image };
          const hasMulti = mediaList.length > 1;

          return `
            <article class="tg-card" data-product-id="${item.id}">
              <div class="tg-card-media" data-open-product="${item.id}">
                <div class="tg-card-media-slot" data-slot-id="${item.id}">
                  ${renderCardMediaInner(activeMedia, cleanTitle)}
                </div>
                <span class="tg-card-cat">${escapeHtml(item.category)}</span>
                ${
                  hasMulti
                    ? `
                      <button type="button" class="media-arrow media-arrow-prev" data-card-nav="-1" data-item-id="${item.id}" aria-label="Предыдущее фото">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                          <path d="M15 18L9 12L15 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </button>
                      <button type="button" class="media-arrow media-arrow-next" data-card-nav="1" data-item-id="${item.id}" aria-label="Следующее фото">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                          <path d="M9 18L15 12L9 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                      </button>
                      <span class="media-counter-badge" data-counter-id="${item.id}">${curIdx + 1} / ${mediaList.length}</span>
                    `
                    : ""
                }
              </div>
              <div class="tg-card-body">
                <h3 class="tg-card-title" data-open-product="${item.id}">${escapeHtml(cleanTitle)}</h3>
                ${
                  bullets.length
                    ? `<ul class="tg-card-bullets">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
                    : `<p class="tg-card-bullets">${escapeHtml(stripEmojis(item.description || ""))}</p>`
                }
                <div class="tg-card-footer">
                  ${renderPriceHtml(item)}
                  <button
                    type="button"
                    class="btn btn-outline"
                    data-open-product="${item.id}"
                  >
                    <span class="btn__fill"></span>
                    <span class="btn__label">Открыть товар</span>
                  </button>
                </div>
              </div>
            </article>
          `;
        })
        .join("");

      if (moreWrap && moreBtn) {
        const remaining = filtered.length - visible.length;
        moreWrap.hidden = remaining <= 0;
        const lbl = moreBtn.querySelector(".btn__label");
        if (lbl) lbl.textContent = `Показать ещё (${remaining})`;
      }
    }

    gridEl.addEventListener("click", (e) => {
      const navBtn = e.target.closest("[data-card-nav]");
      if (!navBtn) return;
      e.stopPropagation();
      const id = Number(navBtn.dataset.itemId);
      const dir = Number(navBtn.dataset.cardNav);
      const item = state.allItems.find((x) => x.id === id);
      if (!item) return;

      const mediaList = getItemMedia(item);
      if (mediaList.length < 2) return;

      const cur = state.cardIndices[id] || 0;
      const next = (cur + dir + mediaList.length) % mediaList.length;
      state.cardIndices[id] = next;

      const slot = gridEl.querySelector(`[data-slot-id="${id}"]`);
      const counter = gridEl.querySelector(`[data-counter-id="${id}"]`);
      if (slot) slot.innerHTML = renderCardMediaInner(mediaList[next], stripEmojis(item.title));
      if (counter) counter.textContent = `${next + 1} / ${mediaList.length}`;
    });

    gridEl.addEventListener("mouseover", (e) => {
      const vid = e.target.closest(".tg-card-media")?.querySelector("video");
      if (vid && vid.paused) vid.play().catch(() => {});
    });

    gridEl.addEventListener("mouseout", (e) => {
      const media = e.target.closest(".tg-card-media");
      if (!media || media.contains(e.relatedTarget)) return;
      const vid = media.querySelector("video");
      if (vid && !vid.paused) vid.pause();
    });

    tabsEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".tg-tab");
      if (!btn) return;
      state.activeCategory = btn.dataset.cat;
      state.visibleLimit = 9;
      renderTabs();
      renderProducts();
    });

    if (searchEl) {
      searchEl.addEventListener("input", () => {
        state.search = searchEl.value;
        state.visibleLimit = 9;
        renderProducts();
      });
    }

    if (sortEl) {
      sortEl.addEventListener("change", () => {
        state.sort = sortEl.value;
        renderProducts();
      });
    }

    if (moreBtn) {
      moreBtn.addEventListener("click", () => {
        state.visibleLimit += 12;
        renderProducts();
      });
    }

    if (refreshBtn) {
      refreshBtn.addEventListener("click", async () => {
        refreshBtn.disabled = true;
        await fetchCatalog(true);
        refreshBtn.disabled = false;
      });
    }

    function scrollMobileCatalogTo(idx) {
      const cards = Array.from(gridEl.querySelectorAll(".tg-card"));
      if (!cards.length) return;
      const clamped = Math.max(0, Math.min(cards.length - 1, idx));
      state.mobileSlideIdx = clamped;
      const card = cards[clamped];
      if (card) {
        gridEl.scrollTo({
          left: card.offsetLeft - gridEl.offsetLeft,
          behavior: "smooth",
        });
      }
      if (mobileCounter) {
        mobileCounter.textContent = `${pad2(clamped + 1)} / ${pad2(cards.length)}`;
      }
    }

    if (mobilePrevBtn) {
      mobilePrevBtn.addEventListener("click", () => scrollMobileCatalogTo(state.mobileSlideIdx - 1));
    }
    if (mobileNextBtn) {
      mobileNextBtn.addEventListener("click", () => scrollMobileCatalogTo(state.mobileSlideIdx + 1));
    }

    gridEl.addEventListener(
      "scroll",
      () => {
        if (!isMobileCarousel()) return;
        const firstCard = gridEl.querySelector(".tg-card");
        if (!firstCard) return;
        const step = firstCard.getBoundingClientRect().width + 14;
        const total = gridEl.querySelectorAll(".tg-card").length;
        const idx = Math.max(0, Math.min(total - 1, Math.round(gridEl.scrollLeft / step)));
        state.mobileSlideIdx = idx;
        if (mobileCounter) {
          mobileCounter.textContent = `${pad2(idx + 1)} / ${pad2(total)}`;
        }
      },
      { passive: true }
    );

    let lastMobileMode = isMobileCarousel();
    window.addEventListener("resize", () => {
      const nowMobile = isMobileCarousel();
      if (nowMobile !== lastMobileMode) {
        lastMobileMode = nowMobile;
        renderProducts();
      }
    });

    const productModal = document.getElementById("product-modal");
    const pmMainPhoto = document.getElementById("pm-main-photo");
    const pmMainVideo = document.getElementById("pm-main-video");
    const pmPrevBtn = document.getElementById("pm-prev-btn");
    const pmNextBtn = document.getElementById("pm-next-btn");
    const pmCounterBadge = document.getElementById("pm-counter-badge");
    const pmThumbs = document.getElementById("pm-thumbs");
    const pmCategory = document.getElementById("pm-category");
    const pmTitle = document.getElementById("pm-title");
    const pmPrices = document.getElementById("pm-prices");
    const pmBullets = document.getElementById("pm-bullets");
    const pmDesc = document.getElementById("pm-desc");
    const pmBookBtn = document.getElementById("pm-book-btn");
    const pmTgLink = document.getElementById("pm-tg-link");
    const pmStage = document.getElementById("pm-media-stage");

    let modalMedia = [];
    let modalIdx = 0;
    let modalTitle = "";

    function renderModalMedia(idx) {
      if (!modalMedia.length) return;
      modalIdx = (idx + modalMedia.length) % modalMedia.length;
      const entry = modalMedia[modalIdx];

      if (pmMainVideo) {
        pmMainVideo.pause();
        pmMainVideo.hidden = true;
      }
      if (pmMainPhoto) pmMainPhoto.hidden = true;

      if (entry.type === "video" && pmMainVideo) {
        pmMainVideo.src = entry.src;
        pmMainVideo.hidden = false;
        pmMainVideo.play().catch(() => {});
      } else if (pmMainPhoto) {
        pmMainPhoto.src = entry.src;
        pmMainPhoto.alt = modalTitle;
        pmMainPhoto.hidden = false;
      }

      const hasMulti = modalMedia.length > 1;
      if (pmPrevBtn) pmPrevBtn.hidden = !hasMulti;
      if (pmNextBtn) pmNextBtn.hidden = !hasMulti;
      if (pmCounterBadge) {
        pmCounterBadge.hidden = !hasMulti;
        pmCounterBadge.textContent = `${modalIdx + 1} / ${modalMedia.length}`;
      }

      if (pmThumbs) {
        pmThumbs.querySelectorAll(".pm-thumb").forEach((t, i) => {
          t.classList.toggle("is-active", i === modalIdx);
        });
      }
    }

    if (pmPrevBtn) pmPrevBtn.addEventListener("click", () => renderModalMedia(modalIdx - 1));
    if (pmNextBtn) pmNextBtn.addEventListener("click", () => renderModalMedia(modalIdx + 1));

    if (pmStage) {
      let touchStartX = 0;
      pmStage.addEventListener(
        "touchstart",
        (e) => {
          touchStartX = e.changedTouches[0].screenX;
        },
        { passive: true }
      );
      pmStage.addEventListener(
        "touchend",
        (e) => {
          const dx = e.changedTouches[0].screenX - touchStartX;
          if (Math.abs(dx) > 40 && modalMedia.length > 1) {
            renderModalMedia(modalIdx + (dx < 0 ? 1 : -1));
          }
        },
        { passive: true }
      );
    }

    document.addEventListener("keydown", (e) => {
      if (!productModal || productModal.hidden || modalMedia.length < 2) return;
      if (e.key === "ArrowLeft") renderModalMedia(modalIdx - 1);
      if (e.key === "ArrowRight") renderModalMedia(modalIdx + 1);
    });

    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-card-nav]")) return;
      const trigger = e.target.closest("[data-open-product]");
      if (!trigger || !productModal) return;
      const id = Number(trigger.dataset.openProduct);
      const item = state.allItems.find((x) => x.id === id);
      if (!item) return;

      modalMedia = getItemMedia(item);
      modalTitle = stripEmojis(item.title);
      const startIdx = state.cardIndices[id] || 0;

      if (pmThumbs) {
        pmThumbs.innerHTML =
          modalMedia.length > 1
            ? modalMedia
                .map((m, idx) =>
                  m.type === "video"
                    ? `<button type="button" class="pm-thumb pm-thumb-video ${idx === startIdx ? "is-active" : ""}" data-thumb-idx="${idx}">HD</button>`
                    : `<button type="button" class="pm-thumb ${idx === startIdx ? "is-active" : ""}" data-thumb-idx="${idx}"><img src="${escapeHtml(m.src)}" alt="" /></button>`
                )
                .join("")
            : "";
      }

      if (pmCategory) pmCategory.textContent = item.category;
      if (pmTitle) pmTitle.textContent = modalTitle;
      if (pmPrices) pmPrices.innerHTML = renderPriceHtml(item);
      if (pmBullets) {
        pmBullets.innerHTML = (item.bullets || [])
          .map(stripEmojis)
          .filter(Boolean)
          .map((b) => `<li>${escapeHtml(b)}</li>`)
          .join("");
      }
      if (pmDesc) pmDesc.textContent = stripEmojis(item.description || "");
      if (pmTgLink) pmTgLink.href = item.postUrl || data.business.socials.telegram;
      if (pmBookBtn) {
        pmBookBtn.setAttribute(
          "data-open-modal",
          `Бронь: ${modalTitle} (${item.channelPrice || item.price || "уточнить цену"})`
        );
      }

      renderModalMedia(startIdx);
      productModal.hidden = false;
      document.body.style.overflow = "hidden";
    });

    if (pmThumbs) {
      pmThumbs.addEventListener("click", (e) => {
        const btn = e.target.closest(".pm-thumb");
        if (!btn) return;
        renderModalMedia(Number(btn.dataset.thumbIdx));
      });
    }

    fetchCatalog(false);
  }

  function initReviews() {
    const grid = document.getElementById("reviews-grid");
    if (!grid || !Array.isArray(data.reviews)) return;

    grid.innerHTML = data.reviews
      .map((rev, idx) => {
        const stars = STAR_SVG.repeat(rev.rating || 5);
        return `
          <article class="review-card rise" data-delay="${idx * 50}">
            <div>
              <div class="review-card-top">
                <h3 class="review-author">${escapeHtml(rev.author)}</h3>
                <span class="review-date">${escapeHtml(rev.date)}</span>
              </div>
              <div class="review-stars" aria-label="Оценка ${rev.rating} из 5">${stars}</div>
              <p class="review-text">${escapeHtml(rev.text)}</p>
            </div>
            ${rev.service ? `<span class="review-service">${escapeHtml(rev.service)}</span>` : ""}
          </article>
        `;
      })
      .join("");
  }

  function initAbout() {
    const paragraphsEl = document.getElementById("about-paragraphs");
    if (paragraphsEl && Array.isArray(data.about.paragraphs)) {
      paragraphsEl.innerHTML = data.about.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
    }

    const statsEl = document.getElementById("stats-grid");
    if (statsEl && Array.isArray(data.about.stats)) {
      statsEl.innerHTML = data.about.stats
        .map(
          (stat) => `
          <div class="stat-card">
            <span
              class="stat-value"
              data-count-to="${stat.value}"
              data-count-decimals="${stat.decimals || 0}"
              data-count-suffix="${escapeHtml(stat.suffix)}"
            >
              0${escapeHtml(stat.suffix)}
            </span>
            <span class="stat-label">${escapeHtml(stat.label)}</span>
          </div>
        `
        )
        .join("");
    }

    const galleryEl = document.getElementById("real-gallery");
    if (galleryEl && Array.isArray(data.realGallery)) {
      galleryEl.innerHTML = data.realGallery
        .map(
          (photo) => `
          <figure class="real-gallery-item">
            <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.caption)}" loading="lazy" />
            <figcaption class="real-gallery-caption"><span>${escapeHtml(photo.caption)}</span></figcaption>
          </figure>
        `
        )
        .join("");
    }
  }

  function animateCounter(el) {
    const target = Number(el.dataset.countTo || 0);
    const decimals = Number(el.dataset.countDecimals || 0);
    const suffix = el.dataset.countSuffix || "";
    const duration = 1000;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      const formatted =
        decimals > 0
          ? current.toFixed(decimals)
          : Math.round(current).toLocaleString("ru-RU");
      el.textContent = `${formatted}${suffix}`;
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function initNavigationAndReveal() {
    const header = document.getElementById("site-header");
    const burger = document.getElementById("burger-btn");
    const drawer = document.getElementById("mobile-drawer");
    const navLinks = Array.from(document.querySelectorAll(".nav-link"));

    if (header) {
      requestAnimationFrame(() => header.classList.add("is-in"));
    }

    const onScrollHeader = () => {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 24);
    };
    window.addEventListener("scroll", onScrollHeader, { passive: true });
    onScrollHeader();

    if (burger && drawer) {
      const toggleDrawer = (forceClose) => {
        const isOpen = forceClose ? false : burger.getAttribute("aria-expanded") !== "true";
        burger.setAttribute("aria-expanded", String(isOpen));
        drawer.hidden = !isOpen;
      };
      burger.addEventListener("click", () => toggleDrawer(false));
      drawer.querySelectorAll("a, button").forEach((el) => {
        el.addEventListener("click", () => toggleDrawer(true));
      });
    }

    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", (e) => {
        const href = anchor.getAttribute("href");
        if (!href || href === "#") return;
        const target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          if (history.replaceState) history.replaceState(null, "", href);
        }
      });
    });

    const sections = ["tg-catalog", "catalog", "reviews", "about"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    const updateActiveNav = () => {
      if (!sections.length) return;
      const pivot = window.scrollY + window.innerHeight * 0.35;
      let activeId = "";
      for (const sec of sections) {
        if (sec.offsetTop <= pivot) activeId = sec.id;
      }
      navLinks.forEach((link) => {
        link.classList.toggle("is-active", activeId !== "" && link.getAttribute("href") === `#${activeId}`);
      });
    };
    window.addEventListener("scroll", updateActiveNav, { passive: true });
    updateActiveNav();

    const groups = document.querySelectorAll(".reveal-group");
    if ("IntersectionObserver" in window) {
      const groupObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.04, rootMargin: "0px 0px 100px 0px" }
      );
      groups.forEach((g) => groupObserver.observe(g));

      const counters = document.querySelectorAll("[data-count-to]");
      const counterObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              animateCounter(entry.target);
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.2 }
      );
      counters.forEach((el) => counterObserver.observe(el));
    } else {
      groups.forEach((g) => g.classList.add("is-in"));
    }
  }

  function initModals() {
    const bookingModal = document.getElementById("booking-modal");
    const productModal = document.getElementById("product-modal");
    const policyModal = document.getElementById("policy-modal");
    const pmMainVideo = document.getElementById("pm-main-video");
    const modalTopic = document.getElementById("modal-topic");

    const openModal = (modalEl) => {
      if (!modalEl) return;
      modalEl.hidden = false;
      document.body.style.overflow = "hidden";
    };

    const closeAllModals = () => {
      if (pmMainVideo) pmMainVideo.pause();
      [bookingModal, productModal, policyModal].forEach((m) => {
        if (m) m.hidden = true;
      });
      document.body.style.overflow = "";
    };

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-open-modal]");
      if (trigger) {
        if (pmMainVideo) pmMainVideo.pause();
        if (productModal) productModal.hidden = true;
        const prefill = (trigger.getAttribute("data-open-modal") || "").trim();
        if (modalTopic) {
          if (prefill) {
            modalTopic.textContent = prefill;
            modalTopic.hidden = false;
          } else {
            modalTopic.hidden = true;
          }
        }
        openModal(bookingModal);
        return;
      }

      if (e.target.closest("[data-close-modal]") || e.target.classList.contains("modal-backdrop")) {
        closeAllModals();
      }
    });

    const policyBtn = document.getElementById("open-policy-btn");
    if (policyBtn) policyBtn.addEventListener("click", () => openModal(policyModal));

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllModals();
    });
  }

  hydrateBindings();
  initServicesScrolly();
  initTelegramCatalog();
  initReviews();
  initAbout();
  applyRiseDelays();
  initNavigationAndReveal();
  initModals();
})();
