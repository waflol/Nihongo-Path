"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { LearnerLesson } from "@/components/learn/shadowing-types";

/**
 * What the shadowing players need from a timed source. An `HTMLAudioElement`
 * already is one; a YouTube embed gets an adapter with the same shape so the
 * sentence engines do not care which they drive (NP-708, plan-shadowing §3).
 */
export type MediaLike = {
  currentTime: number;
  readonly paused: boolean;
  readonly seeking: boolean;
  readonly duration: number;
  playbackRate: number;
  defaultPlaybackRate: number;
  play(): Promise<void>;
  pause(): void;
};

export type MediaEvents = {
  onPlay?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  onLoadedMetadata?: (m: MediaLike) => void;
  onTimeUpdate?: (m: MediaLike) => void;
  /** Fired after every seek; a seek the user made in the YouTube controls too. */
  onSeeked?: (m: MediaLike) => void;
};

/** A lesson has a clock to follow (an audio file or a YouTube video), not just the speech voice. */
export function isTimedSource(source: LearnerLesson["source"]): boolean {
  return (source.kind === "audio" && !!source.assetId) || (source.kind === "youtube" && !!source.youtubeId);
}

/**
 * The lesson's sound: a hidden `<audio>` for an audio file, or the official
 * YouTube IFrame player (embed only — nothing is downloaded) for a video.
 */
export function LessonMedia({
  source,
  mediaRef,
  className,
  controls = true,
  hideToggle = false,
  ...events
}: {
  source: LearnerLesson["source"];
  mediaRef: RefObject<MediaLike | null>;
  className?: string;
  controls?: boolean;
  /** Always offer the hide-video button, and let Esc work while typing (dictation). */
  hideToggle?: boolean;
} & MediaEvents) {
  if (source.kind === "youtube" && source.youtubeId) {
    return <YouTubeMedia videoId={source.youtubeId} mediaRef={mediaRef} className={className} controls={controls} hideToggle={hideToggle} {...events} />;
  }
  if (source.kind !== "audio" || !source.assetId) return null;
  return (
    <audio
      ref={mediaRef as RefObject<HTMLAudioElement | null>}
      src={`/api/exam-audio/${source.assetId}`}
      preload="metadata"
      onPlay={events.onPlay}
      onPause={events.onPause}
      onEnded={events.onEnded}
      onLoadedMetadata={(ev) => events.onLoadedMetadata?.(ev.currentTarget)}
      onTimeUpdate={(ev) => events.onTimeUpdate?.(ev.currentTarget)}
      onSeeked={(ev) => events.onSeeked?.(ev.currentTarget)}
    />
  );
}

// ------------------------------------------------------------------ YouTube

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  unloadModule?(name: string): void;
  setOption?(module: string, option: string, value: unknown): void;
  destroy(): void;
};
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width?: string;
      height?: string;
      playerVars?: Record<string, number | string>;
      events?: { onReady?: () => void; onStateChange?: (e: { data: number }) => void };
    },
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const PLAYING = 1;
const PAUSED = 2;
const ENDED = 0;
const BUFFERING = 3;

let apiLoading: Promise<YTNamespace> | null = null;
/** Load the official IFrame Player API once per page. */
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiLoading ??= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      apiLoading = null;
      reject(new Error("youtube api"));
    };
    document.head.appendChild(script);
  });
  return apiLoading;
}

/**
 * `getCurrentTime()` only changes when the iframe reports in (a few times a
 * second), so between reports the clock is moved forward from the last value —
 * that keeps sentence ends within the ~150 ms the plan asks for (T-P7-16).
 */
class YouTubeClock implements MediaLike {
  defaultPlaybackRate = 1;
  private rate = 1;
  private stamp = 0;
  private reported = -1;
  /** `performance.now()` of the last seek this code made. */
  ownSeekAt = -Infinity;

  constructor(
    private readonly player: YTPlayer,
    private readonly afterSeek: () => void,
  ) {}

  get paused() {
    const s = this.player.getPlayerState();
    return s !== PLAYING && s !== BUFFERING;
  }
  get seeking() {
    return this.player.getPlayerState() === BUFFERING;
  }
  get duration() {
    return this.player.getDuration() || NaN;
  }
  get currentTime() {
    const t = this.player.getCurrentTime() || 0;
    const now = performance.now();
    if (t !== this.reported) {
      this.reported = t;
      this.stamp = now;
      return t;
    }
    if (this.player.getPlayerState() !== PLAYING) return t;
    // Never run more than half a second ahead of the last report.
    return t + Math.min(0.5, ((now - this.stamp) / 1000) * this.rate);
  }
  set currentTime(seconds: number) {
    this.player.seekTo(Math.max(0, seconds), true);
    this.ownSeekAt = performance.now();
    this.reported = -1;
    setTimeout(this.afterSeek, 0);
  }
  get playbackRate() {
    return this.rate;
  }
  set playbackRate(rate: number) {
    this.rate = rate;
    this.player.setPlaybackRate(rate);
  }
  play() {
    this.player.playVideo();
    return Promise.resolve();
  }
  pause() {
    this.player.pauseVideo();
  }
}

function YouTubeMedia({
  videoId,
  mediaRef,
  className,
  controls,
  hideToggle,
  ...events
}: { videoId: string; mediaRef: RefObject<MediaLike | null>; className?: string; controls: boolean; hideToggle: boolean } & MediaEvents) {
  const host = useRef<HTMLDivElement>(null);
  const handlers = useRef(events);
  useEffect(() => {
    handlers.current = events;
  });
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let player: YTPlayer | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;
    const slot = document.createElement("div");
    host.current?.appendChild(slot);

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        let clock: YouTubeClock | null = null;
        player = new YT.Player(slot, {
          videoId,
          width: "100%",
          height: "100%",
          // No related videos from other channels, play inline on iOS, our own subtitles.
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, cc_load_policy: 0, disablekb: 1, controls: controls ? 1 : 0, ...(controls ? {} : { fs: 0 }) },
          events: {
            onReady: () => {
              if (cancelled || !player) return;
              clock = new YouTubeClock(player, () => clock && handlers.current.onSeeked?.(clock));
              mediaRef.current = clock;
              handlers.current.onLoadedMetadata?.(clock);
              let lastSeen = clock.currentTime;
              let lastAt = performance.now();
              poll = setInterval(() => {
                if (!clock) return;
                const now = performance.now();
                const t = clock.currentTime;
                const drift = Math.abs(t - (lastSeen + (clock.paused ? 0 : ((now - lastAt) / 1000) * clock.playbackRate)));
                // A jump the engine did not make: the learner dragged the YouTube timeline.
                if (drift > 1.5 && now - clock.ownSeekAt > 1000) handlers.current.onSeeked?.(clock);
                lastSeen = t;
                lastAt = now;
                handlers.current.onTimeUpdate?.(clock);
              }, 200);
            },
            onStateChange: (e) => {
              // The lesson shows its own subtitles: drop YouTube's, even when the viewer turned them on.
              if (e.data === PLAYING) {
                player?.setOption?.("captions", "track", {});
                player?.unloadModule?.("captions");
              }
              if (e.data === PLAYING) handlers.current.onPlay?.();
              else if (e.data === PAUSED) handlers.current.onPause?.();
              else if (e.data === ENDED) {
                handlers.current.onPause?.();
                handlers.current.onEnded?.();
              }
            },
          },
        });
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      if (poll) clearInterval(poll);
      mediaRef.current = null;
      player?.destroy();
      slot.remove();
    };
  }, [videoId, mediaRef, controls]);

  // Esc hides / shows the video (Corodomo has the same key); the sound keeps playing.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      const el = ev.target as HTMLElement | null;
      // While a Japanese input method is composing, Esc belongs to it.
      if (ev.isComposing || (!hideToggle && el?.closest?.("input, textarea, select, [contenteditable='true']"))) return;
      setHidden((h) => !h);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hideToggle]);

  if (failed) {
    return (
      <p role="alert" className={`rounded-2xl border border-dashed border-[var(--border)] p-4 text-sm text-[var(--muted-foreground)] ${className ?? ""}`}>
        Không tải được trình phát YouTube. Kiểm tra kết nối mạng rồi tải lại trang.
      </p>
    );
  }
  return (
    <div className={className}>
      <div
        ref={host}
        className={`overflow-hidden rounded-2xl bg-black [&>div]:size-full [&>iframe]:size-full ${hidden ? "h-0" : "aspect-video"}`}
      />
      {/* With the player's own controls the video is hidden / shown with Esc only. */}
      {(controls || hidden || hideToggle) && (
        <button
          type="button"
          onClick={() => setHidden((h) => !h)}
          className={
            hideToggle
              ? "mx-auto mt-2 flex rounded-full border border-white/20 px-4 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
              : "mt-2 text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)]"
          }
        >
          {hidden ? "Hiện video (Esc)" : "Ẩn video (Esc)"}
        </button>
      )}
    </div>
  );
}
