export const characters = [
  { id: "long-glasses", label: "Long hair" },
  { id: "bob", label: "Bob" },
  { id: "curls", label: "Curls" },
  { id: "waves", label: "Waves" },
  { id: "ponytail", label: "Ponytail" },
  { id: "braids", label: "Braids" },
  { id: "bun", label: "Bun" },
  { id: "curly-glasses", label: "Curly glasses" },
  { id: "side-part", label: "Side part" },
  { id: "short-curls", label: "Short curls" },
  { id: "sweater", label: "Sweater" },
  { id: "hoodie", label: "Hoodie" },
  { id: "cap", label: "Cap" },
] as const;

export type CharacterId = (typeof characters)[number]["id"];

export type AvatarConfig = {
  character: CharacterId;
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
  braids: "braids",
  bun: "bun",
  "side-part": "side-part",
  quiff: "side-part",
  "crew-cut": "side-part",
  undercut: "side-part",
  "middle-part-short": "side-part",
  "buzz-cut": "side-part",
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
  return { character: characterId(named, defaultAvatar().character) };
}

export function sameAvatar(a: AvatarConfig, b: AvatarConfig) {
  return a.character === b.character;
}

export function characterLabel(id: CharacterId) {
  return characters.find((item) => item.id === id)?.label ?? "Avatar";
}

function characterId(value: string, fallback: CharacterId): CharacterId {
  if (characters.some((item) => item.id === value)) return value as CharacterId;
  return legacyCharacter[value] ?? fallback;
}
