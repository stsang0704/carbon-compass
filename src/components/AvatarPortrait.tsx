import { characterArt } from "../model/avatarCharacters";
import type { AvatarConfig } from "../model/avatar";

export function AvatarPortrait({
  avatar,
  className,
  label,
}: {
  avatar: AvatarConfig;
  className?: string;
  label?: string;
}) {
  return (
    <img
      className={className ?? "avatar-portrait"}
      src={characterArt[avatar.character]}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
    />
  );
}
