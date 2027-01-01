const root = document.documentElement;

// Light and dark. The starting theme is set in the page head, before anything is drawn.
document.getElementById("themeToggle")?.addEventListener("click", () => {
  const dark = root.classList.toggle("dark");
  try {
    localStorage.setItem("cypsy-theme", dark ? "dark" : "light");
  } catch {
    // Storage is blocked. The choice still holds for this page.
  }
});

// Phone menu
const menuButton = document.getElementById("mobileMenuBtn");
const siteNav = document.getElementById("siteNav");

function setMenu(open) {
  siteNav.classList.toggle("is-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
}

if (menuButton && siteNav) {
  menuButton.addEventListener("click", () => setMenu(!siteNav.classList.contains("is-open")));
  siteNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
      setMenu(false);
      menuButton.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-header")) setMenu(false);
  });
}

// Main page only: mark "Publications" in the menu while that section is on screen.
const publications = document.getElementById("publications");
const publicationsLink = document.querySelector('[data-nav="publications"]');
const currentPageLink = document.querySelector('#siteNav [aria-current="page"]');

if (publications && publicationsLink && currentPageLink) {
  new IntersectionObserver(([entry]) => {
    publicationsLink.classList.toggle("active", entry.isIntersecting);
    currentPageLink.classList.toggle("active", !entry.isIntersecting);
  }, { rootMargin: "-45% 0px -45% 0px" }).observe(publications);
}

// Copy citation
const citation = document.getElementById("citation");
const citationStatus = document.getElementById("citationStatus");

document.getElementById("copyCitation")?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(citation.innerText.trim());
    citationStatus.textContent = "Citation copied.";
  } catch {
    citationStatus.textContent = "Copying is blocked in this browser. Select the text above to copy it.";
  }
});

// Guide recording: plays while on screen, unless the visitor paused it or prefers less motion.
document.querySelectorAll(".guide-video").forEach((video) => {
  const toggle = video.parentElement.querySelector(".video-toggle");
  let pausedByVisitor = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const show = () => {
    toggle.dataset.state = video.paused ? "paused" : "playing";
  };

  video.controls = false;
  toggle.hidden = false;
  show();
  video.addEventListener("play", show);
  video.addEventListener("pause", show);

  toggle.addEventListener("click", () => {
    pausedByVisitor = !video.paused;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });

  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) video.pause();
    else if (!pausedByVisitor) video.play().catch(() => {});
  }, { threshold: 0.35 }).observe(video);
});

// Projects page: jump to a moment in the recording.
const guideVideo = document.getElementById("guideVideo");
const chapters = [...document.querySelectorAll(".chapter")];

if (guideVideo && chapters.length) {
  const starts = chapters.map((chapter) => Number(chapter.dataset.start));

  const mark = () => {
    const now = guideVideo.currentTime + 0.05;
    chapters.forEach((chapter, i) => {
      const end = starts[i + 1] ?? guideVideo.duration ?? Infinity;
      const current = now >= starts[i] && now < end + (i === chapters.length - 1 ? 1 : 0);
      if (current) chapter.setAttribute("aria-current", "step");
      else chapter.removeAttribute("aria-current");
      const progress = current && end > starts[i] ? Math.min(1, (now - starts[i]) / (end - starts[i])) : 0;
      chapter.style.setProperty("--progress", Number.isFinite(progress) ? progress : 0);
    });
  };

  guideVideo.addEventListener("timeupdate", mark);
  guideVideo.addEventListener("seeked", mark);
  guideVideo.addEventListener("loadedmetadata", mark);
  chapters.forEach((chapter, i) => {
    chapter.addEventListener("click", () => {
      guideVideo.currentTime = starts[i];
      guideVideo.play().catch(() => {});
    });
  });
  mark();
}

// Slide viewer
const viewer = document.querySelector("[data-slide-viewer]");

if (viewer) {
  const total = Number(viewer.dataset.totalSlides);
  const image = document.getElementById("slideImage");
  const counter = document.getElementById("slideCounter");
  const range = document.getElementById("slideRange");
  const previous = document.getElementById("slidePrev");
  const next = document.getElementById("slideNext");
  const strip = document.getElementById("slideThumbs");
  const open = document.getElementById("slideOpen");
  const stage = document.getElementById("slideStage");
  let current = 1;
  let viewerOnScreen = false;
  let touchStart = 0;

  const thumbs = Array.from({ length: total }, (_, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "slide-thumb";
    button.setAttribute("aria-label", `Go to slide ${i + 1}`);
    button.innerHTML = `<img src="thumbs/${i + 1}.webp" alt="" width="320" height="180" loading="lazy" decoding="async" />`;
    button.addEventListener("click", () => show(i + 1));
    strip.append(button);
    return button;
  });

  function show(number) {
    current = Math.max(1, Math.min(total, number));
    image.src = `${current}.png`;
    image.alt = `Slide ${current} of ${total}, How Personas Can Influence Agents to Play Split or Steal`;
    counter.textContent = `${current} / ${total}`;
    range.value = String(current);
    open.href = `${current}.png`;
    previous.disabled = current === 1;
    next.disabled = current === total;
    thumbs.forEach((thumb, i) => thumb.setAttribute("aria-current", String(i + 1 === current)));

    // Move the strip only. scrollIntoView would also move the whole page.
    const box = strip.getBoundingClientRect();
    const thumb = thumbs[current - 1].getBoundingClientRect();
    strip.scrollBy({ left: thumb.left - box.left - (box.width - thumb.width) / 2, behavior: "smooth" });
  }

  previous.addEventListener("click", () => show(current - 1));
  next.addEventListener("click", () => show(current + 1));
  range.addEventListener("input", () => show(Number(range.value)));

  new IntersectionObserver(([entry]) => {
    viewerOnScreen = entry.isIntersecting;
  }, { threshold: 0.5 }).observe(stage);

  document.addEventListener("keydown", (event) => {
    const go = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 1, End: total }[event.key];
    if (!go || !viewerOnScreen || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    show(go);
  });

  stage.addEventListener("touchstart", (event) => {
    touchStart = event.changedTouches[0].clientX;
  }, { passive: true });
  stage.addEventListener("touchend", (event) => {
    const moved = event.changedTouches[0].clientX - touchStart;
    if (Math.abs(moved) > 45) show(current + (moved < 0 ? 1 : -1));
  }, { passive: true });

  show(1);
}
