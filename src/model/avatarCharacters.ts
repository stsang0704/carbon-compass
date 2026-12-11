import bob from "../assets/avatars/bob.jpg";
import bun from "../assets/avatars/bun.png";
import buzz from "../assets/avatars/buzz.jpg";
import cap from "../assets/avatars/cap.png";
import curls from "../assets/avatars/curls.jpg";
import curlyGlasses from "../assets/avatars/curly-glasses.png";
import hoodie from "../assets/avatars/hoodie.jpg";
import longGlasses from "../assets/avatars/long-glasses.jpg";
import ponytail from "../assets/avatars/ponytail.jpg";
import shortCurls from "../assets/avatars/short-curls.jpg";
import sidePart from "../assets/avatars/side-part.jpg";
import waves from "../assets/avatars/waves.png";
import bobCut from "../assets/avatars/cutouts/bob.png";
import bobClothing from "../assets/avatars/cutouts/bob-clothing.png";
import bobHair from "../assets/avatars/cutouts/bob-hair.png";
import bunCut from "../assets/avatars/cutouts/bun.png";
import bunClothing from "../assets/avatars/cutouts/bun-clothing.png";
import bunHair from "../assets/avatars/cutouts/bun-hair.png";
import buzzCut from "../assets/avatars/cutouts/buzz.png";
import buzzClothing from "../assets/avatars/cutouts/buzz-clothing.png";
import buzzHair from "../assets/avatars/cutouts/buzz-hair.png";
import capCut from "../assets/avatars/cutouts/cap.png";
import capClothing from "../assets/avatars/cutouts/cap-clothing.png";
import capHair from "../assets/avatars/cutouts/cap-hair.png";
import curlsCut from "../assets/avatars/cutouts/curls.png";
import curlsClothing from "../assets/avatars/cutouts/curls-clothing.png";
import curlsHair from "../assets/avatars/cutouts/curls-hair.png";
import curlyGlassesCut from "../assets/avatars/cutouts/curly-glasses.png";
import curlyGlassesClothing from "../assets/avatars/cutouts/curly-glasses-clothing.png";
import curlyGlassesHair from "../assets/avatars/cutouts/curly-glasses-hair.png";
import hoodieCut from "../assets/avatars/cutouts/hoodie.png";
import hoodieClothing from "../assets/avatars/cutouts/hoodie-clothing.png";
import hoodieHair from "../assets/avatars/cutouts/hoodie-hair.png";
import longGlassesCut from "../assets/avatars/cutouts/long-glasses.png";
import longGlassesClothing from "../assets/avatars/cutouts/long-glasses-clothing.png";
import longGlassesHair from "../assets/avatars/cutouts/long-glasses-hair.png";
import ponytailCut from "../assets/avatars/cutouts/ponytail.png";
import ponytailClothing from "../assets/avatars/cutouts/ponytail-clothing.png";
import ponytailHair from "../assets/avatars/cutouts/ponytail-hair.png";
import shortCurlsCut from "../assets/avatars/cutouts/short-curls.png";
import shortCurlsClothing from "../assets/avatars/cutouts/short-curls-clothing.png";
import shortCurlsHair from "../assets/avatars/cutouts/short-curls-hair.png";
import sidePartCut from "../assets/avatars/cutouts/side-part.png";
import sidePartClothing from "../assets/avatars/cutouts/side-part-clothing.png";
import sidePartHair from "../assets/avatars/cutouts/side-part-hair.png";
import wavesCut from "../assets/avatars/cutouts/waves.png";
import wavesClothing from "../assets/avatars/cutouts/waves-clothing.png";
import wavesHair from "../assets/avatars/cutouts/waves-hair.png";
import type { CharacterId } from "./avatar";

export const characterArt: Record<CharacterId, string> = {
  "long-glasses": longGlasses,
  bob,
  curls,
  waves,
  ponytail,
  bun,
  "curly-glasses": curlyGlasses,
  "side-part": sidePart,
  "short-curls": shortCurls,
  buzz,
  hoodie,
  cap,
};

export const characterCutout: Record<CharacterId, string> = {
  "long-glasses": longGlassesCut,
  bob: bobCut,
  curls: curlsCut,
  waves: wavesCut,
  ponytail: ponytailCut,
  bun: bunCut,
  "curly-glasses": curlyGlassesCut,
  "side-part": sidePartCut,
  "short-curls": shortCurlsCut,
  buzz: buzzCut,
  hoodie: hoodieCut,
  cap: capCut,
};

// Scales the framed portrait from the top so the existing hem meets the
// bottom of the circle. The illustration files themselves are not repainted.
export const portraitScale: Record<CharacterId, number> = {
  "long-glasses": 1.06,
  bob: 1.06,
  curls: 1.06,
  waves: 1.06,
  ponytail: 1.07,
  bun: 1.08,
  "curly-glasses": 1.072,
  "side-part": 1.06,
  "short-curls": 1.06,
  buzz: 1.068,
  hoodie: 1.065,
  cap: 1.081,
};

export const originalCircle: Record<CharacterId, string> = {
  "long-glasses": "#F4E0D0",
  bob: "#E0D0E0",
  curls: "#C4DCC4",
  waves: "#F4E4D0",
  ponytail: "#A8BCC4",
  bun: "#B0B898",
  "curly-glasses": "#A4ACB0",
  "side-part": "#F8E8D4",
  "short-curls": "#D4C4D4",
  buzz: "#B0C4DC",
  hoodie: "#ACB894",
  cap: "#D0BCAC",
};

export const hairMask: Record<CharacterId, string> = {
  "long-glasses": longGlassesHair,
  bob: bobHair,
  curls: curlsHair,
  waves: wavesHair,
  ponytail: ponytailHair,
  bun: bunHair,
  "curly-glasses": curlyGlassesHair,
  "side-part": sidePartHair,
  "short-curls": shortCurlsHair,
  buzz: buzzHair,
  hoodie: hoodieHair,
  cap: capHair,
};

export const clothingMask: Record<CharacterId, string> = {
  "long-glasses": longGlassesClothing,
  bob: bobClothing,
  curls: curlsClothing,
  waves: wavesClothing,
  ponytail: ponytailClothing,
  bun: bunClothing,
  "curly-glasses": curlyGlassesClothing,
  "side-part": sidePartClothing,
  "short-curls": shortCurlsClothing,
  buzz: buzzClothing,
  hoodie: hoodieClothing,
  cap: capClothing,
};
