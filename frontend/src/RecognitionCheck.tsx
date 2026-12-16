import { type FormEvent, useState } from "react";
import { describeError, type RecognitionResult, recognizeImage, recognizeText } from "./api.ts";
import { recognitionImageTypes } from "./recognitionImage.ts";

type Run = { state: "pending" } | { state: "done"; value: RecognitionResult | null } | {
  state: "error";
  message: string;
};
type Mode = "text" | "image";

function Output({ run }: { run: Run | undefined }) {
  if (!run) return null;
  if (run.state === "pending") return <p className="muted" role="status">识别中…</p>;
  if (run.state === "error") return <p className="error" role="alert">{run.message}</p>;
  if (run.value === null) {
    return <p className="notice" role="status">未获得识别结果。可以检查模型配置或换个输入重试。</p>;
  }
  return <pre role="status">{JSON.stringify(run.value, null, 2)}</pre>;
}

export function RecognitionCheck() {
  const [runs, setRuns] = useState<Partial<Record<Mode, Run>>>({});
  const [instructions, setInstructions] = useState("");

  async function check(mode: Mode, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (runs[mode]?.state === "pending") return;
    const input = new FormData(event.currentTarget);
    setRuns((previous) => ({ ...previous, [mode]: { state: "pending" } }));
    try {
      const requestInstructions = instructions.trim() || undefined;
      let value: RecognitionResult | null;
      if (mode === "text") {
        const message = String(input.get("message") ?? "").trim();
        if (!message) throw new Error("请输入要识别的文本。");
        value = await recognizeText(message, requestInstructions);
      } else {
        const file = input.get("image");
        if (!(file instanceof File) || !file.size) throw new Error("请选择图片。");
        value = await recognizeImage(file, requestInstructions);
      }
      setRuns((previous) => ({ ...previous, [mode]: { state: "done", value } }));
    } catch (cause) {
      setRuns((previous) => ({
        ...previous,
        [mode]: { state: "error", message: describeError(cause) },
      }));
    }
  }

  return (
    <section className="panel" aria-labelledby="recognition-heading">
      <h2 id="recognition-heading">识别验证</h2>
      <div className="form">
        <label>
          提取要求（选填）
          <textarea
            rows={2}
            maxLength={2000}
            value={instructions}
            onChange={(event) => setInstructions(event.currentTarget.value)}
          />
        </label>
      </div>
      <div className="check-grid">
        <form className="check-card form" onSubmit={(event) => check("text", event)}>
          <label>
            文本
            <textarea name="message" rows={3} maxLength={1000} required />
          </label>
          <button type="submit" className="primary" disabled={runs.text?.state === "pending"}>
            识别文本
          </button>
          <Output run={runs.text} />
        </form>
        <form className="check-card form" onSubmit={(event) => check("image", event)}>
          <label>
            图片
            <input name="image" type="file" accept={recognitionImageTypes.join(",")} required />
          </label>
          <p className="muted file-hint">JPEG、PNG 或 WebP，最大 10 MiB</p>
          <button type="submit" className="primary" disabled={runs.image?.state === "pending"}>
            识别图片
          </button>
          <Output run={runs.image} />
        </form>
      </div>
    </section>
  );
}
