import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Cpu, Database, Download, Pause, Play, RotateCcw, ShieldCheck, Trash2, Unplug, X } from "lucide-react";
import {
  deleteLocalModel, getLoadedModelId, installAndTestModel, isLocalModelReady, localModelCatalog,
  loadLocalModel, pauseModelDownload, unloadLocalModel, type LocalModelId,
} from "../services/localModels";

interface ModelManagerProps {
  onClose: () => void;
}

type InstalledState = Record<LocalModelId, boolean>;

export default function ModelManager({ onClose }: ModelManagerProps) {
  const [installed, setInstalled] = useState<InstalledState>({ whisper: false });
  const [loadedId, setLoadedId] = useState<LocalModelId | null>(() => getLoadedModelId());
  const [busyId, setBusyId] = useState<LocalModelId | null>(null);
  const [downloadActive, setDownloadActive] = useState(false);
  const [pausedId, setPausedId] = useState<LocalModelId | null>(null);
  const [progress, setProgress] = useState(0);
  const [progressDetail, setProgressDetail] = useState("");
  const [error, setError] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  const [storage, setStorage] = useState<{ usage?: number; quota?: number }>({});
  const [deviceMemory] = useState(() => (navigator as Navigator & { deviceMemory?: number }).deviceMemory);

  async function refreshInstalled() {
    try {
      const whisper = await isLocalModelReady("whisper");
      setInstalled({ whisper });
      setLoadedId(getLoadedModelId());
    } catch (reason) {
      setInstalled({ whisper: false });
      setError(reason instanceof Error ? reason.message : "Local model storage could not be checked.");
    }
  }

  useEffect(() => {
    void refreshInstalled();
    void navigator.storage?.estimate().then(({ usage, quota }) => setStorage({ usage, quota })).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "Browser storage usage could not be checked.");
    });
    const handleOnline = () => setOnline(navigator.onLine);
    const handleModelChange = () => setLoadedId(getLoadedModelId());
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOnline);
    window.addEventListener("ramayaatri-model-change", handleModelChange);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOnline);
      window.removeEventListener("ramayaatri-model-change", handleModelChange);
    };
  }, []);

  async function install(id: LocalModelId) {
    setError("");
    setBusyId(id);
    setDownloadActive(true);
    setPausedId(null);
    setProgress(0);
    setProgressDetail("Starting model download");
    try {
      await installAndTestModel(id, (value, detail) => {
        setProgress(value);
        setProgressDetail(detail);
      });
      await refreshInstalled();
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") {
        setPausedId(id);
        setProgressDetail("Paused. Completed files remain saved; the current file may need to restart.");
      } else {
        setError(reason instanceof Error ? reason.message : "The model could not be downloaded or tested.");
      }
    } finally {
      setDownloadActive(false);
      setBusyId(null);
    }
  }

  async function toggleLoaded(id: LocalModelId) {
    setError("");
    setBusyId(id);
    try {
      if (loadedId === id) {
        await unloadLocalModel();
        setLoadedId(null);
      } else {
        await loadLocalModel(id, (value, detail) => {
          setProgress(value);
          setProgressDetail(detail);
        });
        setLoadedId(id);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The model could not be loaded for local inference.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: LocalModelId) {
    setError("");
    setBusyId(id);
    try {
      await deleteLocalModel(id);
      await refreshInstalled();
      setProgress(0);
      setProgressDetail("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The downloaded model files could not be removed.");
    } finally {
      setBusyId(null);
    }
  }

  const usedSpace = storage.usage !== undefined && storage.quota
    ? `${(storage.usage / 1024 ** 3).toFixed(1)} / ${(storage.quota / 1024 ** 3).toFixed(1)} GB used`
    : "Browser storage estimate unavailable";

  return (
    <div className="model-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="model-manager" role="dialog" aria-modal="true" aria-labelledby="model-manager-title">
        <header className="model-manager-header">
          <div className="model-manager-title"><span className="model-manager-icon"><Cpu size={21} /></span><div><div className="eyebrow">PRIVATE BY DESIGN</div><h2 id="model-manager-title">On-device AI models</h2></div></div>
          <button className="icon-button" onClick={onClose} aria-label="Close model manager"><X size={19} /></button>
        </header>
        <p className="model-manager-intro">Lightweight demo mode works without downloading anything. Public models need no Hugging Face token: install only what you choose. Model files stay in this browser’s separate cache; internet is needed for the initial download, and conversations are never sent to an AI service.</p>
        <div className={`model-connectivity ${online ? "" : "model-offline"}`}><span />{online ? "Online · model downloads available" : "Offline · only already-downloaded and tested models can run"}<span className="model-storage"><Database size={13} />{usedSpace}</span></div>
        {!online && <div className="model-offline-warning"><Unplug size={16} /><span>No model files are downloaded automatically. Connect once to download and test a model before using it offline.</span></div>}
        {deviceMemory !== undefined && deviceMemory < 4 && <div className="model-offline-warning"><AlertTriangle size={16} /><span>This browser reports under 4 GB device memory. Local speech or future generative models may be slow or fail to load; the download size is not the memory required for inference.</span></div>}
        {error && <div className="error-banner model-error" role="alert"><AlertTriangle size={16} /><span>{error}</span><button aria-label="Dismiss model error" onClick={() => setError("")}><X size={14} /></button></div>}

        <div className="model-list">
          {localModelCatalog.map((model) => <article className="model-card" key={model.id}>
            <div className="model-card-heading"><span className="model-symbol">{model.id === "whisper" ? "Aa" : "✳"}</span><div><h3>{model.title}</h3><span>{model.task === "text-generation" ? "Conversation · Q4F16 ONNX" : "Multilingual speech-to-text · Q4 ONNX"}</span></div><span className={`model-state ${installed[model.id] ? "model-installed" : ""}`}>{installed[model.id] ? <><CheckCircle2 size={13} /> Tested</> : online ? "Not installed" : "Not available offline"}</span></div>
            <p>{model.purpose}</p>
            <div className="model-meta"><span>Estimated download <b>{model.size}</b></span><span>Runtime <b>WebGPU if available · WASM fallback</b></span><span>Source <a href={`https://huggingface.co/${model.repo}`} target="_blank" rel="noreferrer">Hugging Face model card ↗</a></span></div>
            {busyId === model.id && <div className="model-progress-area"><div className="model-progress-track"><span style={{ width: `${progress}%` }} /></div><div><span>{progressDetail || "Preparing"}</span><b>{Math.round(progress)}%</b></div></div>}
            {pausedId === model.id && <p className="model-paused-note">Paused. Completed files remain saved; the current file may need to restart.</p>}
            <div className="model-actions">
              {!installed[model.id]
                ? <button className="model-action-primary" onClick={() => void install(model.id)} disabled={!online || busyId !== null}>{pausedId === model.id ? <RotateCcw size={14} /> : <Download size={14} />}{pausedId === model.id ? "Resume download" : "Download and test"}</button>
                : <button className="model-action-primary" onClick={() => void toggleLoaded(model.id)} disabled={busyId !== null}>{loadedId === model.id ? <Unplug size={14} /> : <Play size={14} />}{loadedId === model.id ? "Unload from memory" : "Load for inference"}</button>}
              {downloadActive && busyId === model.id && <button className="model-action-secondary" onClick={() => { pauseModelDownload(); setProgressDetail("Stopping current file…"); }}><Pause size={14} /> Pause</button>}
              {installed[model.id] && <button className="model-action-secondary model-delete" onClick={() => void remove(model.id)} disabled={busyId !== null}><Trash2 size={14} /> Delete files</button>}
            </div>
          </article>)}

          <article className="model-card model-unavailable">
            <div className="model-card-heading"><span className="model-symbol">RL</span><div><h3>ReasonLite 0.6B</h3><span>AMD open-source reasoning model</span></div><span className="model-state model-unavailable-state">Browser conversion required</span></div>
            <p>The public ReasonLite repository provides Safetensors and GGUF weights, but no browser-ready ONNX/Transformers.js release is published. GGUF also needs a compatible WebAssembly/WebGPU llama runtime. This app does not pretend the model is installed or run it remotely.</p>
            <div className="model-unavailable-note"><AlertTriangle size={14} /><span>For a future browser build, convert and quantize ReasonLite into redistributable ONNX or integrate a compatible GGUF runtime. Until then, the built-in offline travel guide remains active.</span></div>
          </article>

          <article className="model-card model-unavailable">
            <div className="model-card-heading"><span className="model-symbol">अ↔A</span><div><h3>IndicTrans2 Distilled 200M</h3><span>On-demand regional translation</span></div><span className="model-state model-unavailable-state">Unavailable</span></div>
            <p>Not offered as a browser-ready ONNX model by the referenced repository. Its files require gated access and a Python/PyTorch runtime, so this app will not download it or claim local neural translation.</p>
            <div className="model-unavailable-note"><AlertTriangle size={14} />Use the clearly labelled phrasebook examples until a compatible, redistributable browser model is available.</div>
          </article>
        </div>
        <footer className="model-manager-footer"><span><ShieldCheck size={14} /> Model inference stays on this device.</span><span>App-shell cache and AI-model cache are separate.</span></footer>
      </section>
    </div>
  );
}
