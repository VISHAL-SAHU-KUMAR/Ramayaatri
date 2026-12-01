import type { Language } from "../types";

async function getLocalVoices(): Promise<SpeechSynthesisVoice[]> {
  const synthesis = window.speechSynthesis;
  const read = () => synthesis.getVoices().filter((voice) => voice.localService);
  const initial = read();
  if (initial.length) return initial;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      synthesis.removeEventListener("voiceschanged", finish);
      resolve(read());
    };
    const timeout = window.setTimeout(finish, 800);
    synthesis.addEventListener("voiceschanged", finish);
  });
}

export async function speak(
  text: string,
  language: Language,
  onEnd?: () => void,
  shouldStart: () => boolean = () => true,
): Promise<boolean> {
  if (!("speechSynthesis" in window)) return false;
  const localVoices = await getLocalVoices();
  if (localVoices.length === 0 || !shouldStart()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const targetLanguage = language === "hi" ? "hi-IN" : language;
  utterance.lang = targetLanguage;
  utterance.voice = localVoices.find((voice) => voice.lang.toLowerCase() === targetLanguage.toLowerCase())
    ?? localVoices.find((voice) => voice.lang.toLowerCase().startsWith(targetLanguage.slice(0, 2).toLowerCase()))
    ?? localVoices[0];
  utterance.rate = 0.96;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}
