const CHANNEL_URL = "https://www.youtube.com/@GoBharatKannada";
const VIDEO_DATA_URL = "./data/videos.json";

const grid = document.getElementById("video-grid");
const statusLine = document.getElementById("feed-status");
const emptyState = document.getElementById("empty-state");
const searchInput = document.getElementById("video-search");
const menuToggle = document.getElementById("menu-toggle");
const nav = document.getElementById("primary-nav");

let allVideos = [];

document.getElementById("year").textContent = new Date().getFullYear();

menuToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("is-open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

nav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    nav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

function formatDate(value) {
  if (!value) return "ಇತ್ತೀಚಿನ ಅಪ್‌ಲೋಡ್";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "ಇತ್ತೀಚಿನ ಅಪ್‌ಲೋಡ್";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function createVideoCard(video) {
  const card = document.createElement("article");
  card.className = "video-card";

  const thumbnailLink = document.createElement("a");
  thumbnailLink.className = "video-thumb";
  thumbnailLink.href = video.url;
  thumbnailLink.target = "_blank";
  thumbnailLink.rel = "noopener";
  thumbnailLink.setAttribute("aria-label", `Watch ${video.title} on YouTube`);

  const image = document.createElement("img");
  image.src = video.thumbnail || `https://i.ytimg.com/vi/${encodeURIComponent(video.id)}/hqdefault.jpg`;
  image.alt = "";
  image.loading = "lazy";
  image.onerror = () => {
    image.onerror = null;
    image.src = `https://i.ytimg.com/vi/${encodeURIComponent(video.id)}/mqdefault.jpg`;
  };

  const play = document.createElement("span");
  play.className = "thumb-play";
  play.textContent = "▶";
  thumbnailLink.append(image, play);

  const info = document.createElement("div");
  info.className = "video-info";

  const meta = document.createElement("div");
  meta.className = "video-meta";

  const label = document.createElement("span");
  label.className = "video-label";
  label.textContent = "GOBHARAT KANNADA";

  const date = document.createElement("time");
  date.dateTime = video.published || "";
  date.textContent = formatDate(video.published);
  meta.append(label, date);

  const title = document.createElement("h3");
  title.textContent = video.title;

  const watch = document.createElement("a");
  watch.className = "video-watch";
  watch.href = video.url;
  watch.target = "_blank";
  watch.rel = "noopener";
  watch.textContent = "Watch on YouTube ↗";

  info.append(meta, title, watch);
  card.append(thumbnailLink, info);
  return card;
}

function renderVideos(query = "") {
  const normalized = query.trim().toLocaleLowerCase();
  const visible = allVideos.filter((video) =>
    video.title.toLocaleLowerCase().includes(normalized)
  );

  grid.replaceChildren();
  visible.forEach((video) => grid.appendChild(createVideoCard(video)));

  const isEmpty = visible.length === 0;
  emptyState.hidden = !isEmpty;
  grid.hidden = isEmpty;

  if (allVideos.length === 0) {
    statusLine.textContent = "ವೀಡಿಯೊಗಳ ಪಟ್ಟಿ ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ";
  } else if (normalized && visible.length === 0) {
    statusLine.textContent = "ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ವೀಡಿಯೊ ಸಿಗಲಿಲ್ಲ";
  } else {
    statusLine.textContent = `${visible.length} videos · Latest channel uploads`;
  }
}

async function loadVideos() {
  try {
    const response = await fetch(VIDEO_DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`Video feed returned ${response.status}`);

    const data = await response.json();
    allVideos = Array.isArray(data.videos) ? data.videos : [];
    renderVideos(searchInput.value);

    if (data.updatedAt) {
      const refreshed = formatDate(data.updatedAt);
      statusLine.textContent = allVideos.length
        ? `${allVideos.length} videos · Feed refreshed ${refreshed}`
        : `Feed refreshed ${refreshed} · New uploads will appear here`;
    }
  } catch (error) {
    console.error("Could not load the YouTube video feed:", error);
    allVideos = [];
    renderVideos();
    statusLine.textContent = "Feed temporarily unavailable · Open YouTube";
    emptyState.hidden = false;
    grid.hidden = true;
  }
}

searchInput.addEventListener("input", () => renderVideos(searchInput.value));
loadVideos();