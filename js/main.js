/*
  화면 동작.
  1. 오른쪽 필터를 세로로 만든다
  2. 제품 사진을 열에 맞추지 않고, 서로 닿지 않게 흩어서 놓는다
  3. 가운데 무대만 스크롤된다. 스크롤바는 숨긴다
  4. 사진을 클릭하면 가운데 팝업으로 설명을 연다

  제품 내용(이름, 사진, 단가, 소속)은 Sanity 관리 화면에서 고친다.
*/

const stage = document.querySelector(".stage");
const canvas = document.querySelector(".stage-canvas");
const filtersNav = document.querySelector(".filters");
const popup = document.querySelector(".popup");
const popupTitle = document.querySelector(".popup-title");
const popupImage = document.querySelector(".popup-image");
const popupDots = document.querySelector(".popup-dots");
let popupSlides = [];
const popupDesc = document.querySelector(".popup-desc");
const popupPrice = document.querySelector(".popup-price");
const popupStock = document.querySelector(".popup-stock");
const popupManager = document.querySelector(".popup-manager");
const popupQty = document.querySelector("#popup-qty");
const popupReason = document.querySelector("#popup-reason");
const popupClose = document.querySelector(".popup-close");
const popupBackdrop = document.querySelector(".popup-backdrop");
const popupAsk = document.querySelector(".popup-ask");

const INQUIRY_MANAGER = "문화커뮤니케이션팀 나혜연";
const INQUIRY_EMAIL = "hyeyeon_na@fursys.com";
let openProduct = null;

const PRODUCT_GAP = 16;
const EDGE_PAD = 20;
const TARGET_COLUMNS = 3;
const PHOTO_SHRINK = 1.25;
const SIZE_FLOOR = 220;
const ROW_JITTER = 42;

let activeFilter = "All";
let renderToken = 0;
let resizeTimer = 0;
let placedCards = [];

async function start() {
  try {
    const remote = await loadSanityProducts();
    products = remote;
  } catch (error) {
    console.warn("Sanity에서 제품을 불러오지 못해 기존 목록을 보여 줍니다.", error);
  }
  renderFilters();
  renderProducts();
}

function productShown(product) {
  if (activeFilter === "All") return true;
  if (product.price === "Sold Out") return false;
  return product.filters.includes(activeFilter);
}

function renderFilters() {
  filtersNav.innerHTML = "";

  filterLabels.forEach((label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter";
    button.textContent = label;
    if (label === activeFilter) button.classList.add("is-active");
    button.addEventListener("click", () => {
      if (label === activeFilter) return;
      activeFilter = label;
      closePopup();
      renderFilters();
      revealFilter();
    });
    filtersNav.appendChild(button);
  });
}

function renderProducts() {
  const token = ++renderToken;
  canvas.innerHTML = "";
  canvas.style.height = `${stage.clientHeight}px`;
  stage.classList.remove("is-filtering");

  const layout = photoLayout(products);
  placedCards = products.map((product) => ({
    ...createCard(product, layout),
    product,
  }));
  placedCards.forEach((card) => canvas.appendChild(card.el));

  Promise.all(placedCards.map((card) => card.ready)).then(() => {
    if (token !== renderToken) return;
    applyFilterVisibility();
    placeWithoutOverlap(placedCards.filter((card) => productShown(card.product)), layout.columns);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => stage.classList.add("is-filtering"));
    });
  });
}

function revealFilter() {
  applyFilterVisibility();
  placeWithoutOverlap(
    placedCards.filter((card) => productShown(card.product)),
    TARGET_COLUMNS,
  );
}

function applyFilterVisibility() {
  placedCards.forEach((card) => {
    card.el.classList.toggle("is-filtered-out", !productShown(card.product));
  });
}

function photoLayout(list) {
  const viewW = canvas.clientWidth || stage.clientWidth;
  const columns = TARGET_COLUMNS;
  const priceRoom = 12;
  const slot = (viewW - EDGE_PAD * 2 - PRODUCT_GAP * (columns - 1)) / columns - priceRoom;

  return {
    columns,
    scale: Math.max(0.75, Math.min(PHOTO_SHRINK, slot / SIZE_FLOOR)),
  };
}

function createCard(product, layout) {
  const width = Math.round(product.photoWidth * layout.scale);
  const height = Math.round(product.photoHeight * layout.scale);
  const card = document.createElement("button");
  card.type = "button";
  card.className = product.price === "Sold Out" ? "product is-sold-out" : "product";
  card.dataset.id = product.id;
  if (product.nameGap) card.dataset.nameGap = String(product.nameGap);
  card.dataset.photoW = String(width);
  card.dataset.photoH = String(height);
  card.style.setProperty("--photo-w", `${width}px`);
  card.style.setProperty("--photo-ratio", `${width} / ${height}`);

  const name = document.createElement("span");
  name.className = "product-name";
  name.textContent = product.name;

  if (product.angled) {
    card.classList.add("is-angled");
    const topLine = document.createElement("span");
    topLine.className = "angled-line angled-top";
    topLine.textContent = product.angled.top;
    const sideLine = document.createElement("span");
    sideLine.className = "angled-line angled-side";
    sideLine.textContent = product.angled.side;
    card.append(topLine, sideLine);
  }

  const figure = document.createElement("span");
  figure.className = "product-figure";

  const photo = document.createElement("span");
  photo.className = "product-photo";

  const image = document.createElement("img");
  image.alt = "";
  image.crossOrigin = "anonymous";

  const ready = new Promise((resolve) => {
    image.addEventListener("load", () => {
      try {
        fitPhoto(card, image);
      } catch (error) {
        console.warn(error);
      }
      resolve();
    }, { once: true });
    image.addEventListener("error", () => {
      card.classList.add("is-missing");
      image.remove();
      resolve();
    }, { once: true });
  });

  image.src = encodeURI(product.image);
  photo.append(image);
  figure.append(photo);

  const showStagePrice = product.price && product.price !== "Free" && product.price !== "Sold Out";
  if (showStagePrice) {
    const price = document.createElement("span");
    price.className = "product-price";
    price.textContent = product.price;
    figure.append(price);
  }

  if (product.angled) card.append(figure);
  else card.append(name, figure);
  card.addEventListener("click", () => openPopup(product));

  return { el: card, ready };
}

function fitPhoto(card, image) {
  const maxW = Number(card.dataset.photoW);
  const maxH = Number(card.dataset.photoH);
  if (!image.naturalWidth || !image.naturalHeight || !maxW || !maxH) return;

  const scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight);
  const width = Math.round(image.naturalWidth * scale);
  const height = Math.round(image.naturalHeight * scale);
  card.style.setProperty("--photo-w", `${width}px`);
  card.style.setProperty("--photo-ratio", `${width} / ${height}`);
  alignToArtwork(card, image, width, height);
}

const PRICE_GAP = 8;
const TEXT_GAP = 4;

function alignToArtwork(card, image, width, height) {
  const bounds = artworkBounds(image);
  if (!bounds) return;

  const insetL = (bounds.minX / bounds.w) * width;
  const insetR = ((bounds.w - bounds.maxX - 1) / bounds.w) * width;
  const insetT = (bounds.minY / bounds.h) * height;

  if (card.classList.contains("is-angled")) {
    placeAngledBook(card, width, height, bounds);
    return;
  }

  const contentW = Math.max(1, Math.round(width - insetL - insetR));
  const name = card.querySelector(".product-name");
  name.style.marginLeft = `${Math.round(insetL)}px`;
  name.style.width = `${contentW}px`;
  name.style.maxWidth = `${contentW}px`;
  const nameGap = card.dataset.nameGap ? Number(card.dataset.nameGap) : TEXT_GAP;
  name.style.marginBottom = `${Math.round(nameGap - insetT)}px`;

  const price = card.querySelector(".product-price");
  if (!price) return;
  price.style.marginLeft = `${Math.round(TEXT_GAP - PRICE_GAP - insetR)}px`;
}

function placeAngledBook(card, width, height, bounds) {
  const sx = width / bounds.w;
  const sy = height / bounds.h;
  const point = (corner) => ({ x: corner.x * sx, y: corner.y * sy });
  const top = point(bounds.top);
  const right = point(bounds.right);
  const bottom = point(bounds.bottom);
  const topAngle = (Math.atan2(right.y - top.y, right.x - top.x) * 180) / Math.PI;
  const sideAngle = (Math.atan2(bottom.y - right.y, bottom.x - right.x) * 180) / Math.PI;
  const topLine = card.querySelector(".angled-top");
  const sideLine = card.querySelector(".angled-side");
  const price = card.querySelector(".product-price");

  card.style.padding = "0";
  putAngledLine(topLine, midpoint(top, right), edgeOutward(top, right), topAngle, TEXT_GAP);
  putAngledLine(sideLine, midpoint(right, bottom), edgeOutward(right, bottom), sideAngle, TEXT_GAP);
  if (price) {
    const normal = edgeOutward(right, bottom);
    const base = midpoint(right, bottom);
    const dist = TEXT_GAP + 14 + TEXT_GAP + 7;
    putAngledPoint(price, {
      x: base.x + normal.x * dist,
      y: base.y + normal.y * dist,
    }, sideAngle);
  }

  const nodes = [topLine, sideLine, price].filter(Boolean);
  let overT = 0;
  let overR = 0;
  let overL = 0;
  let overB = 0;
  nodes.forEach((el) => {
    const size = rotatedBox(labelWidth(el), 14, readAngle(el));
    const cx = parseFloat(el.style.left);
    const cy = parseFloat(el.style.top);
    overT = Math.max(overT, size.h / 2 - cy);
    overL = Math.max(overL, size.w / 2 - cx);
    overR = Math.max(overR, cx + size.w / 2 - width);
    overB = Math.max(overB, cy + size.h / 2 - height);
  });
  overT = Math.ceil(Math.max(0, overT));
  overR = Math.ceil(Math.max(0, overR));
  overL = Math.ceil(Math.max(0, overL));
  overB = Math.ceil(Math.max(0, overB));
  nodes.forEach((el) => {
    el.style.top = `${parseFloat(el.style.top) + overT}px`;
    el.style.left = `${parseFloat(el.style.left) + overL}px`;
  });
  card.style.padding = `${overT}px ${overR}px ${overB}px ${overL}px`;
}

function putAngledLine(el, mid, normal, angle, gap) {
  const dist = gap + 7;
  putAngledPoint(el, {
    x: mid.x + normal.x * dist,
    y: mid.y + normal.y * dist,
  }, angle);
}

function putAngledPoint(el, point, angle) {
  el.style.left = `${point.x}px`;
  el.style.top = `${point.y}px`;
  el.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
}

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function edgeOutward(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dy / len, y: -dx / len };
}

function readAngle(el) {
  const match = el.style.transform.match(/rotate\(([-\d.]+)deg\)/);
  return match ? Number(match[1]) : 0;
}

function labelWidth(el) {
  if (el.offsetWidth) return el.offsetWidth;
  const probe = document.createElement("span");
  probe.className = el.className;
  probe.textContent = el.textContent;
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  probe.style.whiteSpace = "nowrap";
  document.body.append(probe);
  const width = probe.offsetWidth;
  probe.remove();
  return width || el.textContent.length * 8;
}

function rotatedBox(textW, textH, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  return { w: textW * c + textH * s, h: textW * s + textH * c };
}

function artworkBounds(image) {
  const w = image.naturalWidth;
  const h = image.naturalHeight;
  const scratch = document.createElement("canvas");
  scratch.width = w;
  scratch.height = h;
  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  let top = null;
  let right = null;
  let bottom = null;
  let left = null;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (data[(y * w + x) * 4 + 3] <= 16) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (!top || y < top.y) top = { x, y };
      if (!right || x > right.x) right = { x, y };
      if (!bottom || y > bottom.y) bottom = { x, y };
      if (!left || x < left.x) left = { x, y };
    }
  }

  if (maxX < minX) return null;
  return { minX, maxX, minY, maxY, w, h, top, right, bottom, left };
}

/*
  한 줄에 3개씩 두되, 위아래와 좌우 간격을 다르게 해서 줄이 맞춰 보이지 않게 한다.
  줄에 다 안 들어가면 아래 줄로 이어지고, 그 아래는 스크롤로 본다.
*/
function placeWithoutOverlap(cards, columns) {
  const viewW = canvas.clientWidth;
  const viewH = stage.clientHeight;
  if (!viewW || !viewH) return;

  const items = shuffle(cards.map((card) => ({
    el: card.el,
    w: card.el.offsetWidth,
    h: card.el.offsetHeight,
  })));
  const rows = chunkRows(items, columns);
  let y = EDGE_PAD;

  rows.forEach((row) => {
    const rowH = Math.max(...row.map((item) => item.h));
    placeRow(row, y, viewW);
    y += rowH + PRODUCT_GAP + ROW_JITTER;
  });

  canvas.style.height = `${Math.max(viewH, y)}px`;
  const maxScroll = Math.max(0, canvas.offsetHeight - viewH);
  if (stage.scrollTop > maxScroll) stage.scrollTop = maxScroll;
}

function placeRow(row, y, viewW) {
  const items = shuffle(row);
  const totalW = items.reduce((sum, item) => sum + item.w, 0);
  const minSpan = totalW + PRODUCT_GAP * Math.max(items.length - 1, 0);
  const free = Math.max(viewW - EDGE_PAD * 2 - minSpan, 0);
  const gaps = splitRandom(free, items.length + 1);
  const levelCount = Math.max(items.length, 1);
  const levels = shuffle(Array.from({ length: levelCount }, (_, index) => (
    Math.round((ROW_JITTER * index) / Math.max(levelCount - 1, 1))
  )));
  let x = EDGE_PAD + gaps[0];

  items.forEach((item, index) => {
    const yJitter = levels[index] + Math.round((Math.random() - 0.5) * 10);
    item.el.style.left = `${Math.round(x)}px`;
    item.el.style.top = `${Math.round(y + Math.max(0, yJitter))}px`;
    x += item.w + PRODUCT_GAP + gaps[index + 1];
  });
}

function chunkRows(items, columns) {
  const rows = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }
  return rows;
}

function splitRandom(total, count) {
  if (count <= 0) return [];
  const weights = Array.from({ length: count }, () => Math.random() + 0.2);
  const sum = weights.reduce((totalWeight, weight) => totalWeight + weight, 0);
  return weights.map((weight) => (weight / sum) * total);
}

function shuffle(list) {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function openPopup(product) {
  openProduct = product;
  const description = product.description || "";
  popupTitle.textContent = product.name;
  popupSlides = product.images && product.images.length ? product.images : [product.image];
  showPopupSlide(0);
  popupDesc.textContent = description;
  popupDesc.hidden = description.length === 0;
  popupPrice.textContent = formatUnitPrice(product.price);
  popupStock.textContent = product.stock || "";
  popupManager.textContent = product.manager || "";
  popupQty.value = "";
  popupReason.value = "";
  popup.hidden = false;
  popupClose.focus();
}

function showPopupSlide(index) {
  popupImage.alt = "";
  popupImage.style.transform = "";
  popupImage.crossOrigin = "anonymous";
  popupImage.onload = () => {
    try {
      fitPopupPhoto(popupImage);
    } catch (error) {
      console.warn(error);
    }
  };
  popupImage.src = encodeURI(popupSlides[index]);
  if (popupImage.complete && popupImage.naturalWidth) {
    try {
      fitPopupPhoto(popupImage);
    } catch (error) {
      console.warn(error);
    }
  }
  renderPopupDots(index);
}

function renderPopupDots(active) {
  popupDots.replaceChildren();
  if (popupSlides.length < 2) {
    popupDots.hidden = true;
    return;
  }
  popupDots.hidden = false;
  popupSlides.forEach((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = index === active ? "popup-dot is-active" : "popup-dot";
    dot.setAttribute("aria-label", `${index + 1}번째 사진`);
    dot.addEventListener("click", () => showPopupSlide(index));
    popupDots.append(dot);
  });
}

function closePopup() {
  openProduct = null;
  popup.hidden = true;
  popupQty.value = "";
  popupReason.value = "";
}

function askManager() {
  if (!openProduct || (openProduct.manager || "").trim() !== INQUIRY_MANAGER) return;
  const subject = `[ANNUAL EDITION] ${openProduct.name} 문의`;
  const body = [
    `제품: ${openProduct.name}`,
    `단가: ${formatUnitPrice(openProduct.price)}`,
    `필요수량: ${popupQty.value.trim()}`,
    `요청사유: ${popupReason.value.trim()}`,
  ].join("\n");
  window.location.href = `mailto:${INQUIRY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function fitPopupPhoto(image) {
  const bounds = artworkBounds(image);
  if (!bounds) return;
  const contentW = Math.max(1, bounds.maxX - bounds.minX + 1) / bounds.w;
  const contentH = Math.max(1, bounds.maxY - bounds.minY + 1) / bounds.h;
  const scale = Math.min(1 / contentW, 1 / contentH);
  image.style.transform = `scale(${Math.max(1, scale)})`;
}

function formatUnitPrice(price) {
  if (!price) return "";
  const won = String(price).match(/^₩\s*(.+)$/);
  if (won) return `${won[1]}원`;
  return price;
}

popupClose.addEventListener("click", closePopup);
popupBackdrop.addEventListener("click", closePopup);
popupAsk.addEventListener("click", askManager);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !popup.hidden) closePopup();
});

window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => renderProducts(), 120);
});

start();
