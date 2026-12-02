import { FormattedText } from "@/components/rich-text";

interface OptionBlock {
  mark: "right" | "wrong";
  no: string;
  head: string;
  details: string[];
}

const OPTION = /^\s*([✔✓✘✗✕])?\s*(\d)\s*[)）.]\s*(.*)$/;

/** Split an AI explanation ("✔ 2) …", "• Cấu trúc: …") into an intro and one block per option. */
function parse(text: string): { intro: string[]; options: OptionBlock[] } {
  const intro: string[] = [];
  const options: OptionBlock[] = [];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (!line.trim()) continue;
    const m = OPTION.exec(line);
    if (m) {
      options.push({ mark: m[1] === "✔" || m[1] === "✓" ? "right" : "wrong", no: m[2], head: m[3].trim(), details: [] });
    } else if (options.length) {
      options[options.length - 1].details.push(line.trim().replace(/^[•\-–*]\s*/, ""));
    } else {
      intro.push(line.trim());
    }
  }
  return { intro, options };
}

/** "Cấu trúc: …" → bold label + text. */
function Detail({ line }: { line: string }) {
  const m = /^([^:：]{2,24})[:：]\s*(.+)$/.exec(line);
  return (
    <li className="flex gap-2">
      <span aria-hidden="true" className="mt-[0.7em] size-1 shrink-0 rounded-full bg-[var(--muted-foreground)]" />
      <span className="min-w-0 break-words">
        {m ? (
          <>
            <span className="font-semibold text-[var(--foreground)]">{m[1]}: </span>
            <FormattedText text={m[2]} />
          </>
        ) : (
          <FormattedText text={line} />
        )}
      </span>
    </li>
  );
}

/** A readable explanation: one card per option (green = answer, red = wrong), details as bullets. */
export function ExplainView({ text, className = "" }: { text: string; className?: string }) {
  const { intro, options } = parse(text);
  if (options.length === 0) {
    return (
      <p className={`whitespace-pre-wrap break-words text-sm leading-7 text-[var(--foreground)] ${className}`}>
        <FormattedText text={text} />
      </p>
    );
  }
  return (
    <div className={`space-y-2 text-sm leading-7 ${className}`}>
      {intro.map((l, i) => (
        <p key={i} className="text-[var(--muted-foreground)]">
          <FormattedText text={l} />
        </p>
      ))}
      {options.map((o, i) => {
        const right = o.mark === "right";
        return (
          <div
            key={i}
            className={
              "rounded-xl border-l-4 px-3 py-2 " +
              (right ? "border-[#16a34a] bg-[color-mix(in_srgb,#16a34a_10%,transparent)]" : "border-[#ef4444] bg-[color-mix(in_srgb,#ef4444_8%,transparent)]")
            }
          >
            <p className="flex items-start gap-2 font-medium text-[var(--foreground)]">
              <span
                aria-label={right ? "đáp án đúng" : "đáp án sai"}
                className={"mt-1 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white " + (right ? "bg-[#16a34a]" : "bg-[#ef4444]")}
              >
                {o.no}
              </span>
              <span className="min-w-0 break-words" lang="ja">
                <FormattedText text={o.head} />
              </span>
            </p>
            {o.details.length > 0 && (
              <ul className="mt-1 space-y-0.5 pl-7 text-[var(--muted-foreground)]">
                {o.details.map((d, di) => (
                  <Detail key={di} line={d} />
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
