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
import bobCut from "../assets/avatars/cutouts/bob.png";
import braidsCut from "../assets/avatars/cutouts/braids.png";
import bunCut from "../assets/avatars/cutouts/bun.png";
import capCut from "../assets/avatars/cutouts/cap.png";
import curlsCut from "../assets/avatars/cutouts/curls.png";
import curlyGlassesCut from "../assets/avatars/cutouts/curly-glasses.png";
import hoodieCut from "../assets/avatars/cutouts/hoodie.png";
import longGlassesCut from "../assets/avatars/cutouts/long-glasses.png";
import longGlassesClothing from "../assets/avatars/cutouts/long-glasses-clothing.png";
import ponytailCut from "../assets/avatars/cutouts/ponytail.png";
import shortCurlsCut from "../assets/avatars/cutouts/short-curls.png";
import sidePartCut from "../assets/avatars/cutouts/side-part.png";
import sweaterCut from "../assets/avatars/cutouts/sweater.png";
import wavesCut from "../assets/avatars/cutouts/waves.png";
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

export const characterCutout: Record<CharacterId, string> = {
  "long-glasses": longGlassesCut,
  bob: bobCut,
  curls: curlsCut,
  waves: wavesCut,
  ponytail: ponytailCut,
  braids: braidsCut,
  bun: bunCut,
  "curly-glasses": curlyGlassesCut,
  "side-part": sidePartCut,
  "short-curls": shortCurlsCut,
  sweater: sweaterCut,
  hoodie: hoodieCut,
  cap: capCut,
};

export const clothingMask: Partial<Record<CharacterId, string>> = {
  "long-glasses": longGlassesClothing,
};
