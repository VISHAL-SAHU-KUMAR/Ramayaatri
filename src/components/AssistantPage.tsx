import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft, ArrowRight, Check, ChevronDown, CircleHelp, Compass, History,
  Languages, MapPin, Menu, MessageSquarePlus, MoreHorizontal, Pause,
  Send, Settings2, ShieldCheck, Sparkles, Volume2, Wallet, X, Mic, MicOff, Trash2, ArrowUpRight, LogOut, Cpu, Wifi, WifiOff,
  Utensils, ShieldAlert, CalendarDays, BadgeIndianRupee, ShoppingBag,
} from "lucide-react";
import Brand from "./Brand";
import { getAssistantReply } from "../services/assistant";
import { speak } from "../services/speech";
import { isLocalModelReady, transcribeLocalAudio } from "../services/localModels";
import ModelManager from "./ModelManager";
import {
  loadActiveConversation, loadConversations, loadExpenses, loadPreferences,
  saveActiveConversation, saveConversations, saveExpenses, savePreferences,
} from "../services/storage";
import type { ChatMessage, Expense, Language, SavedConversation, TripPreferences } from "../types";

interface AssistantPageProps {
  onHome: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  accountEmail?: string;
}

const welcomeMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "नमस्ते! Jaipur में आपका स्वागत है। मैं आपका local travel saathi हूँ। रास्ता पूछिए, कुछ translate करवाइए या अपना budget check कीजिए—बस बोलकर या लिखकर।",
  createdAt: 0,
};

const prompts = [
  "Mujhe Hawa Mahal jaana hai. Kaise jaun?",
  "Shopkeeper se Hindi mein baat karne mein help karo.",
  "Mera travel budget kitna bacha hai?",
];

const travelTools = [
  { icon: MapPin, title: "Getting around", prompt: "Mujhe Hawa Mahal jaana hai. Sabse sasta route batao." },
  { icon: Languages, title: "Local phrases", prompt: "Shopkeeper ko politely price kam karne ke liye kya bolun?" },
  { icon: ShoppingBag, title: "Bargaining help", prompt: "Ye bag 1500 rupaye ka hai. Kya price reasonable hai?" },
  { icon: Compass, title: "Heritage spots", prompt: "Mere aas-paas koi historical place hai?" },
  { icon: Utensils, title: "Food under ₹300", prompt: "Mujhe 300 rupaye ke andar authentic local food chahiye." },
  { icon: CalendarDays, title: "Plan a day", prompt: "Plan a one-day Jaipur outing for me." },
  { icon: BadgeIndianRupee, title: "Track spending", prompt: "Maine aaj 250 rupaye transport par kharch kiye." },
  { icon: BadgeIndianRupee, title: "Currency math", prompt: "Convert 20 USD at ₹83 per USD to INR." },
  { icon: ShieldAlert, title: "Safety & emergency", prompt: "What should I do in an emergency while travelling in India?" },
];

const languageNames: Record<Language, string> = { "hi-IN": "हिन्दी", "en-IN": "English", hi: "Hinglish" };

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function AssistantPage({ onHome, onSignIn, onSignOut, accountEmail }: AssistantPageProps) {
  const [preferences, setPreferences] = useState<TripPreferences>(() => loadPreferences());
  const [conversations, setConversations] = useState<SavedConversation[]>(() => loadConversations());
  const [activeId, setActiveId] = useState<string>(() => loadActiveConversation() ?? makeId());
  const existing = conversations.find((item) => item.id === activeId);
  const [messages, setMessages] = useState<ChatMessage[]>(existing?.messages ?? []);
  const [expenses, setExpenses] = useState<Expense[]>(() => loadExpenses());
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [speakingId, setSpeakingId] = useState("");
  const speechEnabled = true;
  const [savedConsent, setSavedConsent] = useState(() => loadPreferences().setupComplete);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingTimeoutRef = useRef<number | null>(null);
  const discardRecordingRef = useRef(false);
  const transcriptionRequestRef = useRef(0);
  const speechRequestRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const remainingBudget = Math.max(0, preferences.budget - expenses.reduce((sum, item) => sum + item.amount, 0));

  function stopRecording(discard: boolean, updateState = true) {
    discardRecordingRef.current = discard;
    if (discard) transcriptionRequestRef.current += 1;
    if (recordingTimeoutRef.current !== null) {
      window.clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    else recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
    if (discard) {
      recorderRef.current = null;
      recordingStreamRef.current = null;
      if (updateState) {
        setListening(false);
        setTranscribing(false);
      }
    }
  }

  function readOutLoud(messageId: string, text: string) {
    const requestId = speechRequestRef.current + 1;
    speechRequestRef.current = requestId;
    setSpeakingId(messageId);
    void speak(text, preferences.language, () => {
      if (speechRequestRef.current === requestId) setSpeakingId("");
    }, () => speechRequestRef.current === requestId).then((available) => {
      if (speechRequestRef.current !== requestId || available) return;
      setSpeakingId("");
      setError("No locally installed speech voice is available. Playback is disabled to keep spoken replies on this device.");
    }).catch((reason: unknown) => {
      if (speechRequestRef.current !== requestId) return;
      setSpeakingId("");
      setError(reason instanceof Error ? reason.message : "Local speech playback could not start.");
    });
  }

  useEffect(() => {
    if (savedConsent) savePreferences({ ...preferences, setupComplete: true });
  }, [preferences, savedConsent]);
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);
  useEffect(() => {
    saveExpenses(expenses);
  }, [expenses]);
  useEffect(() => {
    saveActiveConversation(activeId);
  }, [activeId]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, thinking]);
  useEffect(() => {
    const updateConnection = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);
  useEffect(() => () => {
    stopRecording(true, false);
    speechRequestRef.current += 1;
    window.speechSynthesis?.cancel();
  }, []);

  const formattedDate = useMemo(() => new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(new Date()), []);

  function updateMessages(next: ChatMessage[]) {
    setMessages(next);
    if (next.length === 0) {
      setConversations((old) => old.filter((item) => item.id !== activeId));
      return;
    }
    const firstUserText = next.find((item) => item.role === "user")?.text ?? "New conversation";
    setConversations((old) => {
      const saved: SavedConversation = {
        id: activeId,
        title: firstUserText.length > 32 ? `${firstUserText.slice(0, 32)}…` : firstUserText,
        updatedAt: Date.now(),
        messages: next,
      };
      return [saved, ...old.filter((item) => item.id !== activeId)].slice(0, 20);
    });
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || thinking) return;
    setError("");
    setDraft("");
    const userMessage: ChatMessage = { id: makeId(), role: "user", text, createdAt: Date.now() };
    const previous = messages.filter((item) => item.id !== "welcome");
    const contextMessages = [...previous, userMessage];
    updateMessages(contextMessages);
    setThinking(true);
    try {
      const result = await getAssistantReply(text, {
        messages: previous,
        language: preferences.language,
        destination: preferences.destination,
      }, remainingBudget);
      let replyText = result.text;
      if (result.requestLocation) {
        if (!navigator.geolocation) {
          replyText += "\n\nYour browser doesn’t support location access, so I can’t check where you are. The places above are general Jaipur suggestions.";
        } else {
          const locationStatus = await new Promise<string>((resolve) => {
            navigator.geolocation.getCurrentPosition(
              () => resolve("Location permission granted. This demo doesn’t query live nearby listings, so the suggestions above remain general Jaipur examples."),
              (locationError) => resolve(locationError.code === locationError.PERMISSION_DENIED
                ? "Location permission wasn’t granted. You can enable it in browser settings; the suggestions above are general Jaipur examples."
                : "I couldn’t access your location right now. The suggestions above are general Jaipur examples."),
              { timeout: 8000, maximumAge: 60000 },
            );
          });
          replyText += `\n\n${locationStatus}`;
        }
      }
      const assistantMessage: ChatMessage = {
        id: makeId(), role: "assistant", text: replyText, createdAt: Date.now(), demo: result.demo, source: result.source,
      };
      updateMessages([...contextMessages, assistantMessage]);
      if (result.expense) {
        const expense: Expense = { ...result.expense, id: makeId(), createdAt: Date.now() };
        setExpenses((old) => [expense, ...old]);
      }
      if (speechEnabled) readOutLoud(assistantMessage.id, replyText);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "The assistant is unavailable right now.";
      setError(`${message} Your message is still here—check your connection or try again.`);
    } finally {
      setThinking(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function toggleListening() {
    setError("");
    if (listening) {
      stopRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser cannot record audio locally. Use a supported browser or type your question; no cloud speech service will be used.");
      return;
    }
    void isLocalModelReady("whisper").then(async (ready) => {
      if (!ready) {
        setError("Download and test Whisper Tiny in AI Models before using private offline voice input. Typed questions work without a model.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recordingStreamRef.current = stream;
        const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : undefined;
        const recorder = new MediaRecorder(stream, preferredMime ? { mimeType: preferredMime } : undefined);
        const chunks: BlobPart[] = [];
        recorderRef.current = recorder;
        discardRecordingRef.current = false;
        recorder.ondataavailable = (event) => {
          if (event.data.size) chunks.push(event.data);
        };
        recorder.onerror = () => {
          setError("The local microphone recording failed. Check microphone permissions or type your question.");
          stopRecording(true);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((track) => track.stop());
          recordingStreamRef.current = null;
          recorderRef.current = null;
          if (recordingTimeoutRef.current !== null) {
            window.clearTimeout(recordingTimeoutRef.current);
            recordingTimeoutRef.current = null;
          }
          if (discardRecordingRef.current) return;
          setListening(false);
          setTranscribing(true);
          const audio = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
          const requestId = transcriptionRequestRef.current + 1;
          transcriptionRequestRef.current = requestId;
          void transcribeLocalAudio(audio, preferences.language)
            .then((transcript) => {
              if (transcriptionRequestRef.current !== requestId) return;
              if (!transcript) throw new Error("I couldn’t make out those words. Try again somewhere quieter or type your question.");
              setDraft(transcript);
              return sendMessage(transcript);
            })
            .catch((reason: unknown) => {
              if (transcriptionRequestRef.current === requestId) {
                setError(reason instanceof Error ? reason.message : "The local speech model could not transcribe that recording.");
              }
            })
            .finally(() => {
              if (transcriptionRequestRef.current === requestId) setTranscribing(false);
            });
        };
        recorder.start(250);
        setListening(true);
        recordingTimeoutRef.current = window.setTimeout(() => {
          if (recorder.state === "recording") recorder.stop();
        }, 30000);
      } catch (reason) {
        const permissionError = reason instanceof DOMException && reason.name === "NotAllowedError";
        const noDevice = reason instanceof DOMException && reason.name === "NotFoundError";
        setError(permissionError
          ? "Microphone permission was denied. Allow microphone access in browser settings; your recording stays on this device."
          : noDevice
            ? "No microphone was found. Connect a microphone or type your question."
            : "Couldn’t start a local microphone recording. Check browser permissions or type instead.");
      }
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not check local speech model availability."));
  }

  function newConversation() {
    stopRecording(true);
    speechRequestRef.current += 1;
    window.speechSynthesis?.cancel();
    setSpeakingId("");
    setMessages([]);
    setError("");
    setDraft("");
    setActiveId(makeId());
    setMobileMenu(false);
    inputRef.current?.focus();
  }

  function openConversation(item: SavedConversation) {
    stopRecording(true);
    speechRequestRef.current += 1;
    window.speechSynthesis?.cancel();
    setActiveId(item.id);
    setMessages(item.messages);
    setError("");
    setMobileMenu(false);
  }

  function changeLanguage(language: Language) {
    setPreferences((current) => ({ ...current, language }));
  }

  function playMessage(message: ChatMessage) {
    if (speakingId === message.id) {
      speechRequestRef.current += 1;
      window.speechSynthesis.cancel();
      setSpeakingId("");
      return;
    }
    readOutLoud(message.id, message.text);
  }

  const historyList = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="assistant-shell">
      {mobileMenu && <button className="mobile-backdrop" aria-label="Close menu" onClick={() => setMobileMenu(false)} />}
      <aside className={`assistant-sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand-row"><button className="brand-link" onClick={onHome} aria-label="Go to Ramayaatri home"><Brand compact /></button><button className="icon-button mobile-close" onClick={() => setMobileMenu(false)} aria-label="Close navigation"><X size={19} /></button></div>
        <button className="new-chat-button" onClick={newConversation}><MessageSquarePlus size={17} /> New conversation <span>⌘ K</span></button>
        <div className="sidebar-label">YOUR TRIP</div>
        <div className="sidebar-trip-card">
          <div className="trip-card-top"><span className="trip-pin"><MapPin size={16} /></span><button className="icon-button tiny" onClick={() => setSettingsOpen(true)} aria-label="Edit trip settings"><Settings2 size={16} /></button></div>
          <b>{preferences.destination}</b><span className="trip-date">{formattedDate} · Demo trip</span>
          <div className="mini-budget"><div><span>Trip budget</span><b>₹{remainingBudget.toLocaleString("en-IN")} <small>left</small></b></div><div className="budget-track"><span style={{ width: `${preferences.budget ? Math.min(100, (remainingBudget / preferences.budget) * 100) : 0}%` }} /></div></div>
        </div>
        <div className="sidebar-expenses">
          <div className="sidebar-expenses-heading"><span>LATEST SPENDING</span><Wallet size={13} /></div>
          {expenses.length === 0
            ? <p>No expenses yet. Tell me what you spent.</p>
            : expenses.slice(0, 3).map((expense) => <div className="sidebar-expense-item" key={expense.id}><span>{expense.category}</span><b>−₹{expense.amount.toLocaleString("en-IN")}</b></div>)}
        </div>
        <div className="sidebar-label history-label"><span>RECENT CONVERSATIONS</span><History size={14} /></div>
        <div className="history-list">
          {historyList.length === 0 ? <p className="history-empty">Your chats will show up here.</p> : historyList.map((item) => (
            <button key={item.id} className={`history-item ${activeId === item.id ? "history-active" : ""}`} onClick={() => openConversation(item)}>
              <MessageSquarePlus size={15} /><span>{item.title}</span><MoreHorizontal size={15} />
            </button>
          ))}
        </div>
        <div className="sidebar-shortcuts">
          <button onClick={() => setModelsOpen(true)}><Cpu size={17} /> AI models & offline setup</button>
          <button onClick={() => void sendMessage("Mere aas-paas koi historical place hai?")}><Compass size={17} /> Explore nearby</button>
          <button onClick={() => void sendMessage("Mera travel budget kitna bacha hai?")}><Wallet size={17} /> Trip budget</button>
        </div>
        <div className="sidebar-bottom">
          <div className="privacy-note"><ShieldCheck size={16} /><span>Your trip stays yours.<small>Saved privately on this device.</small></span></div>
          <div className="account-row"><span className="account-initial">{accountEmail ? accountEmail[0].toUpperCase() : "G"}</span><span className="account-label">{accountEmail ?? "Guest demo"}<small>{accountEmail ? "Local demo account" : "No account needed"}</small></span><button className="icon-button tiny" onClick={accountEmail ? onSignOut : onSignIn} aria-label={accountEmail ? "Sign out" : "Sign in"} title={accountEmail ? "Sign out" : "Sign in"}>{accountEmail ? <LogOut size={15} /> : <ArrowUpRight size={15} />}</button></div>
          <button className="sidebar-settings" onClick={() => setSettingsOpen(true)}><Settings2 size={17} /> Preferences <ChevronDown size={15} /></button>
        </div>
      </aside>

      <main className="assistant-main">
        <header className="assistant-topbar">
          <div className="topbar-mobile-left"><button className="icon-button menu-button" onClick={() => setMobileMenu(true)} aria-label="Open navigation"><Menu size={21} /></button><button className="brand-link mobile-brand" onClick={onHome}><Brand compact /></button></div>
          <button className="destination-chip" onClick={() => setSettingsOpen(true)}><MapPin size={15} /><span>{preferences.destination}</span><ChevronDown size={14} /></button>
          <div className="topbar-right">
            <span className={`connection-pill ${online ? "" : "connection-offline"}`}><span />{online ? <><Wifi size={13} /> Online</> : <><WifiOff size={13} /> Offline</>}</span>
            <label className="language-select"><Languages size={15} /><select aria-label="Conversation language" value={preferences.language} onChange={(event) => changeLanguage(event.target.value as Language)}>{Object.entries(languageNames).map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select><ChevronDown size={13} /></label>
            <button className="icon-button clear-button" onClick={newConversation} aria-label="Clear conversation" title="Start a new conversation"><Trash2 size={17} /></button>
            <button className="avatar-button" onClick={() => setSettingsOpen(true)} aria-label="Open trip preferences">A</button>
          </div>
        </header>

        <div className="chat-scroll">
          <section className={`chat-content ${messages.length ? "chat-content-active" : ""}`}>
            {messages.length === 0 ? (
              <div className="welcome-panel">
                <div className="welcome-eyebrow"><span className="welcome-spark"><Sparkles size={14} /></span> YOUR JAIPUR TRAVEL COMPANION</div>
                <h1>Namaste, traveller<span className="orange-period">.</span></h1>
                <p className="welcome-sub">A new city, a familiar voice. What can I help you with today?</p>
                <div className="welcome-message">
                  <span className="assistant-avatar"><Brand compact /></span>
                  <div className="message-bubble assistant-bubble"><p>{welcomeMessage.text}</p><small>Ramayaatri · Demo companion</small></div>
                </div>
                <div className="suggestion-heading">A few things you can ask <span>↘</span></div>
                <div className="suggestion-grid">{prompts.map((prompt, index) => <button key={prompt} className="suggestion-card" onClick={() => void sendMessage(prompt)}><span className="suggestion-index">0{index + 1}</span><span>{prompt}</span><ArrowUpRight size={16} /></button>)}</div>
                <div className="travel-tools-heading"><div><b>Explore travel tools</b><span>Tap any card to see a working demo</span></div><Sparkles size={16} /></div>
                <div className="travel-tools-grid">{travelTools.map(({ icon: Icon, title, prompt }) => <button key={title} className="travel-tool-card" onClick={() => void sendMessage(prompt)}><span><Icon size={17} /></span><b>{title}</b><ArrowUpRight size={14} /></button>)}</div>
                <div className="demo-notice"><Sparkles size={14} /><span>OFFLINE-FIRST <b>AI models are optional downloads; sample tips aren’t live travel data.</b></span></div>
              </div>
            ) : (
              <div className="message-thread">
                <div className="thread-date"><span /> TODAY · {formattedDate.toUpperCase()} <span /></div>
                {messages.map((message) => <article className={`chat-message ${message.role === "user" ? "user-message" : ""}`} key={message.id}>
                  {message.role === "assistant" && <div className="assistant-avatar"><Brand compact /></div>}
                  <div className={`message-bubble ${message.role === "assistant" ? "assistant-bubble" : "user-bubble"}`}>
                    {message.role === "assistant" && <div className="message-author">Ramayaatri <span>·</span> {message.source === "local-model" ? "On-device Qwen" : message.source === "offline-guide" ? "Offline travel guide · sample" : message.demo ? "Demo response" : "Travel companion"}</div>}
                    <p>{message.text}</p>
                    <div className="message-footer">{message.role === "assistant" && <button className={`playback-button ${speakingId === message.id ? "is-playing" : ""}`} onClick={() => playMessage(message)} aria-label={speakingId === message.id ? "Stop playback" : "Read response aloud"}>{speakingId === message.id ? <Pause size={13} /> : <Volume2 size={14} />}{speakingId === message.id ? "Playing" : "Listen"}</button>}<span>{new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(message.createdAt)}</span></div>
                  </div>
                </article>)}
                {thinking && <div className="chat-message"><div className="assistant-avatar"><Brand compact /></div><div className="message-bubble assistant-bubble thinking-bubble"><span className="typing-dots"><i /><i /><i /></span><span>Thinking it through…</span></div></div>}
                <div ref={bottomRef} />
              </div>
            )}
            {error && <div className="error-banner" role="alert"><CircleHelp size={17} /><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError("")}><X size={15} /></button></div>}
          </section>
        </div>

        <section className="interaction-panel">
          {(listening || transcribing) && <div className="listening-state"><span className="listening-dot" /> {listening ? "Recording locally · up to 30 seconds" : "Transcribing on this device…"} <div className="waveform" aria-label={listening ? "Recording" : "Local transcription"}><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>{listening && <button onClick={toggleListening}>Stop</button>}</div>}
          <form className="composer" onSubmit={onSubmit}>
            <button type="button" className={`mic-button ${listening ? "mic-listening" : ""}`} onClick={toggleListening} aria-label={listening ? "Stop voice input" : "Start private offline voice input"} disabled={thinking || transcribing}>
              {listening ? <MicOff size={23} /> : <Mic size={24} />}
              {listening && <span className="mic-ripple" />}
            </button>
            <div className="composer-input-wrap"><input ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={listening ? "Recording on this device…" : transcribing ? "Transcribing locally…" : "Ask anything about your trip…"} aria-label="Ask Ramayaatri a question" disabled={thinking || transcribing} /><div className="composer-hint"><span>Press <kbd>↵</kbd> to send</span><span className="voice-hint"><Mic size={12} /> Whisper runs locally after download</span></div></div>
            <button type="submit" className={`send-button ${draft.trim() ? "send-ready" : ""}`} disabled={!draft.trim() || thinking || transcribing} aria-label="Send message"><Send size={17} /></button>
          </form>
          <p className="disclaimer"><Sparkles size={12} /> On-device AI runs only after its model is downloaded and tested. Verify routes, prices and opening hours locally.</p>
        </section>
      </main>

      {modelsOpen && <ModelManager onClose={() => setModelsOpen(false)} />}
      {settingsOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false); }}><section className="preferences-modal" role="dialog" aria-modal="true" aria-labelledby="preferences-title">
        <div className="modal-heading"><div><div className="eyebrow">YOUR TRIP, YOUR WAY</div><h2 id="preferences-title">Trip preferences</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close preferences"><X size={19} /></button></div>
        <p className="modal-intro">A few details help your companion make answers feel more local. Everything stays on this device.</p>
        <label className="form-field">Preferred language<select value={preferences.language} onChange={(event) => changeLanguage(event.target.value as Language)}>{Object.entries(languageNames).map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
        <label className="form-field">Destination<input value={preferences.destination} onChange={(event) => setPreferences((current) => ({ ...current, destination: event.target.value }))} placeholder="e.g. Jaipur, Rajasthan" /></label>
        <label className="form-field">Trip budget (₹)<input type="number" min="0" value={preferences.budget} onChange={(event) => setPreferences((current) => ({ ...current, budget: Number(event.target.value) }))} /></label>
        <div className="form-field"><span className="field-label">Your interests</span><div className="interest-options">{["Historical places", "Local food", "Shopping", "Nature"].map((interest) => <button type="button" key={interest} onClick={() => setPreferences((current) => ({ ...current, interests: current.interests.includes(interest) ? current.interests.filter((item) => item !== interest) : [...current.interests, interest] }))} className={preferences.interests.includes(interest) ? "interest-selected" : ""}>{preferences.interests.includes(interest) && <Check size={13} />}{interest}</button>)}</div></div>
        <label className="consent-row"><input type="checkbox" checked={savedConsent} onChange={(event) => setSavedConsent(event.target.checked)} /><span>Save these preferences locally for my next visit.</span></label>
        <div className="modal-actions"><button className="text-button" onClick={() => setSettingsOpen(false)}>Skip optional setup</button><button className="button button-orange" onClick={() => { if (!savedConsent) { localStorage.removeItem("ramayaatri.preferences.v1"); } else savePreferences({ ...preferences, setupComplete: true }); setSettingsOpen(false); }}>Save preferences <ArrowRight size={16} /></button></div>
      </section></div>}
      <button className="mobile-home-button" onClick={onHome} aria-label="Back to home"><ArrowLeft size={17} /> Home</button>
    </div>
  );
}
