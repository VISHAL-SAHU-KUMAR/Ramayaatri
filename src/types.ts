export type Language = "hi-IN" | "en-IN" | "hi";
export type MessageRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  createdAt: number;
  demo?: boolean;
  source?: "local-model" | "offline-guide";
}

export interface TripPreferences {
  language: Language;
  destination: string;
  budget: number;
  interests: string[];
  setupComplete: boolean;
}

export interface Expense {
  id: string;
  amount: number;
  category: string;
  note: string;
  createdAt: number;
}

export interface SavedConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}
