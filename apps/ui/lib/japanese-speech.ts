"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Japanese speech via the browser's speechSynthesis, using the best installed
 * ja voice (voices load asynchronously, so we re-pick on `voiceschanged`).
 * Shared by the flashcard study session and the Shadowing practice page.
 */

/**
 * Text to actually speak. For "猫 (ねこ)" the kana reading inside the
 * brackets is spoken instead of the kanji — synthesisers misread kanji far
 * more often than kana.
 */
export function speechText(text: string): string {
  const m = text.match(/[（(]\s*([ぁ-ゟ゠-ヿー・\s]+?)\s*[）)]/);
  return m ? m[1] : text.replace(/[（(][^）)]*[）)]/g, "").trim() || text;
}

/** Rank an installed voice for Japanese; higher = more natural-sounding. */
function voiceScore(v: SpeechSynthesisVoice): number {
  if (!v.lang.toLowerCase().replace("_", "-").startsWith("ja")) return -1;
  const n = v.name.toLowerCase();
  let score = 1;
  if (/natural|neural/.test(n)) score += 10; // Edge: Microsoft Nanami/Keita Online (Natural)
  if (/online/.test(n)) score += 6;
  if (/google/.test(n)) score += 5;
  if (/premium|enhanced/.test(n)) score += 5; // macOS/iOS
  if (/kyoko|o-ren|nanami|keita|haruka|ayumi|sayaka/.test(n)) score += 2;
  if (!v.localService) score += 1; // network voices are usually higher quality
  return score;
}

function pickJapaneseVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices
    .map((v) => ({ v, score: voiceScore(v) }))
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score)[0]?.v;
}

/**
 * Speak one sentence through the best ja voice and report how it ended
 * (shadowing `tts` lessons drive their own repeat / pause logic from this).
 * Cancels whatever was speaking. Returns `false` when speech is unsupported.
 */
export function speakJapaneseOnce(text: string, rate: number, onDone: (ok: boolean) => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utter = new SpeechSynthesisUtterance(speechText(text));
  utter.lang = "ja-JP";
  const voice = pickJapaneseVoice();
  if (voice) utter.voice = voice;
  utter.rate = rate;
  utter.onend = () => onDone(true);
  utter.onerror = () => onDone(false);
  synth.speak(utter);
  return true;
}

export interface JapaneseSpeech {
  supported: boolean;
  /**
   * Play text through the best ja voice. `rate` overrides the 0.85 default
   * (learners prefer a touch slower synthesis). `speakingId` identifies which
   * button is currently playing; tapping the same id again stops it.
   */
  speak: (id: string, text: string | string[], rate?: number) => void;
  speakingId: string | null;
}

export function useJapaneseSpeech(): JapaneseSpeech {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    synth.getVoices(); // kick off async voice loading (Chrome)
    return () => synth.cancel();
  }, [supported]);

  const speak = useCallback(
    (id: string, text: string | string[], rate = 0.85) => {
      if (!supported) return;
      const synth = window.speechSynthesis;
      if (synth.speaking && speakingId === id) {
        synth.cancel(); // tap again = stop
        setSpeakingId(null);
        return;
      }
      synth.cancel();
      const texts = Array.isArray(text) ? text : [text];
      const voice = pickJapaneseVoice();
      texts.forEach((t, i) => {
        const utter = new SpeechSynthesisUtterance(speechText(t));
        utter.lang = "ja-JP";
        if (voice) utter.voice = voice;
        utter.rate = rate; // a touch slower — clearer for learners
        utter.pitch = 1;
        if (i === 0) utter.onstart = () => setSpeakingId(id);
        const last = i === texts.length - 1;
        utter.onend = () => {
          if (last) setSpeakingId((cur) => (cur === id ? null : cur));
        };
        utter.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
        synth.speak(utter); // utterances queue, so they play one after another
      });
    },
    [supported, speakingId],
  );

  return { supported, speak, speakingId };
}
