import { useEffect, useRef } from "react";
import { backgroundFill, clothingFill, type AvatarConfig } from "../model/avatar";
import { characterArt, characterCutout, clothingMask } from "../model/avatarCharacters";

export function AvatarPortrait({
  avatar,
  className,
  label,
}: {
  avatar: AvatarConfig;
  className?: string;
  label?: string;
}) {
  const clothing = useRef<HTMLCanvasElement>(null);
  const maskSrc = avatar.clothing ? clothingMask[avatar.character] : undefined;
  const colored = Boolean(avatar.background);

  useEffect(() => {
    const surface = clothing.current;
    if (!surface || !maskSrc || !avatar.clothing) return;
    let cancel = false;
    const mask = new Image();
    mask.onload = () => {
      if (cancel) return;
      paintClothing(surface, mask, clothingFill(avatar.clothing!));
    };
    mask.src = maskSrc;
    return () => {
      cancel = true;
    };
  }, [avatar.clothing, maskSrc]);

  return (
    <span
      className={className ? `avatar-portrait ${className}` : "avatar-portrait"}
      style={colored ? { background: backgroundFill(avatar.background!) } : undefined}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <img src={colored ? characterCutout[avatar.character] : characterArt[avatar.character]} alt="" />
      {maskSrc ? <canvas ref={clothing} /> : null}
    </span>
  );
}

function paintClothing(surface: HTMLCanvasElement, mask: HTMLImageElement, hex: string) {
  const width = mask.naturalWidth;
  const height = mask.naturalHeight;
  surface.width = width;
  surface.height = height;
  const context = surface.getContext("2d", { willReadFrequently: true });
  if (!context) return;
  context.clearRect(0, 0, width, height);
  context.drawImage(mask, 0, 0);
  const frame = context.getImageData(0, 0, width, height);
  const data = frame.data;
  const levels: number[] = [];
  for (let index = 0; index < data.length; index += 16) {
    if (data[index + 3] < 24) continue;
    levels.push(0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2]);
  }
  if (!levels.length) return;
  levels.sort((a, b) => a - b);
  const base = levels[Math.floor(levels.length / 2)] || 1;
  const target = rgb(hex);
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] < 24) continue;
    const level = 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2];
    const scale = level / base;
    data[index] = clamp(target[0] * scale);
    data[index + 1] = clamp(target[1] * scale);
    data[index + 2] = clamp(target[2] * scale);
  }
  context.putImageData(frame, 0, 0);
}

function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function clamp(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}
