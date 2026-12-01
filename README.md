# Ramayaatri

**Your Helpful Companion, Anywhere.**

Ramayaatri is a privacy-first, offline-capable travel companion prototype for exploring India. After an explicit download, Whisper Tiny transcribes microphone audio locally. The lightweight build uses clearly labelled offline travel guidance for replies; no audio or conversation is sent to a cloud AI service. A Jaipur sample travel guide remains available without model files, a paid API key or an account.

## What works

- Responsive landing page and travel assistant dashboard.
- Local microphone recording and Whisper Tiny transcription; no Web Speech/cloud-recognition fallback.
- No cloud generative model is connected. ReasonLite is disclosed as unavailable until a browser-ready ONNX/Transformers.js or compatible GGUF runtime is integrated.
- Browser-compatible ReasonLite integration is architecture-ready only; no ONNX/Transformers.js ReasonLite artifact is published, so it is shown as unavailable rather than run remotely or falsely claimed offline.
- Spoken assistant replies through locally installed browser speech voices, with per-message playback controls; playback is disabled if no local voice is available.
- Hindi, English and Hinglish language choices for local inference.
- Jaipur trip preferences, conversation history and expenses stored in localStorage.
- Optional local-demo signup and sign-in; guest access remains available.
- Clearly labelled offline sample responses for directions, phrasebook help, bargaining, local food, nearby attractions and expense tracking when models are not installed.
- One-tap demo cards for routes, phrases, bargaining, nearby heritage, food, a day plan, emergency guidance, expenses and offline currency arithmetic using a rate supplied by the traveller.
- Recent trip expenses and remaining-budget summary in the dashboard.
- Explicit browser geolocation permission handling for nearby-place requests. The demo does not query live nearby listings.
- Estimates and sample recommendations are labelled; no live routes, fares or listings are represented as verified.
- User-controlled model downloads with progress, pause/retry, local inference tests, model loading/unloading and model-cache deletion.
- Installable PWA app shell with cached HTML, CSS and JavaScript; conversations and preferences mirrored to IndexedDB with localStorage fallback.

## Run locally

Requirements: Node.js 20+ and npm. Microphone and service-worker features require localhost or HTTPS.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite and choose **Try the demo**. The preconfigured Jaipur trip works without registration or credentials. Typed demo chat works immediately. For local transcription, open **AI models & offline setup**, connect to the internet once, and download and test Whisper. Model files are large; do not download on a metered connection without checking the displayed estimate. Grant microphone permission when prompted. Recordings are processed in the browser and are not uploaded.

## Optional local demo account

Use **Sign in** on the landing page to create a demo account or sign in again on the same browser. The account list and session are stored as JSON in this browser's localStorage; passwords are salted and hashed before storage. This is a prototype convenience only—not secure authentication, not a server-side JSON database, and not suitable for real credentials or sensitive data. Demo accounts on the same browser do not provide production-grade data isolation. Use **Continue as guest** to skip accounts.

Files beginning with a dot are conventionally hidden in many operating systems and developer tools. `.env.example` is intentionally a visible, key-free template in source control. No `.env.local` setup is required, and the demo does not use API keys.

## Screenshots

![Ramayaatri landing page](./screenshots/landing.png)

![Ramayaatri assistant dashboard](./screenshots/assistant-dashboard.png)

## Demo flow (under three minutes)

1. Open the landing page and select **Start your journey** for guest access.
2. Select **Mujhe Hawa Mahal jaana hai. Kaise jaun?** to try labelled offline sample guidance without downloading models.
3. For on-device voice transcription, open **AI models & offline setup**, download and test Whisper, then retry a voice question.
4. To use offline voice, download and test Whisper, allow microphone access and record a Hindi/Hinglish question. Audio is transcribed on-device.
5. Listen to the spoken answer, then ask **Maine aaj 250 rupaye transport par kharch kiye** and see the budget update.
6. Ask **Mera travel budget kitna bacha hai?** and refresh to check locally saved history.

## Offline AI and model downloads

The app uses Transformers.js and its browser Cache API cache. The application shell uses a separate service-worker cache; model assets are not precached or downloaded automatically. The cache and installed/tested receipt are checked before the UI says a model is available for offline use.

- **Whisper Tiny multilingual:** ONNX Q4 variant from `onnx-community/whisper-tiny`; approximately 120 MB of model files. Records up to 30 seconds locally, then transcribes Hindi/English/mixed speech on-device.
- **ReasonLite 0.6B:** public Safetensors and GGUF releases exist, but no browser-ready ONNX/Transformers.js package is published. Until a compatible conversion/runtime is verified, the app does not download or claim this model.
- **IndicTrans2 Distilled 200M:** listed but intentionally unavailable in this browser runtime. The referenced Hugging Face model has gated access and is not published as browser-ready ONNX weights. Translation requests use labelled local phrasebook examples rather than claiming neural translation.

The lightweight demo never downloads models. The manager downloads only after **Download and test** is selected. Public Whisper files need no Hugging Face token; do not paste a token into frontend code, browser storage, or Vercel environment variables. Files are fetched from Hugging Face solely for local model installation; inference is performed on the device. A successful local smoke test is required before an installed receipt is saved. WebGPU is attempted when the browser exposes an adapter; WASM is the fallback. Low-memory devices may be slow or unable to load local speech. Keep the connection available until downloads and local tests finish. The runtime cannot guarantee a full offline interaction until both the PWA app shell and relevant model have been cached and tested once.

The app does not call Gemini, OpenAI, or any cloud AI API. `.env.example` contains no credentials because none are needed. Dot-prefixed environment files are conventionally hidden by some file browsers; `.env.example` is the documented, key-free template. There is no `VITE_AI_ENDPOINT`.

## Build and preview

```bash
npm run build
npm run preview
```

## Deploy to Vercel

This is a static Vite application; no server or environment variables are needed. The included `vercel.json` sets the build/output directory, SPA fallback, hashed-asset caching and no-cache service-worker delivery.

1. Push this project to a public GitHub repository.
2. In Vercel, choose **Add New → Project**, import that GitHub repository, and keep the Vite settings from `vercel.json` (`npm run build`, output directory `dist`).
3. Leave environment variables empty and deploy. No AI credentials, API keys or backend are required.
4. Open the production URL over HTTPS. Visit the app once while online to install the PWA shell; model downloads remain opt-in in **AI models & offline setup**.
5. To update the site, push a commit to the connected branch; Vercel will build and publish a new deployment.

The local demo account is only browser storage, not real hosted authentication. User preferences, chats, expenses and downloaded models remain on each visitor’s device, not in Vercel storage. Model files are large and download directly from Hugging Face only after the visitor chooses to install them.

## Privacy and limitations

Preferences, conversations and expenses stay in browser storage (IndexedDB with localStorage fallback); model files use a separate Cache Storage entry. Clearing site data removes them. The optional local demo account is not production authentication. Geolocation is requested only after asking about nearby places; this prototype does not transmit or retain coordinates and does not provide live attraction listings. Travel fares, food ideas and other demo examples are not verified real-time information. Browser audio decoding, WebGPU and storage quotas vary by device. Offline voice requires the Whisper model. Speech playback uses only a locally installed browser voice; if none is available, the app does not fall back to a network voice. If Whisper is absent, the UI says so and uses labelled sample travel guidance instead.

## Impact and product vision

Ramayaatri is designed around a simple belief: every traveller should have a helpful companion, wherever the journey takes them. Across India, visitors can face unfamiliar transport systems, different languages, uncertain prices and limited local knowledge. These small uncertainties may arise at a station, in a market, outside a heritage site or while finding a meal. They affect domestic and international tourists, solo travellers, families, students and older visitors, and can turn everyday decisions into stressful interruptions.

The product brings practical travel help into a natural voice conversation. Instead of switching between separate tools, a traveller can ask for a lower-cost way to reach a landmark, help understanding a shopkeeper, a polite bargaining phrase, an affordable local dish or a remaining-budget summary. Hindi, English and Hinglish are available in this prototype. Whisper runs locally after an explicit download; browser cloud recognition is not used. A typed composer keeps the experience usable when speech is unavailable. Follow-up questions share the trip conversation, while locally saved preferences, messages and expenses make the Jaipur demo feel continuous.

The initial product deliberately favours trust over breadth.

The prototype prioritises useful, honest guidance over a false promise of live travel coverage. Sample transport fares and recommendations are identified as estimates or demo content. The nearby-attractions example requests location permission only after a location-related question; it does not fetch live listings or retain coordinates. Expense entries update the user’s displayed budget. The default experience requires no API key, account or paid service. The local sign-up flow is for product demonstration only and does not replace production identity, security or privacy infrastructure.

Ramayaatri could also help local businesses become easier for visitors to discover when reliable listings and consent-based partnerships are available. Any future expansion should depend on trustworthy information, accessible language support and user control—not unverified claims about safety, availability, prices or opening hours. Healthcare discovery and emergency assistance would require dependable, regularly maintained sources and careful safeguards; the current prototype does not provide medical advice or verified emergency contacts.

For an initial six-month pilot, the team could test with approximately 1,000 travellers across three Indian destinations. These are proposed goals, not achieved results. Measures could include whether at least 70% of participants complete their intended help task, 60% return to the companion during a trip, and 80% of surveyed users find voice assistance easier than manual searching. The pilot should also track response time, speech recognition failures across accents and language mixes, user-reported answer usefulness, and cases where the assistant should have asked a clarification question. Results should guide iteration rather than be presented as proof before they are collected.

The long-term vision is a culturally aware, multilingual companion that helps people explore with greater confidence while respecting local communities and traveller privacy. By reducing friction in small moments—asking, understanding, deciding and keeping track—Ramayaatri aims to leave visitors more time and confidence for the places and people that make a journey memorable.

We will share findings transparently, including limitations, so partners can assess readiness responsibly.

## Project structure

```text
src/
  components/       Landing, brand and assistant interfaces
  services/         Local models, phrasebook, audio and storage
  App.tsx           Landing/auth/assistant page switch
  types.ts          Shared TypeScript types
  styles.css        Responsive visual system
```
