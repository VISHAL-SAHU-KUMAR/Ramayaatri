import { ArrowDown, ArrowRight, ArrowUpRight, Compass, Languages, MapPinned, Mic2, Sparkles } from "lucide-react";
import Brand from "./Brand";

interface LandingPageProps {
  onStart: () => void;
  onSignIn: () => void;
}

const benefits = [
  { icon: Languages, title: "Speak your language", copy: "Hindi, English or Hinglish. Just talk naturally." },
  { icon: MapPinned, title: "Find your way", copy: "Local-first tips for getting around with confidence." },
  { icon: Compass, title: "Explore confidently", copy: "Discover what matters, without the overwhelm." },
  { icon: Sparkles, title: "One helpful companion", copy: "A little local know-how, wherever you go." },
];

export default function LandingPage({ onStart, onSignIn }: LandingPageProps) {
  return (
    <main className="landing">
      <header className="site-nav shell">
        <a href="#home" aria-label="Ramayaatri home" className="brand-link"><Brand /></a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#why-ramayaatri">Why Ramayaatri</a>
          <a href="#languages">Languages</a>
        </nav>
        <div className="nav-actions"><button className="auth-nav-link" onClick={onSignIn}>Sign in</button><button className="button button-dark nav-cta" onClick={onStart}>Try the demo <ArrowUpRight size={16} /></button></div>
      </header>

      <section id="home" className="hero shell">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR INDIA, A LITTLE CLOSER</div>
          <h1>India is waiting.<br /><span>Just ask.</span></h1>
          <p>Explore new places, understand local languages and travel confidently with your AI voice companion.</p>
          <div className="hero-actions">
            <button className="button button-orange" onClick={onStart}>Start your journey <ArrowRight size={17} /></button>
            <a className="text-link" href="#how-it-works">See how it works <ArrowDown size={15} /></a>
          </div>
          <div className="hero-proof"><div className="avatar-stack"><span>अ</span><span>Hi</span><span>EN</span></div><span>Made for the way India travels</span></div>
        </div>

        <div className="hero-art" aria-label="Preview of the Ramayaatri voice assistant">
          <div className="art-sun" />
          <div className="art-grid" />
          <div className="art-label"><span className="live-dot" /> YOUR JAIPUR COMPANION</div>
          <div className="palace-scene">
            <div className="palace-main">
              <span className="palace-dome dome-one" /><span className="palace-dome dome-two" />
              <span className="palace-floor floor-one" /><span className="palace-floor floor-two" />
              <span className="palace-floor floor-three" />
              <span className="palace-window window-one" /><span className="palace-window window-two" /><span className="palace-window window-three" /><span className="palace-window window-four" />
            </div>
            <div className="palace-wing wing-left" /><div className="palace-wing wing-right" />
            <div className="scene-ground" />
          </div>
          <div className="voice-card">
            <span className="voice-card-icon"><Mic2 size={17} /></span>
            <div><small>YOU ASKED</small><p>“Hawa Mahal kaise jaun?”</p></div>
            <span className="voice-bars"><i /><i /><i /><i /><i /><i /><i /></span>
          </div>
          <div className="route-stamp"><span className="route-stamp-icon"><MapPinned size={18} /></span><span><b>Jaipur, Rajasthan</b><small>Your next little adventure</small></span></div>
          <span className="art-scribble">aapka apna<br />travel saathi ↗</span>
        </div>
        <div className="hero-bottom-note"><span>01 / 04</span><span>THE JOURNEY STARTS WITH A QUESTION</span><span className="note-line" /></div>
      </section>

      <section id="why-ramayaatri" className="benefits-section">
        <div className="shell">
          <div className="section-heading">
            <div><div className="eyebrow">A FRIEND IN A NEW PLACE</div><h2>Less figuring it out.<br /><em>More being there.</em></h2></div>
            <p>Travel feels different when you know what to ask. Ramayaatri brings the little local details closer, so you can enjoy the big moments.</p>
          </div>
          <div className="benefit-grid">{benefits.map(({ icon: Icon, title, copy }, index) => (
            <article className="benefit-card" key={title}>
              <div className="benefit-top"><span className="benefit-icon"><Icon size={20} /></span><span className="benefit-number">0{index + 1}</span></div>
              <h3>{title}</h3><p>{copy}</p>
            </article>
          ))}</div>
        </div>
      </section>

      <section id="how-it-works" className="how-section shell">
        <div className="how-visual"><div className="how-orbit orbit-a" /><div className="how-orbit orbit-b" /><div className="how-mic"><Mic2 size={27} /></div><div className="how-caption">Just say it naturally.</div><span className="how-star star-one">✳</span><span className="how-star star-two">✳</span></div>
        <div className="how-copy"><div className="eyebrow">PRIVATE, ON-DEVICE AI</div><h2>Ask like you’d ask<br />a <em>local friend.</em></h2><p>Try the sample guide right away, or download the speech and AI models for private, on-device conversations. No cloud AI service.</p>
          <ol className="steps"><li><span>01</span><div><b>Choose how to ask</b><small>Type now, or download Whisper for local speech.</small></div></li><li><span>02</span><div><b>Get a useful answer</b><small>Download Qwen for offline AI; examples are labelled.</small></div></li><li><span>03</span><div><b>Keep the conversation going</b><small>Trip context is saved on your device.</small></div></li></ol>
          <button className="button button-orange" onClick={onStart}>Meet your companion <ArrowRight size={17} /></button>
        </div>
      </section>

      <section id="languages" className="language-band">
        <div className="shell language-content"><div><div className="eyebrow">BOLI AAPKI, BAAT APNI</div><h2>Travel in the language<br />that feels like <em>you.</em></h2></div><div className="language-pills"><span>हिन्दी <small>Hindi</small></span><span>English <small>English</small></span><span>Hinglish <small>Coming along</small></span><span className="more-languages">More Indian languages, soon <ArrowUpRight size={15} /></span></div></div>
      </section>

      <footer className="site-footer shell"><Brand /><p>Your helpful companion, anywhere.</p><span>Built with a little desi warmth <span className="footer-heart">♥</span></span></footer>
    </main>
  );
}
