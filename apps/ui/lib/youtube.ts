/** The 11-character video id from a YouTube link (watch, youtu.be, shorts, embed) or a bare id. */
export function youtubeIdOf(input: string): string {
  const v = input.trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  const m = v.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : "";
}
