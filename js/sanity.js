/*
  Sanity에 올려 둔 제품을 사이트 형식으로 바꿉니다.
  프로젝트: FURSYS GROUP ANNUAL EDITION (hyeyeon_na@fursys.com)
*/

const sanityConfig = {
  projectId: "ersyv888",
  dataset: "production",
  apiVersion: "2024-01-01",
};

function formatSanityPrice(product) {
  if (product.priceKind === "soldout") return "Sold Out";
  if (product.priceKind === "free") return "Free";
  if (product.priceKind === "won" && typeof product.priceAmount === "number") {
    return `₩${product.priceAmount.toLocaleString("en-US")}`;
  }
  return "";
}

function mapSanityProduct(product) {
  const slides = (product.images || []).filter((image) => image && image.url);
  if (!product.name || slides.length === 0) return null;

  const first = slides[0];
  const photoWidth = product.displayWidth || 220;
  const photoHeight = product.displayHeight || (
    first.width && first.height ? Math.round(photoWidth * (first.height / first.width)) : 220
  );
  const mapped = {
    id: product._id,
    name: product.name,
    image: first.url,
    photoWidth,
    photoHeight,
    price: formatSanityPrice(product),
    filters: product.brands || [],
    summary: "",
    description: product.description || "",
    stock: product.stock || "",
    manager: product.manager || "",
  };

  if (slides.length > 1) mapped.images = slides.map((image) => image.url);
  if (product.angledTop && product.angledSide) {
    mapped.angled = { top: product.angledTop, side: product.angledSide };
  }
  if (product.nameGap) mapped.nameGap = product.nameGap;
  return mapped;
}

async function loadSanityProducts() {
  const query = `*[_type == "product"]{
    _id,
    name,
    priceKind,
    priceAmount,
    brands,
    description,
    stock,
    manager,
    displayWidth,
    displayHeight,
    angledTop,
    angledSide,
    nameGap,
    images[]{
      "url": asset->url,
      "width": asset->metadata.dimensions.width,
      "height": asset->metadata.dimensions.height
    }
  }`;
  const url = `https://${sanityConfig.projectId}.api.sanity.io/v${sanityConfig.apiVersion}/data/query/${sanityConfig.dataset}?query=${encodeURIComponent(query)}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Sanity 응답 ${response.status}`);
  const body = await response.json();
  if (!Array.isArray(body.result)) throw new Error("Sanity 제품 목록이 없습니다.");
  return body.result.map(mapSanityProduct).filter(Boolean);
}
