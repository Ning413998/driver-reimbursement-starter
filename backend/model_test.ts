import { deepStrictEqual, doesNotMatch, match, ok, strictEqual } from "node:assert/strict";
import { createRecognitionModel, MAX_IMAGE_BYTES, validateImage } from "./model.ts";

const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB9sAAAAASUVORK5CYII=";

const environment: Record<string, string> = {
  LLM_API_KEY: "model-test-key",
  LLM_BASE_URL: "http://127.0.0.1:12345/v1/",
  LLM_TEXT_MODEL: "test-text",
  LLM_VISION_MODEL: "test-vision",
};

function completion(content: string): Response {
  return Response.json({ choices: [{ message: { content } }] });
}

Deno.test("图片识别限制格式、Base64 和字节数", () => {
  strictEqual(validateImage("image/png", png), true);
  strictEqual(validateImage("image/jpeg", png), false);
  strictEqual(validateImage("image/svg+xml", png), false);
  strictEqual(validateImage("image/png", png.slice(1)), false);
  const paddedJpeg = "\xff\xd8\xff" + "a".repeat(MAX_IMAGE_BYTES - 3);
  strictEqual(validateImage("image/jpeg", btoa(paddedJpeg)), true);
  strictEqual(validateImage("image/jpeg", btoa(paddedJpeg + "a")), false);
});

Deno.test("文本和图片分别使用指定模型并接收自定义识别要求", async () => {
  const message = "周五在学校读书会讨论《海底两万里》";
  const textInstructions = "返回 activity 和 book 字段";
  const imageInstructions = "提取标牌的 title 和 floor 字段";
  const model = createRecognitionModel({
    readEnvironment: (name) => environment[name],
    fetch: (url, options) => {
      strictEqual(url, "http://127.0.0.1:12345/v1/chat/completions");
      strictEqual(options?.method, "POST");
      strictEqual(options?.redirect, "error");
      ok(options?.signal instanceof AbortSignal);
      strictEqual(new Headers(options?.headers).get("authorization"), "Bearer model-test-key");
      const body = JSON.parse(String(options?.body));
      strictEqual(body.messages[0].role, "system");
      strictEqual(body.messages[1].role, "user");
      doesNotMatch(body.messages[0].content, /activity|title|海底两万里/u);
      if (body.model === "test-vision") {
        deepStrictEqual(body.messages[1].content, [
          { type: "text", text: JSON.stringify({ instructions: imageInstructions }) },
          { type: "image_url", image_url: { url: `data:image/png;base64,${png}` } },
        ]);
        return Promise.resolve(completion(
          '```json\n{"title":"阅览室","floor":2}\n```',
        ));
      }
      strictEqual(body.model, "test-text");
      deepStrictEqual(JSON.parse(body.messages[1].content), {
        message,
        instructions: textInstructions,
      });
      return Promise.resolve(completion(JSON.stringify({
        activity: "学校读书会",
        book: "海底两万里",
      })));
    },
  });

  deepStrictEqual(await model.recognizeText(message, textInstructions), {
    activity: "学校读书会",
    book: "海底两万里",
  });
  deepStrictEqual(await model.recognizeImage("image/png", png, imageInstructions), {
    title: "阅览室",
    floor: 2,
  });
});

Deno.test("默认文本摘要和图片识字均返回 text 字段", async () => {
  const model = createRecognitionModel({
    readEnvironment: (name) => environment[name],
    fetch: (_url, options) => {
      const body = JSON.parse(String(options?.body));
      if (body.model === "test-vision") {
        match(body.messages[0].content, /原文写入 text 字段/u);
        deepStrictEqual(JSON.parse(body.messages[1].content[0].text), {});
        return Promise.resolve(completion('{"text":"阅览室"}'));
      }
      match(body.messages[0].content, /摘要写入 text 字段/u);
      deepStrictEqual(JSON.parse(body.messages[1].content), { message: "明晚举行读书会" });
      return Promise.resolve(completion('{"text":"明晚有读书会。"}'));
    },
  });
  deepStrictEqual(await model.recognizeText("明晚举行读书会"), { text: "明晚有读书会。" });
  deepStrictEqual(await model.recognizeImage("image/png", png), { text: "阅览室" });
});

Deno.test("无配置、非对象响应和超时返回 null，无识别字段时保留空对象", async () => {
  const unconfigured = createRecognitionModel({
    readEnvironment: () => undefined,
    fetch: () => {
      throw new Error("Must never call an unconfigured provider");
    },
  });
  strictEqual(await unconfigured.recognizeText("明晚举行读书会"), null);

  let respond = (): Promise<Response> => Promise.resolve(completion("{}"));
  const model = createRecognitionModel({
    readEnvironment: (name) => environment[name],
    timeoutMs: 10,
    fetch: (_url, options) => {
      const signal = options?.signal;
      return new Promise((resolve, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
        respond().then(resolve, reject);
      });
    },
  });
  deepStrictEqual(await model.recognizeImage("image/png", png), {});
  respond = () => Promise.resolve(new Response(null, { status: 401 }));
  strictEqual(await model.recognizeImage("image/png", png), null);
  for (const content of ["invalid model JSON", "[]", "null", '"text"']) {
    respond = () => Promise.resolve(completion(content));
    strictEqual(await model.recognizeImage("image/png", png), null);
  }
  respond = () => Promise.resolve(new Response(" ".repeat(300_000)));
  strictEqual(await model.recognizeImage("image/png", png), null);
  respond = () => new Promise(() => {});
  const keepAlive = setTimeout(() => {}, 100);
  try {
    strictEqual(await model.recognizeImage("image/png", png), null);
  } finally {
    clearTimeout(keepAlive);
  }
});
