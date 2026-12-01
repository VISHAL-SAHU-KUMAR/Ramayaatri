import type {
  AutomaticSpeechRecognitionPipeline,
  ProgressInfo,
  TextGenerationPipeline,
} from "@huggingface/transformers";

export type LocalModelId = "whisper" | "qwen";
export type ModelProgress = (progress: number, detail: string) => void;

export interface LocalModelInfo {
  id: LocalModelId;
  repo: string;
  title: string;
  purpose: string;
  size: string;
  dtype: "q4" | "q4f16";
  task: "automatic-speech-recognition" | "text-generation";
}

export const localModelCatalog: LocalModelInfo[] = [
  {
    id: "whisper",
    repo: "onnx-community/whisper-tiny",
    title: "Whisper Tiny Multilingual",
    purpose: "Private offline Hindi and multilingual voice transcription.",
    size: "About 120 MB",
    dtype: "q4",
    task: "automatic-speech-recognition",
  },
  {
    id: "qwen",
    repo: "onnx-community/Qwen2.5-0.5B-Instruct",
    title: "Qwen2.5 0.5B Instruct",
    purpose: "Local Hindi, English and Hinglish travel conversation.",
    size: "About 480 MB",
    dtype: "q4f16",
    task: "text-generation",
  },
];

type RuntimePipeline = TextGenerationPipeline | AutomaticSpeechRecognitionPipeline;

interface LoadedPipeline {
  id: LocalModelId;
  pipeline: RuntimePipeline;
}

interface ModelReceipt {
  testedAt: number;
  runtimeVersion: string;
}

const modelReceiptKey = "ramayaatri.local-model-receipts.v1";
const modelCacheName = "transformers-cache";
let loaded: LoadedPipeline | null = null;
let downloadAbort: AbortController | null = null;
let downloadBusy = false;
let inferenceQueue: Promise<void> = Promise.resolve();
let unloadTimeout: number | null = null;

function runSequentially<T>(operation: () => Promise<T>): Promise<T> {
  const result = inferenceQueue.then(operation, operation);
  inferenceQueue = result.then(() => undefined, () => undefined);
  return result;
}

function announceModelChange(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("ramayaatri-model-change"));
}

function readReceipts(): Partial<Record<LocalModelId, ModelReceipt>> {
  try {
    return JSON.parse(localStorage.getItem(modelReceiptKey) ?? "{}") as Partial<Record<LocalModelId, ModelReceipt>>;
  } catch {
    return {};
  }
}

function writeReceipts(receipts: Partial<Record<LocalModelId, ModelReceipt>>): void {
  localStorage.setItem(modelReceiptKey, JSON.stringify(receipts));
}

function infoFor(id: LocalModelId): LocalModelInfo {
  const info = localModelCatalog.find((item) => item.id === id);
  if (!info) throw new Error("Unknown local model.");
  return info;
}

function handleProgress(callback: ModelProgress, info: ProgressInfo): void {
  if (info.status === "progress_total") {
    callback(info.progress, info.total ? `${(info.loaded / 1024 / 1024).toFixed(0)} MB of ${(info.total / 1024 / 1024).toFixed(0)} MB` : "Preparing model files");
  } else if (info.status === "initiate" || info.status === "download") {
    callback(0, `Preparing ${info.file}`);
  } else if (info.status === "ready") {
    callback(100, "Model files loaded");
  }
}

async function hasCachedWeights(info: LocalModelInfo): Promise<boolean> {
  if (!("caches" in globalThis)) return false;
  const cache = await caches.open(modelCacheName);
  const keys = await cache.keys();
  const cachedUrls = keys.map((request) => request.url).filter((url) => url.includes(info.repo));
  if (info.id === "qwen") return cachedUrls.some((url) => url.includes("model_q4f16.onnx"));
  return cachedUrls.some((url) => url.includes("encoder_model_q4.onnx"))
    && cachedUrls.some((url) => url.includes("decoder_model_merged_q4.onnx"));
}

async function createPipeline(
  id: LocalModelId,
  progress: ModelProgress,
  localOnly: boolean,
): Promise<RuntimePipeline> {
  const info = infoFor(id);
  const transformers = await import("@huggingface/transformers");
  transformers.env.useBrowserCache = true;
  transformers.env.useWasmCache = true;
  transformers.env.allowRemoteModels = !localOnly;

  const supportsWebGpu = async () => {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown | null> } }).gpu;
    if (!gpu) return false;
    try {
      return Boolean(await gpu.requestAdapter());
    } catch {
      return false;
    }
  };
  const options = (device: "wasm" | "webgpu") => ({
    dtype: info.dtype,
    device,
    local_files_only: localOnly,
    progress_callback: (event: ProgressInfo) => handleProgress(progress, event),
  });
  const attempt = async (device: "wasm" | "webgpu") => {
    if (id === "whisper") {
      return transformers.pipeline("automatic-speech-recognition", info.repo, options(device));
    }
    return transformers.pipeline("text-generation", info.repo, options(device));
  };
  if (await supportsWebGpu()) {
    try {
      return await attempt("webgpu");
    } catch {
      progress(0, "WebGPU could not initialize; trying the WebAssembly runtime.");
    }
  }
  return attempt("wasm");
}

function probePrompt(): string {
  return "Reply with the single word READY.";
}

async function testPipeline(id: LocalModelId, instance: RuntimePipeline): Promise<void> {
  if (id === "qwen") {
    const generator = instance as TextGenerationPipeline;
    const result = await generator(
      [{ role: "user", content: probePrompt() }],
      { max_new_tokens: 8, do_sample: false },
    );
    const generated = result[0]?.generated_text;
    const content = generated?.[generated.length - 1]?.content;
    const output = typeof content === "string"
      ? content
      : content?.map((part) => part.type === "text" ? part.text : "").join("") ?? "";
    if (!output.trim()) throw new Error("The language model loaded but its offline inference check returned no output.");
    return;
  }

  const transcriber = instance as AutomaticSpeechRecognitionPipeline;
  await transcriber(new Float32Array(16000), { language: "hindi", task: "transcribe" });
}

export async function isLocalModelReady(id: LocalModelId): Promise<boolean> {
  const receipt = readReceipts()[id];
  if (!receipt || !navigator.onLine && !("caches" in globalThis)) return false;
  return hasCachedWeights(infoFor(id));
}

export async function installAndTestModel(id: LocalModelId, progress: ModelProgress): Promise<void> {
  if (downloadBusy) throw new Error("Another local model operation is already in progress.");
  downloadBusy = true;
  downloadAbort = new AbortController();
  let transformers: typeof import("@huggingface/transformers") | null = null;
  let originalFetch: ((input: string | URL, init?: RequestInit) => Promise<Response>) | null = null;

  try {
    const runtime = await import("@huggingface/transformers");
    transformers = runtime;
    originalFetch = runtime.env.fetch;
    const controller = downloadAbort;
    runtime.env.fetch = (input, init) => originalFetch!(input, { ...init, signal: controller?.signal ?? init?.signal });
    await runSequentially(async () => {
      await unloadLoadedModel();
      progress(0, "Downloading model files; this can take a while.");
      const instance = await createPipeline(id, progress, false);
      try {
        progress(98, "Running a local inference check.");
        await testPipeline(id, instance);
        if (!(await hasCachedWeights(infoFor(id)))) {
          throw new Error("The model ran, but its quantized weights were not saved to browser storage. Check available storage and try again.");
        }
        const receipts = readReceipts();
        receipts[id] = { testedAt: Date.now(), runtimeVersion: runtime.env.version };
        writeReceipts(receipts);
        progress(100, "Downloaded and tested for local inference.");
      } finally {
        await instance.dispose();
      }
    });
  } finally {
    try {
      if (transformers && originalFetch) transformers.env.fetch = originalFetch;
    } finally {
      downloadAbort = null;
      downloadBusy = false;
    }
  }
}

export function pauseModelDownload(): void {
  downloadAbort?.abort();
}

async function loadLocalModelInternal(id: LocalModelId, progress: ModelProgress): Promise<void> {
  if (!(await isLocalModelReady(id))) throw new Error("This model is not installed and tested yet. Open AI Models while connected to download it first.");
  if (loaded?.id !== id) {
    await unloadLoadedModel();
    let instance: RuntimePipeline | null = null;
    try {
      instance = await createPipeline(id, progress, true);
      await testPipeline(id, instance);
      loaded = { id, pipeline: instance };
      announceModelChange();
      scheduleIdleUnload();
    } catch (error) {
      if (instance) await instance.dispose();
      throw error;
    }
  }
}

export async function loadLocalModel(id: LocalModelId, progress: ModelProgress = () => undefined): Promise<void> {
  await runSequentially(() => loadLocalModelInternal(id, progress));
}

export function getLoadedModelId(): LocalModelId | null {
  return loaded?.id ?? null;
}

async function unloadLoadedModel(): Promise<void> {
  if (unloadTimeout !== null) window.clearTimeout(unloadTimeout);
  unloadTimeout = null;
  if (!loaded) return;
  const previous = loaded;
  loaded = null;
  try {
    await previous.pipeline.dispose();
  } finally {
    announceModelChange();
  }
}

function scheduleIdleUnload(): void {
  if (unloadTimeout !== null) window.clearTimeout(unloadTimeout);
  unloadTimeout = window.setTimeout(() => {
    void runSequentially(unloadLoadedModel).catch((error: unknown) => {
      console.error("Ramayaatri could not release an idle local model.", error);
    });
  }, 5 * 60 * 1000);
}

export async function unloadLocalModel(): Promise<void> {
  await runSequentially(unloadLoadedModel);
}

export async function deleteLocalModel(id: LocalModelId): Promise<void> {
  if (downloadBusy) throw new Error("Pause the active model download before deleting model files.");
  await runSequentially(async () => {
    if (loaded?.id === id) await unloadLoadedModel();
    if (!("caches" in globalThis)) throw new Error("This browser does not support persistent Cache Storage for local models.");

    const info = infoFor(id);
    const cache = await caches.open(modelCacheName);
    const keys = await cache.keys();
    await Promise.all(keys
      .filter((request) => request.url.includes(info.repo))
      .map((request) => cache.delete(request)));
    const receipts = readReceipts();
    delete receipts[id];
    writeReceipts(receipts);
  });
}

export async function generateLocalReply(
  userText: string,
  history: Array<{ role: "user" | "assistant"; text: string }>,
  context: { language: string; destination: string; remainingBudget: number },
): Promise<string> {
  return runSequentially(async () => {
    await loadLocalModelInternal("qwen", () => undefined);
    const generator = loaded?.pipeline as TextGenerationPipeline | undefined;
    if (!generator) throw new Error("The local language model could not be loaded.");
    const recent = history.slice(-6).map((message) => ({ role: message.role, content: message.text }));
    const language = context.language === "en-IN" ? "English" : context.language === "hi" ? "natural Hindi-English Hinglish" : "Hindi";
    const messages = [
      {
        role: "system" as const,
        content: `You are Ramayaatri, a concise, friendly India travel companion. Reply in ${language}. The trip destination is ${context.destination} and the remaining user-entered budget is ₹${context.remainingBudget}. Keep answers short and practical. Never claim live maps, current prices, business availability, opening hours, or verified services. Mark any fare or price as an estimate and ask one short question when critical details are missing. Do not give medical diagnoses.`,
      },
      ...recent,
      { role: "user" as const, content: userText },
    ];
    const result = await generator(messages, { max_new_tokens: 112, do_sample: false });
    const answer = result[0]?.generated_text;
    const content = answer?.[answer.length - 1]?.content;
    const reply = typeof content === "string"
      ? content.trim()
      : content?.map((part) => part.type === "text" ? part.text : "").join("").trim() ?? "";
    scheduleIdleUnload();
    return reply;
  });
}

export async function transcribeLocalAudio(blob: Blob, language: string): Promise<string> {
  return runSequentially(async () => {
    await loadLocalModelInternal("whisper", () => undefined);
    const transcriber = loaded?.pipeline as AutomaticSpeechRecognitionPipeline | undefined;
    if (!transcriber) throw new Error("The local speech model could not be loaded.");

    const audioContext = new AudioContext();
    try {
      const decoded = await audioContext.decodeAudioData(await blob.arrayBuffer());
      const mono = new Float32Array(decoded.length);
      for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
        const source = decoded.getChannelData(channel);
        for (let index = 0; index < source.length; index += 1) mono[index] += source[index] / decoded.numberOfChannels;
      }
      const ratio = decoded.sampleRate / 16000;
      const output = new Float32Array(Math.floor(mono.length / ratio));
      for (let index = 0; index < output.length; index += 1) {
        const sourceIndex = index * ratio;
        const left = Math.floor(sourceIndex);
        const fraction = sourceIndex - left;
        output[index] = (mono[left] ?? 0) * (1 - fraction) + (mono[left + 1] ?? mono[left] ?? 0) * fraction;
      }
      const options = {
        task: "transcribe" as const,
        ...(language === "en-IN" ? { language: "english" } : language === "hi-IN" ? { language: "hindi" } : {}),
      };
      const result = await transcriber(output, options);
      scheduleIdleUnload();
      return result.text.trim();
    } finally {
      await audioContext.close();
    }
  });
}
