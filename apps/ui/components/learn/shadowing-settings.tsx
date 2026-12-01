"use client";

import type { ReactNode } from "react";

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
/** Times each sentence plays; 0 = loop it until told otherwise. */
export const REPEATS = [1, 2, 3, 5, 0];
const SHOWS = [
  { value: "ja", label: "JA" },
  { value: "vi", label: "VI" },
  { value: "both", label: "JA+VI" },
  { value: "off", label: "Tắt" },
] as const;
const JA_COLORS = ["#ffffff", "#fcd34d", "#7dd3fc", "#a5f3fc", "#86efac"];
const VI_COLORS = ["#e5e7eb", "#ffffff", "#fcd34d", "#7dd3fc", "#86efac"];
const KEY = "shadowing-player-prefs";

export type Prefs = {
  speed: number;
  repeats: number;
  autoPause: boolean;
  pauseOnLookup: boolean;
  furigana: boolean;
  romaji: boolean;
  show: (typeof SHOWS)[number]["value"];
  jaSize: number;
  viSize: number;
  jaColor: string;
  viColor: string;
  /** Darkness of the subtitle panel, 0–100. */
  backdrop: number;
  position: "top" | "bottom";
};

export const DEFAULT_PREFS: Prefs = {
  speed: 1,
  repeats: 1,
  autoPause: false,
  pauseOnLookup: true,
  furigana: true,
  romaji: false,
  show: "both",
  jaSize: 28,
  viSize: 16,
  jaColor: JA_COLORS[0],
  viColor: VI_COLORS[0],
  backdrop: 90,
  position: "top",
};

export function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>;
    const pick = <K extends keyof Prefs>(k: K, ok: (v: Prefs[K]) => boolean): Prefs[K] =>
      typeof raw[k] === typeof DEFAULT_PREFS[k] && ok(raw[k] as Prefs[K]) ? (raw[k] as Prefs[K]) : DEFAULT_PREFS[k];
    const any = () => true;
    const between = (a: number, b: number) => (v: number) => v >= a && v <= b;
    return {
      speed: pick("speed", (v) => SPEEDS.includes(v)),
      repeats: pick("repeats", (v) => REPEATS.includes(v)),
      autoPause: pick("autoPause", any),
      pauseOnLookup: pick("pauseOnLookup", any),
      furigana: pick("furigana", any),
      romaji: pick("romaji", any),
      show: pick("show", (v) => SHOWS.some((s) => s.value === v)),
      jaSize: pick("jaSize", between(16, 48)),
      viSize: pick("viSize", between(12, 32)),
      jaColor: pick("jaColor", (v) => JA_COLORS.includes(v)),
      viColor: pick("viColor", (v) => VI_COLORS.includes(v)),
      backdrop: pick("backdrop", between(0, 100)),
      position: pick("position", (v) => v === "top" || v === "bottom"),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function storePrefs(p: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable */
  }
}

const pill = (on: boolean) =>
  `rounded-full border px-3 py-1 text-xs font-medium transition ${
    on ? "border-cyan-400 bg-cyan-400/15 text-cyan-300" : "border-white/20 text-slate-300 hover:bg-white/10"
  }`;

/** The player's settings sheet (display, subtitle look, speed, loops). */
export function SettingsPanel({ prefs, onChange, children }: { prefs: Prefs; onChange: (patch: Partial<Prefs>) => void; children?: ReactNode }) {
  return (
    <div
      role="dialog"
      aria-label="Cài đặt trình phát"
      className="max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] space-y-4 overflow-y-auto rounded-2xl border border-white/15 bg-slate-900/95 p-4 text-slate-200 shadow-2xl backdrop-blur"
    >
      <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Cài đặt</p>
      <div className="flex flex-wrap gap-2">
        {SHOWS.map((s) => (
          <button key={s.value} type="button" className={pill(prefs.show === s.value)} onClick={() => onChange({ show: s.value })}>
            {s.label}
          </button>
        ))}
        <button type="button" className={pill(prefs.furigana)} aria-pressed={prefs.furigana} onClick={() => onChange({ furigana: !prefs.furigana })}>
          Furigana
        </button>
        <button type="button" className={pill(prefs.romaji)} aria-pressed={prefs.romaji} onClick={() => onChange({ romaji: !prefs.romaji })}>
          Romaji
        </button>
      </div>

      <Group title="Phụ đề JA">
        <Slider label="Cỡ chữ" min={16} max={48} value={prefs.jaSize} unit="px" onChange={(jaSize) => onChange({ jaSize })} />
        <Swatches label="Màu chữ" colors={JA_COLORS} value={prefs.jaColor} onChange={(jaColor) => onChange({ jaColor })} />
        <Slider label="Độ đậm nền" min={0} max={100} value={prefs.backdrop} unit="%" onChange={(backdrop) => onChange({ backdrop })} />
      </Group>
      <Group title="Bản dịch VI">
        <Slider label="Cỡ chữ" min={12} max={32} value={prefs.viSize} unit="px" onChange={(viSize) => onChange({ viSize })} />
        <Swatches label="Màu chữ" colors={VI_COLORS} value={prefs.viColor} onChange={(viColor) => onChange({ viColor })} />
      </Group>
      <Group title="Vị trí phụ đề">
        <div className="flex gap-2">
          <button type="button" className={pill(prefs.position === "top")} onClick={() => onChange({ position: "top" })}>
            Trên video
          </button>
          <button type="button" className={pill(prefs.position === "bottom")} onClick={() => onChange({ position: "bottom" })}>
            Dưới video
          </button>
        </div>
      </Group>
      <Group title="Tốc độ phát">
        <div className="flex flex-wrap gap-2">
          {SPEEDS.map((s) => (
            <button key={s} type="button" className={pill(prefs.speed === s)} onClick={() => onChange({ speed: s })}>
              {s}×
            </button>
          ))}
        </div>
      </Group>
      <Group title="Mỗi câu phát">
        <div className="flex flex-wrap gap-2">
          {REPEATS.map((n) => (
            <button key={n} type="button" className={pill(prefs.repeats === n)} onClick={() => onChange({ repeats: n })}>
              {n === 0 ? "Lặp mãi" : `${n} lần`}
            </button>
          ))}
        </div>
      </Group>
      {children}
      <div className="space-y-3 border-t border-white/10 pt-3">
        <Switch label="Tự dừng sau mỗi câu" on={prefs.autoPause} onChange={(autoPause) => onChange({ autoPause })} />
        <Switch label="Tự dừng video khi tra từ" on={prefs.pauseOnLookup} onChange={(pauseOnLookup) => onChange({ pauseOnLookup })} />
      </div>
    </div>
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2 border-t border-white/10 pt-3">
      <p className="text-sm font-semibold">{title}</p>
      {children}
    </div>
  );
}

function Slider({ label, min, max, value, unit, onChange }: { label: string; min: number; max: number; value: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-3 text-xs text-slate-400">
      <span className="w-20 shrink-0">{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-1.5 flex-1 accent-pink-500" />
      <span className="w-10 text-right tabular-nums">
        {value}
        {unit}
      </span>
    </label>
  );
}

function Swatches({ label, colors, value, onChange }: { label: string; colors: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-3 text-xs text-slate-400">
      <span className="w-20 shrink-0">{label}</span>
      <span className="flex gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${label} ${c}`}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={`size-6 rounded-full border-2 ${value === c ? "border-cyan-400 ring-2 ring-cyan-400/40" : "border-white/20"}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </span>
    </div>
  );
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between text-sm">
      <span>{label}</span>
      <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${on ? "bg-cyan-500" : "bg-white/15"}`}>
        <span className={`size-5 rounded-full bg-white transition ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}
