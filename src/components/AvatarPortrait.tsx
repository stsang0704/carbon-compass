import { useEffect, useRef, type CSSProperties } from "react";
import { backgroundFill, clothingFill, hairFill, type AvatarConfig } from "../model/avatar";
import { characterCutout, clothingMask, hairMask, originalCircle, portraitScale } from "../model/avatarCharacters";

const cleanedCutouts = new Map<string, ImageData>();

export function AvatarPortrait({
  avatar,
  className,
  label,
}: {
  avatar: AvatarConfig;
  className?: string;
  label?: string;
}) {
  const surface = useRef<HTMLCanvasElement>(null);
  const hairSrc = avatar.hairColor ? hairMask[avatar.character] : undefined;
  const clothingSrc = avatar.clothing ? clothingMask[avatar.character] : undefined;
  const background = avatar.background
    ? backgroundFill(avatar.background)
    : originalCircle[avatar.character];

  useEffect(() => {
    const canvas = surface.current;
    if (!canvas) return;
    let cancel = false;
    const cutoutSrc = characterCutout[avatar.character];
    Promise.all([
      loadImage(cutoutSrc),
      hairSrc && avatar.hairColor ? loadImage(hairSrc) : Promise.resolve(undefined),
      clothingSrc && avatar.clothing ? loadImage(clothingSrc) : Promise.resolve(undefined),
    ]).then(([cutout, hair, clothing]) => {
      if (cancel) return;
      const portrait = cleanedCutout(cutout);
      if (hair && avatar.hairColor) recolorInto(portrait, hair, hairFill(avatar.hairColor));
      if (clothing && avatar.clothing) recolorInto(portrait, clothing, clothingFill(avatar.clothing));
      paintOnBackground(canvas, portrait, background);
    });
    return () => {
      cancel = true;
    };
  }, [avatar.character, avatar.hairColor, avatar.clothing, avatar.background, background, clothingSrc, hairSrc]);

  return (
    <span
      className={className ? `avatar-portrait ${className}` : "avatar-portrait"}
      style={{ background, "--avatar-fill": String(portraitScale[avatar.character]) } as CSSProperties}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <canvas ref={surface} />
    </span>
  );
}

function paintOnBackground(canvas: HTMLCanvasElement, portrait: ImageData, background: string) {
  canvas.width = portrait.width;
  canvas.height = portrait.height;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.imageSmoothingEnabled = true;
  context.fillStyle = background;
  context.fillRect(0, 0, portrait.width, portrait.height);
  const layer = document.createElement("canvas");
  layer.width = portrait.width;
  layer.height = portrait.height;
  layer.getContext("2d")?.putImageData(portrait, 0, 0);
  context.drawImage(layer, 0, 0);
}

function cleanedCutout(image: HTMLImageElement) {
  const cached = cleanedCutouts.get(image.src);
  if (cached) return copyImageData(cached);
  const frame = readImage(image);
  bleedEdgeColor(frame);
  cleanedCutouts.set(image.src, copyImageData(frame));
  return frame;
}

function recolorInto(portrait: ImageData, maskImage: HTMLImageElement, hex: string) {
  const mask = readImage(maskImage);
  const width = portrait.width;
  const height = portrait.height;
  const cover = new Uint8Array(width * height);
  for (let index = 0; index < cover.length; index += 1) {
    if (mask.data[index * 4 + 3] >= 24 && portrait.data[index * 4 + 3] > 0) cover[index] = 1;
  }
  // The soft silhouette sits just outside the solid mask. Cover that fringe
  // with the new color so the original matte cannot show around it.
  for (let pass = 0; pass < 2; pass += 1) {
    const previous = cover.slice();
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x;
        const alpha = portrait.data[index * 4 + 3];
        if (previous[index] || alpha === 0 || alpha >= 250) continue;
        const left = x > 0 && previous[index - 1];
        const right = x + 1 < width && previous[index + 1];
        const up = y > 0 && previous[index - width];
        const down = y + 1 < height && previous[index + width];
        if (left || right || up || down) cover[index] = 1;
      }
    }
  }
  const levels: number[] = [];
  for (let index = 0; index < cover.length; index += 1) {
    if (mask.data[index * 4 + 3] < 250) continue;
    const offset = index * 4;
    levels.push(luminance(mask.data[offset], mask.data[offset + 1], mask.data[offset + 2]));
  }
  if (!levels.length) return;
  levels.sort((a, b) => a - b);
  const median = levels[Math.floor(levels.length / 2)] || 1;
  const target = rgb(hex);
  const maxShade = Math.min(1.42, 255 / Math.max(target[0], target[1], target[2], 1));
  for (let index = 0; index < cover.length; index += 1) {
    if (!cover[index]) continue;
    const offset = index * 4;
    const solid = mask.data[offset + 3] >= 250;
    const shade = solid
      ? clampShade(1 + (luminance(mask.data[offset], mask.data[offset + 1], mask.data[offset + 2]) / median - 1) * 0.5, maxShade)
      : 1;
    portrait.data[offset] = clamp(target[0] * shade);
    portrait.data[offset + 1] = clamp(target[1] * shade);
    portrait.data[offset + 2] = clamp(target[2] * shade);
  }
}

function readImage(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return new ImageData(image.naturalWidth, image.naturalHeight);
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function bleedEdgeColor(frame: ImageData) {
  const width = frame.width;
  const height = frame.height;
  let current = frame.data;
  for (let pass = 0; pass < 4; pass += 1) {
    const previous = current;
    current = new Uint8ClampedArray(previous);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        const alpha = previous[index + 3];
        if (alpha >= 250) continue;
        let best = alpha;
        let red = 0;
        let green = 0;
        let blue = 0;
        const neighbors = [
          x + 1 < width ? index + 4 : -1,
          x > 0 ? index - 4 : -1,
          y + 1 < height ? index + width * 4 : -1,
          y > 0 ? index - width * 4 : -1,
        ];
        for (const neighbor of neighbors) {
          if (neighbor < 0) continue;
          const neighborAlpha = previous[neighbor + 3];
          if (neighborAlpha > best) {
            best = neighborAlpha;
            red = previous[neighbor];
            green = previous[neighbor + 1];
            blue = previous[neighbor + 2];
          }
        }
        if (best > alpha) {
          current[index] = red;
          current[index + 1] = green;
          current[index + 2] = blue;
        }
      }
    }
  }
  frame.data.set(current);
}

function copyImageData(frame: ImageData) {
  return new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height);
}

const pendingImages = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string) {
  const pending = pendingImages.get(src);
  if (pending) return pending;
  const next = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Avatar image failed to load"));
    image.src = src;
  });
  pendingImages.set(src, next);
  return next;
}

function luminance(red: number, green: number, blue: number) {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function clampShade(shade: number, maxShade: number) {
  return Math.max(0.58, Math.min(maxShade, shade));
}

function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function clamp(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}
