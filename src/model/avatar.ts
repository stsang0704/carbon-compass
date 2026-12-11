export const characters = [
  { id: "long-glasses", label: "Long hair" },
  { id: "bob", label: "Bob" },
  { id: "curls", label: "Curls" },
  { id: "waves", label: "Waves" },
  { id: "ponytail", label: "Ponytail" },
  { id: "bun", label: "Bun" },
  { id: "curly-glasses", label: "Curly glasses" },
  { id: "side-part", label: "Side part" },
  { id: "short-curls", label: "Short curls" },
  { id: "buzz", label: "Buzz cut" },
  { id: "hoodie", label: "Hoodie" },
  { id: "cap", label: "Cap" },
] as const;

export const hairColors = [
  { id: "soft-black", label: "Soft Black", value: "#292522" },
  { id: "espresso", label: "Espresso", value: "#3E2B23" },
  { id: "chestnut", label: "Chestnut", value: "#79503B" },
  { id: "auburn", label: "Auburn", value: "#A35E43" },
  { id: "golden-blonde", label: "Golden Blonde", value: "#C49B58" },
  { id: "silver", label: "Silver", value: "#B5B4AF" },
] as const;

export const clothingColors = [
  { id: "forest", label: "Forest", value: "#388A65" },
  { id: "sage", label: "Sage", value: "#8EA88A" },
  { id: "clay", label: "Clay", value: "#B86E50" },
  { id: "butter", label: "Butter", value: "#E5C477" },
  { id: "coral", label: "Coral", value: "#CD7680" },
  { id: "lavender", label: "Lavender", value: "#9990B5" },
  { id: "blue", label: "Blue", value: "#668FA5" },
  { id: "cream", label: "Cream", value: "#EFE3CF" },
] as const;

export const backgroundColors = [
  { id: "cream", label: "Cream", value: "#F2E5D1" },
  { id: "mint", label: "Mint", value: "#D9EDDF" },
  { id: "butter", label: "Butter", value: "#F5E3AD" },
  { id: "coral", label: "Soft coral", value: "#F2C9C2" },
  { id: "clay", label: "Clay", value: "#D8AA90" },
  { id: "lavender", label: "Lavender", value: "#E3D9EC" },
  { id: "blue", label: "Powder blue", value: "#D3E3EB" },
] as const;

export type CharacterId = (typeof characters)[number]["id"];
export type HairColorId = (typeof hairColors)[number]["id"];
export type ClothingColorId = (typeof clothingColors)[number]["id"];
export type BackgroundColorId = (typeof backgroundColors)[number]["id"];

export type AvatarConfig = {
  character: CharacterId;
  hairColor?: HairColorId;
  background?: BackgroundColorId;
  clothing?: ClothingColorId;
};

const legacyCharacter: Record<string, CharacterId> = {
  long: "long-glasses",
  "long-straight": "long-glasses",
  "middle-part": "long-glasses",
  "side-part-long": "long-glasses",
  "long-wavy": "waves",
  bob: "bob",
  "bob-bangs": "bob",
  "curly-long": "curls",
  afro: "curls",
  ponytail: "ponytail",
  braids: "ponytail",
  bun: "bun",
  "side-part": "side-part",
  quiff: "side-part",
  "crew-cut": "side-part",
  undercut: "side-part",
  "middle-part-short": "side-part",
  "buzz-cut": "buzz",
  sweater: "buzz",
  curly: "short-curls",
  "textured-short": "short-curls",
  bald: "cap",
  cap: "cap",
};

export function defaultAvatar(): AvatarConfig {
  return { character: "side-part" };
}

export function parseAvatar(value: unknown): AvatarConfig {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const named = typeof raw.character === "string" ? raw.character : typeof raw.hair === "string" ? raw.hair : "";
  const avatar: AvatarConfig = { character: characterId(named, defaultAvatar().character) };
  // Older hair-only records keep their original illustration. Colors apply only
  // after a portrait has been saved with an explicit character id.
  if (typeof raw.character === "string") {
    const hairColor = colorId(hairColors, raw.hairColor);
    const background = colorId(backgroundColors, raw.background);
    const clothing = colorId(clothingColors, raw.clothing);
    if (hairColor) avatar.hairColor = hairColor;
    if (background) avatar.background = background;
    if (clothing) avatar.clothing = clothing;
  }
  return avatar;
}

export function sameAvatar(a: AvatarConfig, b: AvatarConfig) {
  return a.character === b.character && a.hairColor === b.hairColor && a.background === b.background && a.clothing === b.clothing;
}

export function hairFill(id: HairColorId) {
  return hairColors.find((item) => item.id === id)?.value ?? "#3E2B23";
}

export function clothingFill(id: ClothingColorId) {
  return clothingColors.find((item) => item.id === id)?.value ?? "#388A65";
}

export function backgroundFill(id: BackgroundColorId) {
  return backgroundColors.find((item) => item.id === id)?.value ?? "#F2E5D1";
}

export function characterLabel(id: CharacterId) {
  return characters.find((item) => item.id === id)?.label ?? "Avatar";
}

function characterId(value: string, fallback: CharacterId): CharacterId {
  if (characters.some((item) => item.id === value)) return value as CharacterId;
  return legacyCharacter[value] ?? fallback;
}

function colorId<T extends string>(options: readonly { id: T }[], value: unknown): T | undefined {
  return typeof value === "string" && options.some((item) => item.id === value) ? (value as T) : undefined;
}
