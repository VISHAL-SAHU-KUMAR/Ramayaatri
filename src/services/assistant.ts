import type { ChatMessage, Language } from "../types";
import { generateLocalReply, isLocalModelReady } from "./localModels";

interface AssistantContext {
  messages: ChatMessage[];
  language: Language;
  destination: string;
}

export interface AssistantReply {
  text: string;
  demo: boolean;
  source?: "local-model" | "offline-guide";
  expense?: { amount: number; category: string; note: string };
  requestLocation?: boolean;
}

const replies = {
  route: "Hawa Mahal के लिए budget-friendly विकल्प shared auto या e-rickshaw हो सकता है। केवल Jaipur demo estimate: लगभग ₹30–₹80 shared ride और ₹100–₹180 direct auto—ये live fares या verified routes नहीं हैं। आपका starting point मुझे नहीं पता; निकलने से पहले driver से किराया पक्का करें और map पर रास्ता जाँचें।",
  translation: "यह built-in phrasebook example है, live translation नहीं। दुकानदार से विनम्रता से कह सकते हैं: “भैया, थोड़ा कम कर दीजिए—आपका best price क्या होगा?” IndicTrans2 browser model अभी उपलब्ध नहीं है।",
  bargain: "₹1,500 सही कीमत है या नहीं, यह bag की quality, material और आसपास की दुकानों पर निर्भर करता है। 2–3 दुकानों में तुलना करें। आप मुस्कुराकर कह सकते हैं: “अच्छा लगा, लेकिन मेरा budget ₹1,000 है—क्या आपका best price बता सकते हैं?” कीमतें केवल बातचीत के उदाहरण हैं, verified market rates नहीं।",
  food: "₹300 के अंदर Jaipur के local स्वाद के लिए दाल बाटी चूरमा, प्याज़ कचौरी या मिर्ची बड़ा पूछ सकते हैं। ये सामान्य dish suggestions हैं, verified restaurant listings नहीं। साफ-सफाई और menu price देखकर order करें—आप vegetarian prefer करते हैं?",
  nearby: "आसपास की जगहें ढूँढने के लिए आपकी location की अनुमति चाहिए। इस demo में live nearby listings उपलब्ध नहीं हैं। Jaipur में Hawa Mahal, Jantar Mantar और City Palace लोकप्रिय historical spots हैं—खुलने का समय और पहुँचने का तरीका निकलने से पहले verify करें।",
  itinerary: "Jaipur demo day idea: सुबह Hawa Mahal के बाहर से पुराने शहर की सैर, दोपहर में Jantar Mantar/City Palace area, फिर शाम को स्थानीय बाज़ार और खाना। यह live itinerary नहीं है—opening times, tickets, travel time और budget पहले verify करें। आप history, food या shopping में किसे प्राथमिकता देंगे?",
  safety: "सुरक्षा पहले: भीड़ में सामान पास रखें, ride शुरू होने से पहले किराया/route तय करें और किसी भरोसेमंद व्यक्ति को अपना plan बताएं। भारत का emergency response number 112 है; यह app emergency service नहीं है। तत्काल खतरा हो तो सीधे स्थानीय emergency services से संपर्क करें।",
  currency: "मैं live exchange rate नहीं देख सकता। Currency conversion के लिए आज का rate अपने bank या भरोसेमंद currency provider से जाँचें; exchange counters की fees भी पूछें। आप amount और currencies बताएं तो मैं केवल आपके दिए हुए rate से गणना कर सकता हूँ।",
};

type Intent = keyof typeof replies | "expense" | "budget" | "general";

function detectIntent(text: string): Intent {
  const value = text.toLowerCase();
  if (/(?:₹\s*|rs\.?\s*|)(\d{2,6})(?:\s*(?:रुपये|rupees|rs))?/i.test(value)
    && /(खर्च|expense|spent|paid|खरीदा|spent|transport|auto|food|खाना|shopping|टिकट|hotel)/i.test(value)) return "expense";
  if (/(budget|बजट|बचा|remaining)/i.test(value)) return "budget";
  if (/(emergency|आपात|खतरा|unsafe|सुरक्षित|police|ambulance|hospital|pharmacy|दवाई|अस्पताल)/i.test(value)) return "safety";
  if (/(itinerary|plan.*day|one.day|दिन.*योजना|घूमने.*plan|एक दिन|day trip)/i.test(value)) return "itinerary";
  if (/(currency|convert|exchange rate|विदेशी मुद्रा|dollar|usd|euro|रूपांतरण)/i.test(value)) return "currency";
  if (/(hawa mahal|हवा महल|route|रास्ता|कैसे जाऊं|kaise jaun|सबसे सस्ता|cheapest|transport|सवारी)/i.test(value)) return "route";
  if (/(shopkeeper|दुकानदार|translate|अनुवाद|क्या बोल रहा|बात करने|phrase|कहना है)/i.test(value)) return "translation";
  if (/(bag|price|कीमत|भाव|bargain|सस्ता|1500)/i.test(value)) return "bargain";
  if (/(food|खाना|भोजन|खाने|dish|restaurant|खाने की जगह|रुपये के अंदर)/i.test(value)) return "food";
  if (/(near|आस-पास|पास में|nearby|location|historical|history|heritage|घूमने की जगह|देखने लायक)/i.test(value)) return "nearby";
  return "general";
}

function currencyReply(text: string, language: Language): string {
  const amountMatch = text.match(/(\d+(?:[,.]\d+)?)\s*(?:usd|dollars?|eur|euros?|gbp|pounds?)/i);
  const rateMatch = text.match(/(?:at|rate|@)\s*₹?\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:inr|rupees|रुपये)\s*(?:per|\/)\s*(?:usd|dollars?)/i);
  if (!amountMatch || !rateMatch) return replies.currency;
  const amount = Number(amountMatch[1].replace(",", ""));
  const rate = Number(rateMatch[1] ?? rateMatch[2]);
  if (!Number.isFinite(amount) || !Number.isFinite(rate) || amount <= 0 || rate <= 0) return replies.currency;
  const converted = amount * rate;
  return language === "en-IN"
    ? `Using your supplied rate of ₹${rate} per foreign currency unit, ${amount} converts to approximately ₹${converted.toLocaleString("en-IN", { maximumFractionDigits: 2 })}. This is your calculation, not a live exchange quote; fees and rates vary.`
    : `आपके दिए ₹${rate} प्रति विदेशी currency rate से ${amount} का हिसाब लगभग ₹${converted.toLocaleString("en-IN", { maximumFractionDigits: 2 })} है। यह live exchange quote नहीं है; fees और rates बदलते रहते हैं।`;
}

export async function getAssistantReply(
  text: string,
  context: AssistantContext,
  currentBudget: number,
): Promise<AssistantReply> {
  await new Promise((resolve) => window.setTimeout(resolve, 650));
  const intent = detectIntent(text);
  if (intent === "expense") {
    const rawAmount = text.match(/(?:₹\s*|rs\.?\s*|)(\d{2,6})(?:\s*(?:रुपये|rupees|rs))?/i)?.[1];
    const amount = Number(rawAmount);
    if (!rawAmount || !Number.isFinite(amount) || amount <= 0) {
      return { text: "खर्च जोड़ने के लिए रकम बताइए, जैसे: “आज ₹250 transport पर खर्च किए।”", demo: true, source: "offline-guide" };
    }
    const category = /(transport|auto|यातायात|यात्रा|cab|taxi|bus)/i.test(text)
      ? "Transport"
      : /(food|खाना|भोजन|restaurant)/i.test(text) ? "Food" : /(shopping|खरीदा|खरीदारी|market)/i.test(text) ? "Shopping" : "Travel";
    return {
      text: `आपका ₹${amount.toLocaleString("en-IN")} ${category.toLowerCase()} खर्च trip log में जोड़ा। अब लगभग ₹${Math.max(0, currentBudget - amount).toLocaleString("en-IN")} बाकी हैं। यह आपके बताए हुए खर्च पर आधारित है।`,
      demo: true,
      expense: { amount, category, note: text },
    };
  }
  if (intent === "budget") {
    const text = context.language === "en-IN"
      ? `Your trip budget has about ₹${currentBudget.toLocaleString("en-IN")} remaining. I’ll update it when you tell me about an expense.`
      : `आपके trip budget में लगभग ₹${currentBudget.toLocaleString("en-IN")} बाकी हैं। खर्च बताइए, मैं इसे update कर दूँगा।`;
    return { text, demo: true, source: "offline-guide" };
  }
  if (intent === "nearby") return {
    text: context.destination.toLowerCase().includes("jaipur")
      ? replies.nearby
      : `Nearby live listings aren't connected. For Jaipur only, this demo suggests Hawa Mahal, Jantar Mantar and City Palace; check current access and opening times. Your trip destination is ${context.destination}.`,
    demo: true,
    requestLocation: true,
  };
  if (intent === "currency") return { text: currencyReply(text, context.language), demo: true, source: "offline-guide" };

  if (await isLocalModelReady("qwen")) {
    const reply = await generateLocalReply(text, context.messages.map(({ role, text: messageText }) => ({ role, text: messageText })), {
      language: context.language,
      destination: context.destination,
      remainingBudget: currentBudget,
    });
    if (!reply.trim()) throw new Error("The on-device model returned an empty answer. Try a shorter question.");
    return { text: reply.trim(), demo: false, source: "local-model" };
  }

  if (intent !== "general") return { text: replies[intent], demo: true, source: "offline-guide" };

  const isEnglish = context.language === "en-IN";
  return {
    text: isEnglish
      ? `I’m here to help you explore ${context.destination}. Try routes, local phrases, bargaining, food, an itinerary, safety tips, currency math or expense tracking. I’ll label sample information clearly.`
      : `${context.destination} में routes, local phrases, मोलभाव, खाना, day plan, safety, currency math या खर्च लिखवाने में मदद कर सकता हूँ। Sample जानकारी को साफ़ label करूँगा।`,
    demo: true,
    source: "offline-guide",
  };
}
