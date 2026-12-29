(() => {
  "use strict";

  const API = "https://commons.wikimedia.org/w/api.php";
  const PAGE_SIZE = 32;
  const MAX_CATEGORY_PAGES_PER_LOAD = 8;
  const gallery = document.getElementById("temple-gallery-grid");
  const status = document.getElementById("temple-gallery-status");
  const count = document.getElementById("temple-gallery-count");
  const moreButton = document.getElementById("temple-gallery-more");
  const sentinel = document.getElementById("temple-gallery-sentinel");
  const search = document.getElementById("temple-gallery-search");
  const dialog = document.getElementById("temple-lightbox");

  if (!gallery || !status || !moreButton || !dialog) return;

  const dialogImage = document.getElementById("temple-lightbox-image");
  const dialogTitle = document.getElementById("temple-lightbox-title");
  const dialogDescription = document.getElementById("temple-lightbox-description");
  const dialogArtist = document.getElementById("temple-lightbox-artist");
  const dialogLicense = document.getElementById("temple-lightbox-license");
  const dialogSource = document.getElementById("temple-lightbox-source");
  const dialogOriginal = document.getElementById("temple-lightbox-original");
  const closeButton = document.getElementById("temple-lightbox-close");

  const seedCategories = [
    "Category:Quality images of temples in India",
    "Category:Hindu temples in India",
    "Category:Temple architecture of India",
    "Category:Temples in India by state or territory",
    "Category:Buddhist temples in India",
    "Category:Jain temples in India",
    "Category:Temples in Hampi"
  ];

  const categoryQueue = seedCategories.map((title) => ({ title, continuation: null }));
  const seenCategories = new Set(seedCategories);
  const seenPageIds = new Set();
  const photos = [];
  let rendered = 0;
  let loading = false;
  let finished = false;

  function htmlToText(value) {
    if (!value) return "";
    const parsed = new DOMParser().parseFromString(String(value), "text/html");
    return (parsed.body.textContent || "").replace(/\s+/g, " ").trim();
  }

  function cleanTitle(value) {
    return String(value || "")
      .replace(/^File:/, "")
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  async function fetchApi(params) {
    const url = new URL(API);
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    const response = await fetch(url.toString(), { mode: "cors", credentials: "omit" });
    if (!response.ok) throw new Error("Wikimedia Commons returned HTTP " + response.status);
    const data = await response.json();
    if (data.error) throw new Error(data.error.info || "Wikimedia Commons API error");
    return data;
  }

  async function fetchCategoryPage(item) {
    const params = {
      action: "query",
      list: "categorymembers",
      cmtitle: item.title,
      cmtype: "file|subcat",
      cmlimit: 40,
      format: "json",
      origin: "*"
    };
    if (item.continuation) Object.assign(params, item.continuation);

    const data = await fetchApi(params);
    const members = data.query?.categorymembers || [];

    if (data.continue) {
      categoryQueue.unshift({ title: item.title, continuation: data.continue });
    }

    const files = [];
    for (const member of members) {
      if (member.ns === 6) {
        files.push(member.title);
      } else if (member.ns === 14 && member.title && !seenCategories.has(member.title)) {
        seenCategories.add(member.title);
        categoryQueue.push({ title: member.title, continuation: null });
      }
    }
    return files;
  }

  async function fetchImageDetails(titles) {
    if (!titles.length) return [];
    const data = await fetchApi({
      action: "query",
      titles: titles.join("|"),
      prop: "imageinfo",
      iiprop: "url|size|extmetadata",
      iiurlwidth: 960,
      format: "json",
      origin: "*"
    });
    const pages = Object.values(data.query?.pages || {});
    const byTitle = new Map(pages.map((page) => [page.title, page]));
    const result = [];

    for (const title of titles) {
      const page = byTitle.get(title);
      const info = page?.imageinfo?.[0];
      if (!page || !info || seenPageIds.has(page.pageid)) continue;

      const metadata = info.extmetadata || {};
      const name = cleanTitle(page.title);
      const description = htmlToText(metadata.ImageDescription?.value);
      const categories = htmlToText(metadata.Categories?.value);
      const searchable = name + " " + description + " " + categories;
      const looksLikeTemple = /\b(temple|temples|mandir|mandira|devalaya|gopuram|shrine|pagoda|basadi|vimana|monastery)\b/i.test(searchable);
      const peopleOrUnwanted = /\b(people|person|man|woman|boy|girl|monk|priest|devotee|crowd|tourist|pilgrim|worshipper|worshippers|selfie|portrait|human|flash|flashlight|spotlight|laser|fireworks|lens flare|light painting)\b/i.test(name + " " + description);
      const looksLikeGraphic = /\b(map|diagram|floor plan|sketch|painting|drawing|poster|logo|coat of arms|flag)\b/i.test(name);
      const width = Number(info.width || 0);
      const height = Number(info.height || 0);
      const licenseName = htmlToText(metadata.LicenseShortName?.value);
      const thumbnail = info.thumburl || "";
      if (!thumbnail || looksLikeGraphic || !looksLikeTemple || peopleOrUnwanted) continue;
      if (Math.max(width, height) < 1200 || Math.min(width, height) < 600) continue;
      if (!licenseName || /fair use|non-free/i.test(licenseName)) continue;

      seenPageIds.add(page.pageid);
      const retina = info.responsiveUrls?.["2"] || thumbnail;
      result.push({
        id: String(page.pageid),
        title: name || "Temple photograph",
        description: description || name,
        thumbUrl: thumbnail,
        retinaUrl: retina,
        originalUrl: info.url || retina,
        sourceUrl: info.descriptionurl || "",
        artist: htmlToText(metadata.Artist?.value) || htmlToText(metadata.Credit?.value) || "See Commons file page",
        licenseName,
        licenseUrl: metadata.LicenseUrl?.value || "",
        width,
        height
      });
    }
    return result;
  }

  function openPhoto(photo) {
    dialogImage.src = photo.retinaUrl || photo.thumbUrl;
    dialogImage.alt = photo.description || photo.title;
    dialogTitle.textContent = photo.title;
    dialogDescription.textContent = photo.description;
    dialogArtist.textContent = "Photographer / creator: " + photo.artist;
    dialogLicense.textContent = photo.licenseName;
    dialogSource.href = photo.sourceUrl || photo.originalUrl;
    dialogOriginal.href = photo.originalUrl || photo.thumbUrl;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function makeTile(photo) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "temple-tile";
    tile.setAttribute("aria-label", "Open high-resolution photograph: " + photo.title);
    tile.title = photo.title;

    const image = document.createElement("img");
    image.src = photo.thumbUrl;
    image.alt = photo.description || photo.title;
    image.loading = "lazy";
    image.decoding = "async";
    image.sizes = "(min-width: 1500px) 11vw, (min-width: 900px) 14vw, 33vw";
    if (photo.retinaUrl && photo.retinaUrl !== photo.thumbUrl) {
      image.srcset = photo.thumbUrl + " 1x, " + photo.retinaUrl + " 2x";
    }
    image.addEventListener("error", () => {
      tile.classList.add("temple-tile-unavailable");
      image.remove();
    }, { once: true });

    const label = document.createElement("span");
    label.className = "temple-tile-label";
    label.textContent = photo.title;
    tile.append(image, label);
    tile.addEventListener("click", () => openPhoto(photo));
    return tile;
  }

  function updateCount() {
    count.textContent = String(rendered);
  }

  function updateSearch() {
    const query = search.value.trim().toLocaleLowerCase();
    const tiles = gallery.querySelectorAll(".temple-tile");
    let visible = 0;
    for (const tile of tiles) {
      const matches = !query || tile.title.toLocaleLowerCase().includes(query);
      tile.hidden = !matches;
      if (matches) visible++;
    }
    if (query) {
      status.textContent = visible + " matching photographs in the " + rendered + " images loaded so far.";
    } else if (!finished) {
      status.textContent = rendered + " individual temple photographs loaded · more images appear as you scroll.";
    }
  }

  async function loadMore() {
    if (loading || finished) return;
    loading = true;
    moreButton.disabled = true;
    moreButton.textContent = "LOADING PHOTOS…";
    status.textContent = "Finding and checking individual high-resolution temple photographs…";

    const target = rendered + PAGE_SIZE;
    let pageRequests = 0;
    try {
      while (photos.length < target && categoryQueue.length && pageRequests < MAX_CATEGORY_PAGES_PER_LOAD) {
        const item = categoryQueue.shift();
        const fileTitles = await fetchCategoryPage(item);
        pageRequests++;
        if (fileTitles.length) {
          const details = await fetchImageDetails(fileTitles);
          photos.push(...details);
        }
      }

      if (!gallery.dataset.ready) {
        gallery.replaceChildren();
        gallery.dataset.ready = "true";
      }

      const next = photos.slice(rendered, target);
      for (const photo of next) gallery.appendChild(makeTile(photo));
      rendered += next.length;
      updateCount();
      updateSearch();

      finished = categoryQueue.length === 0 && photos.length <= rendered;
      moreButton.hidden = finished;
      moreButton.disabled = false;
      if (finished) {
        moreButton.textContent = "ALL AVAILABLE PHOTOS LOADED";
      } else {
        moreButton.innerHTML = 'LOAD MORE PHOTOS <span>↓</span>';
      }
      if (finished) {
        status.textContent = rendered + " individual temple photographs loaded from the Commons categories explored.";
      } else if (!next.length) {
        status.textContent = "More categories are available; choose Load More to continue.";
      }
    } catch (error) {
      console.error("Temple photo archive could not load:", error);
      status.textContent = "The photo archive is temporarily unavailable. Choose Load More to retry.";
      moreButton.hidden = false;
      moreButton.disabled = false;
      moreButton.textContent = "RETRY LOADING PHOTOS";
    } finally {
      loading = false;
      if (!finished && moreButton.textContent === "LOADING PHOTOS…") {
        moreButton.disabled = false;
        moreButton.innerHTML = 'LOAD MORE PHOTOS <span>↓</span>';
      }
    }
  }

  moreButton.addEventListener("click", loadMore);
  search.addEventListener("input", updateSearch);
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    dialogImage.removeAttribute("src");
  });

  if ("IntersectionObserver" in window && sentinel) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore();
    }, { rootMargin: "650px 0px" });
    observer.observe(sentinel);
  }

  loadMore();
})();
