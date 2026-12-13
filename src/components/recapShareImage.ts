import { shareDetails, shareHero, type RecapShareCard } from "../model/recapShare";

export type ShareCardColors = {
  page: string;
  surface: string;
  ink: string;
  muted: string;
  header: string;
  onHeader: string;
};

const width = 1080;
const height = 1350;

export function colorsFromCard(card: HTMLElement): ShareCardColors {
  const brand = card.querySelector(".impact-share-brand");
  const body = card.querySelector(".impact-share-body");
  const muted = card.querySelector(".impact-share-muted");
  const cardStyle = getComputedStyle(card);
  const brandStyle = brand ? getComputedStyle(brand) : cardStyle;
  const bodyStyle = body ? getComputedStyle(body) : cardStyle;
  const mutedStyle = muted ? getComputedStyle(muted) : cardStyle;
  return {
    page: cardStyle.backgroundColor,
    surface: bodyStyle.backgroundColor,
    ink: cardStyle.color,
    muted: mutedStyle.color,
    header: brandStyle.backgroundColor,
    onHeader: brandStyle.color,
  };
}

export async function recapShareBlob(
  card: RecapShareCard,
  colors: ShareCardColors,
  logoSvg: SVGSVGElement | null,
  avatar: CanvasImageSource | null,
): Promise<Blob> {
  await document.fonts?.ready;
  const logo = await loadLogo(logoSvg);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    logo?.release();
    throw new Error("Could not draw the recap card.");
  }
  paintCard(context, card, colors, logo?.image ?? null, avatar);
  logo?.release();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not create the recap image.");
  return blob;
}

async function loadLogo(svg: SVGSVGElement | null): Promise<{ image: HTMLImageElement; release: () => void } | null> {
  if (!svg) return null;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  if (!clone.getAttribute("xmlns")) clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { image, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

function paintCard(
  context: CanvasRenderingContext2D,
  card: RecapShareCard,
  colors: ShareCardColors,
  logo: CanvasImageSource | null,
  avatar: CanvasImageSource | null,
) {
  const hero = shareHero(card);
  const details = shareDetails(card);
  context.clearRect(0, 0, width, height);
  roundedRect(context, 0, 0, width, height, 72);
  context.fillStyle = colors.page;
  context.fill();
  context.save();
  roundedRect(context, 0, 0, width, height, 72);
  context.clip();

  context.fillStyle = colors.header;
  context.fillRect(0, 0, width, 220);
  if (logo) context.drawImage(logo, width / 2 - 36, 48, 72, 58);
  context.fillStyle = colors.onHeader;
  context.font = "700 42px \"Source Sans 3 Variable\", \"Segoe UI\", sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("Carbon Compass", width / 2, logo ? 156 : 110);

  context.fillStyle = colors.surface;
  context.fillRect(0, 220, width, height - 220);

  const avatarSize = 200;
  const avatarY = 250;
  context.save();
  context.beginPath();
  context.arc(width / 2, avatarY + avatarSize / 2, avatarSize / 2 + 12, 0, Math.PI * 2);
  context.fillStyle = colors.surface;
  context.fill();
  context.beginPath();
  context.arc(width / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
  context.clip();
  if (avatar) context.drawImage(avatar, width / 2 - avatarSize / 2, avatarY, avatarSize, avatarSize);
  else {
    context.fillStyle = colors.header;
    context.fillRect(width / 2 - avatarSize / 2, avatarY, avatarSize, avatarSize);
  }
  context.restore();

  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillStyle = colors.muted;
  context.font = "700 32px \"Source Sans 3 Variable\", \"Segoe UI\", sans-serif";
  context.fillText("My Month in Review", width / 2, 512);
  context.fillStyle = colors.ink;
  context.font = "560 64px \"Fraunces Variable\", Palatino, serif";
  drawWrapped(context, card.monthText, width / 2, 592, width - 160, 72, "center");

  const heroSize = hero.value.length > 12 ? 72 : hero.value.length > 3 ? 96 : 150;
  const heroY = heroSize > 100 ? 748 : 688;
  context.font = `560 ${heroSize}px "Fraunces Variable", Palatino, serif`;
  context.fillStyle = colors.ink;
  context.fillText(hero.value, width / 2, heroY);
  context.font = "650 32px \"Source Sans 3 Variable\", \"Segoe UI\", sans-serif";
  context.fillStyle = colors.muted;
  const heroLabelEnd = drawWrapped(context, hero.label, width / 2, heroY + 54, width - 180, 40, "center");

  const messageY = height - 92;
  const showEncourage = hero.value !== "Showing up counts.";
  const pillHeight = 64;
  let y = heroLabelEnd + 18;
  for (const detail of details) {
    drawPill(context, detail.value, colors, y);
    context.font = "650 28px \"Source Sans 3 Variable\", \"Segoe UI\", sans-serif";
    context.fillStyle = colors.muted;
    context.textBaseline = "alphabetic";
    const labelY = y + pillHeight + 30;
    context.fillText(detail.label, width / 2, labelY);
    y = labelY + 34;
  }

  if (showEncourage) {
    context.font = "500 30px \"Source Sans 3 Variable\", \"Segoe UI\", sans-serif";
    context.fillStyle = colors.muted;
    drawWrapped(context, card.encouragement, width / 2, y, width - 180, 40, "center");
  }

  context.fillStyle = colors.ink;
  context.font = "560 40px \"Fraunces Variable\", Palatino, serif";
  context.textBaseline = "alphabetic";
  context.fillText(card.message, width / 2, messageY);
  context.restore();
}

function drawPill(context: CanvasRenderingContext2D, text: string, colors: ShareCardColors, y: number) {
  context.font = "700 36px \"Source Sans 3 Variable\", \"Segoe UI\", sans-serif";
  const textWidth = context.measureText(text).width;
  const pillWidth = Math.min(width - 160, textWidth + 72);
  const x = (width - pillWidth) / 2;
  roundedRect(context, x, y, pillWidth, 64, 32);
  context.fillStyle = colors.header;
  context.fill();
  context.fillStyle = colors.onHeader;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, width / 2, y + 32);
  context.textBaseline = "alphabetic";
}

function drawWrapped(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: "left" | "center" = "left",
): number {
  context.textAlign = align;
  const words = text.split(" ");
  let line = "";
  let cursor = y;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width > maxWidth && line) {
      context.fillText(line, x, cursor);
      cursor += lineHeight;
      line = word;
    } else {
      line = next;
    }
  }
  if (line) context.fillText(line, x, cursor);
  return cursor;
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}
