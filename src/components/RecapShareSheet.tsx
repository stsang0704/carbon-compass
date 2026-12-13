import { useEffect, useId, useRef, useState } from "react";
import type { AvatarConfig } from "../model/avatar";
import {
  recapShareCaption,
  recapShareTitle,
  shareDetails,
  shareHero,
  type RecapShareCard,
} from "../model/recapShare";
import { publishCommunityStory } from "../state/communityStories";
import { AvatarPortrait } from "./AvatarPortrait";
import { BrandLockup } from "./Illustrations";
import { colorsFromCard, recapShareBlob } from "./recapShareImage";

type Props = {
  card: RecapShareCard;
  avatar: AvatarConfig;
  userId: string;
  authorName: string;
  onClose: () => void;
  onPublished: () => void;
};

export function RecapShareSheet({ card, avatar, userId, authorName, onClose, onPublished }: Props) {
  const titleId = useId();
  const captionId = useId();
  const cardRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [caption, setCaption] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"save" | "share" | "publish" | null>(null);
  const [published, setPublished] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hero = shareHero(card);
  const details = shareDetails(card);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function imageFile(): Promise<File> {
    const node = cardRef.current;
    if (!node) throw new Error("The recap card is not ready.");
    const logo = node.querySelector(".impact-share-brand svg");
    const portrait = await waitForAvatar(node);
    const blob = await recapShareBlob(
      card,
      colorsFromCard(node),
      logo instanceof SVGSVGElement ? logo : null,
      portrait,
    );
    return new File([blob], `carbon-compass-${card.month || "recap"}.png`, { type: "image/png" });
  }

  async function saveImage() {
    if (busy) return;
    setBusy("save");
    setError(null);
    setNote(null);
    try {
      const file = await imageFile();
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(url);
      setNote("Image saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save the image.");
    } finally {
      setBusy(null);
    }
  }

  async function shareExternal() {
    if (busy) return;
    setBusy("share");
    setError(null);
    setNote(null);
    try {
      const file = await imageFile();
      const payload = { files: [file], title: recapShareTitle(card), text: recapShareCaption(card, caption) };
      let fileShare = false;
      try {
        fileShare = Boolean(navigator.canShare?.(payload));
      } catch {
        fileShare = false;
      }
      if (!fileShare || !navigator.share) {
        setNote("This browser cannot share an image. Save the image instead.");
        return;
      }
      await navigator.share(payload);
      setNote("Shared.");
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setError(reason instanceof Error ? reason.message : "Could not share the recap.");
    } finally {
      setBusy(null);
    }
  }

  async function publish() {
    if (busy || published || !card.postCategory) return;
    setBusy("publish");
    setError(null);
    setNote(null);
    try {
      const file = await imageFile();
      const result = await publishCommunityStory({
        userId,
        authorName,
        title: recapShareTitle(card),
        caption: recapShareCaption(card, caption),
        category: card.postCategory,
        photo: file,
      });
      if (result.error || !result.story) {
        setError(result.error ?? "The recap could not be published.");
        return;
      }
      setPublished(true);
      setConfirming(false);
      onPublished();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The recap could not be published.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="story-sheet-layer">
      <button className="story-sheet-backdrop" type="button" aria-label="Close share preview" onClick={onClose} disabled={Boolean(busy)} />
      <section className="story-sheet impact-share-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="story-sheet-head">
          <div>
            <p className="quiet">Preview</p>
            <h3 id={titleId}>Share my impact</h3>
          </div>
          <button ref={closeRef} className="story-sheet-close" type="button" onClick={onClose} aria-label="Close" disabled={Boolean(busy)}>
            ×
          </button>
        </header>
        <div className="story-sheet-scroll">
          <article className="impact-share-card" ref={cardRef} aria-label="Shareable recap card">
            <header className="impact-share-brand">
              <BrandLockup />
            </header>
            <div className="impact-share-body">
              <div className="impact-share-avatar">
                <AvatarPortrait avatar={avatar} />
              </div>
              <p className="impact-share-kicker">My Month in Review</p>
              <p className="impact-share-month">{card.monthText}</p>
              <p className={`impact-share-hero ${hero.value.length > 8 ? "is-word" : ""}`}>
                <strong>{hero.value}</strong>
                <span className="impact-share-muted">{hero.label}</span>
              </p>
              {details.map((detail) => (
                <p className="impact-share-detail" key={detail.label}>
                  <strong className="impact-share-chip">{detail.value}</strong>
                  <span className="impact-share-muted">{detail.label}</span>
                </p>
              ))}
              {hero.value === "Showing up counts." ? null : <p className="impact-share-encourage">{card.encouragement}</p>}
              <p className="impact-share-message">{card.message}</p>
            </div>
          </article>
          {confirming ? (
            <p className="impact-share-confirm">
              Publish this card to Community as {authorName}? Comments stay available, and you can delete the post later.
              {caption.trim() ? ` Caption: “${caption.trim()}”.` : " No personal caption will be added."}
            </p>
          ) : (
            <label className="impact-share-caption" htmlFor={captionId}>
              Personal caption, optional
              <textarea
                id={captionId}
                maxLength={280}
                rows={3}
                value={caption}
                placeholder="Add a note for Community. It stays off the image."
                onChange={(event) => setCaption(event.target.value)}
              />
            </label>
          )}
          {card.postCategory || confirming ? null : (
            <p className="impact-share-note">Community needs a practiced change or an estimated reduction before this recap can be posted. You can still save or share the image.</p>
          )}
          {note ? <p className="impact-share-note">{note}</p> : null}
          {error ? <p className="impact-share-error" role="alert">{error}</p> : null}
        </div>
        <div className="impact-share-actions">
          {confirming ? (
            <>
              <button className="btn-primary" type="button" onClick={() => void publish()} disabled={Boolean(busy)}>
                {busy === "publish" ? "Publishing…" : "Publish to Community"}
              </button>
              <button className="btn-secondary" type="button" onClick={() => setConfirming(false)} disabled={Boolean(busy)}>
                Not now
              </button>
            </>
          ) : (
            <>
              <button
                className="btn-primary"
                type="button"
                onClick={() => {
                  setError(null);
                  setNote(null);
                  setConfirming(true);
                }}
                disabled={Boolean(busy) || published || !card.postCategory}
              >
                {published ? "Shared to Community" : "Share to Community"}
              </button>
              <button className="btn-secondary" type="button" onClick={() => void shareExternal()} disabled={Boolean(busy)}>
                {busy === "share" ? "Sharing…" : "Share externally"}
              </button>
              <button className="btn-secondary" type="button" onClick={() => void saveImage()} disabled={Boolean(busy)}>
                {busy === "save" ? "Saving…" : "Save image"}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

async function waitForAvatar(node: HTMLElement): Promise<HTMLCanvasElement | null> {
  const started = performance.now();
  while (performance.now() - started < 1200) {
    const canvas = node.querySelector(".impact-share-avatar canvas");
    if (canvas instanceof HTMLCanvasElement && canvas.width > 0) return canvas;
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  }
  const canvas = node.querySelector(".impact-share-avatar canvas");
  return canvas instanceof HTMLCanvasElement && canvas.width > 0 ? canvas : null;
}
