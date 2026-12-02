"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  choosePreset,
  removePicture,
  uploadPicture,
} from "@/app/(app)/profile/picture-actions";
import {
  PICTURE_MAX_BYTES,
  PICTURE_SIZE,
  PRESET_AVATARS,
  SOURCE_MAX_BYTES,
} from "@/lib/avatars";

type Source = { url: string; w: number; h: number };
const MAX_ZOOM = 4;

/**
 * Choose a profile picture: one of the free avatars, or your own photo,
 * positioned and zoomed inside a circle before it is saved.
 */
export function PicturePicker({ current }: { current: string | null }) {
  const router = useRouter();
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const picked = current?.startsWith("preset:") ? current.slice(7) : null;

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Choose a picture file, such as a JPEG or PNG.");
      return;
    }
    if (file.size > SOURCE_MAX_BYTES) {
      setError("That file is too big. Choose one under 15 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth < 64 || img.naturalHeight < 64) {
        URL.revokeObjectURL(url);
        setError(
          "That picture is too small. Choose one at least 64 pixels across.",
        );
        return;
      }
      setSource({ url, w: img.naturalWidth, h: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("That picture couldn't be opened. Try a JPEG or PNG.");
    };
    img.src = url;
  }

  function close() {
    if (source) URL.revokeObjectURL(source.url);
    setSource(null);
  }

  function save(blob: Blob) {
    startSaving(async () => {
      const form = new FormData();
      form.set("picture", blob, "picture");
      const result = await uploadPicture(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      close();
      router.refresh();
    });
  }

  return (
    <div>
      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-orange-400/40 p-3 text-sm"
        >
          {error}
        </p>
      ) : null}

      {source ? (
        <Cropper
          source={source}
          saving={saving}
          onCancel={close}
          onSave={save}
          onError={setError}
        />
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="btn-primary cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-400">
              <input
                type="file"
                accept="image/*"
                onChange={onFile}
                className="sr-only"
              />
              Upload your own
            </label>
            {current ? (
              <form action={removePicture}>
                <button type="submit" className="btn-secondary text-sm">
                  Remove picture
                </button>
              </form>
            ) : null}
          </div>

          <form action={choosePreset} className="mt-5">
            <p className="font-medium">Or pick a free avatar</p>
            <ul className="mt-3 grid max-w-md grid-cols-4 gap-3 min-[380px]:grid-cols-5">
              {PRESET_AVATARS.map((a) => (
                <li key={a.key} className="flex justify-center">
                  <button
                    type="submit"
                    name="avatar"
                    value={a.key}
                    aria-label={`${a.label} avatar`}
                    aria-pressed={picked === a.key}
                    className={`aspect-square w-full max-w-16 overflow-hidden rounded-full transition-transform hover:scale-105 ${
                      picked === a.key
                        ? "shadow-[0_0_0_3px_#f97316,0_0_18px_-2px_rgba(249,115,22,0.8)]"
                        : "shadow-[0_0_0_2px_rgba(148,163,184,0.35)]"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/avatars/${a.key}.webp`}
                      alt=""
                      width={56}
                      height={56}
                      className="h-full w-full"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </form>
        </>
      )}
    </div>
  );
}

function Cropper({
  source,
  saving,
  onCancel,
  onSave,
  onError,
}: {
  source: Source;
  saving: boolean;
  onCancel: () => void;
  onSave: (blob: Blob) => void;
  onError: (message: string) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [box, setBox] = useState(280);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);

  // The frame is as wide as the phone allows, up to 320 px.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setBox(el.clientWidth);
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  // At zoom 1 the picture just covers the frame.
  const cover = box / Math.min(source.w, source.h);
  const width = source.w * cover * zoom;
  const height = source.h * cover * zoom;
  const limit = (p: { x: number; y: number }, w = width, h = height) => ({
    x: Math.min((w - box) / 2, Math.max(-(w - box) / 2, p.x)),
    y: Math.min((h - box) / 2, Math.max(-(h - box) / 2, p.y)),
  });
  const at = limit(pos);

  function zoomTo(next: number) {
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    // Keep the same point of the picture in the middle of the circle.
    const k = z / zoom;
    setZoom(z);
    setPos(
      limit(
        { x: at.x * k, y: at.y * k },
        source.w * cover * z,
        source.h * cover * z,
      ),
    );
  }

  function down(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  }
  function move(e: React.PointerEvent) {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo(pinch.current.zoom * (distance / pinch.current.distance));
      return;
    }
    setPos(
      limit({ x: at.x + e.clientX - before.x, y: at.y + e.clientY - before.y }),
    );
  }
  function up(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  }
  function key(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 24 : 8;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (e.key === "+" || e.key === "=") zoomTo(zoom + 0.1);
    else if (e.key === "-") zoomTo(zoom - 0.1);
    else if (moves[e.key])
      setPos(limit({ x: at.x + moves[e.key][0], y: at.y + moves[e.key][1] }));
    else return;
    e.preventDefault();
  }

  async function finish() {
    const img = image.current;
    if (!img) return;
    const canvas = document.createElement("canvas");
    canvas.width = PICTURE_SIZE;
    canvas.height = PICTURE_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return onError("Your browser couldn't prepare the picture.");
    const k = PICTURE_SIZE / box;
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      (box / 2 - width / 2 + at.x) * k,
      (box / 2 - height / 2 + at.y) * k,
      width * k,
      height * k,
    );
    const make = (type: string, quality: number) =>
      new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
    // WebP where the browser can write it, JPEG otherwise; step quality down
    // until the picture is small enough.
    for (const type of ["image/webp", "image/jpeg"]) {
      for (const quality of [0.86, 0.7, 0.5]) {
        const blob = await make(type, quality);
        if (blob && blob.type === type && blob.size <= PICTURE_MAX_BYTES)
          return onSave(blob);
      }
    }
    onError("That picture couldn't be made small enough. Try another one.");
  }

  return (
    <div className="mt-4">
      <p className="text-sm text-muted">
        Drag to position. Pinch, scroll or use the slider to zoom. The circle
        shows what others will see.
      </p>
      <div
        ref={frame}
        role="application"
        aria-label="Position your picture. Use the arrow keys to move and plus or minus to zoom."
        tabIndex={0}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        onWheel={(e) => zoomTo(zoom - e.deltaY * 0.002)}
        className="relative mx-auto mt-3 aspect-square w-full max-w-80 cursor-grab touch-none overflow-hidden rounded-2xl bg-slate-950 select-none active:cursor-grabbing"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={image}
          src={source.url}
          alt=""
          draggable={false}
          className="pointer-events-none absolute max-w-none"
          style={{
            width,
            height,
            left: box / 2 - width / 2 + at.x,
            top: box / 2 - height / 2 + at.y,
          }}
        />
        {/* Everything outside the circle is dimmed. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(2,6,23,0.72)] ring-2 ring-blue-400"
        />
      </div>
      <label className="mx-auto mt-4 flex max-w-80 items-center gap-3">
        <span className="text-sm text-muted">Zoom</span>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => zoomTo(Number(e.target.value))}
          className="h-11 min-w-0 flex-1 accent-blue-500"
        />
      </label>
      <div className="mx-auto mt-3 flex max-w-80 flex-wrap gap-2">
        <button
          type="button"
          onClick={finish}
          disabled={saving}
          className="btn-primary flex-1"
        >
          {saving ? "Saving…" : "Use this picture"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="btn-secondary"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
