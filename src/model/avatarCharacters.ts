import bob from "../assets/avatars/bob.jpg";
import braids from "../assets/avatars/braids.png";
import bun from "../assets/avatars/bun.png";
import cap from "../assets/avatars/cap.png";
import curls from "../assets/avatars/curls.jpg";
import curlyGlasses from "../assets/avatars/curly-glasses.png";
import hoodie from "../assets/avatars/hoodie.jpg";
import longGlasses from "../assets/avatars/long-glasses.jpg";
import ponytail from "../assets/avatars/ponytail.jpg";
import shortCurls from "../assets/avatars/short-curls.jpg";
import sidePart from "../assets/avatars/side-part.jpg";
import sweater from "../assets/avatars/sweater.jpg";
import waves from "../assets/avatars/waves.png";
import type { CharacterId } from "./avatar";

export const characterArt: Record<CharacterId, string> = {
  "long-glasses": longGlasses,
  bob,
  curls,
  waves,
  ponytail,
  braids,
  bun,
  "curly-glasses": curlyGlasses,
  "side-part": sidePart,
  "short-curls": shortCurls,
  sweater,
  hoodie,
  cap,
};
