import type { Expense, SavedConversation, TripPreferences } from "../types";
import { saveOfflineRecord } from "./offlineStorage";

const keys = {
  preferences: "ramayaatri.preferences.v1",
  conversations: "ramayaatri.conversations.v1",
  expenses: "ramayaatri.expenses.v1",
  activeConversation: "ramayaatri.active.v1",
};

function read<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const defaultPreferences: TripPreferences = {
  language: "hi-IN",
  destination: "Jaipur, Rajasthan",
  budget: 3000,
  interests: ["Historical places", "Local food", "Shopping"],
  setupComplete: false,
};

export const loadPreferences = () => read(keys.preferences, defaultPreferences);
function save(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
  void saveOfflineRecord(key, value).catch((error: unknown) => console.warn(`IndexedDB save failed for ${key}; localStorage remains available.`, error));
}
export const savePreferences = (value: TripPreferences) => save(keys.preferences, value);
export const loadConversations = () => read<SavedConversation[]>(keys.conversations, []);
export const saveConversations = (value: SavedConversation[]) => save(keys.conversations, value);
export const loadExpenses = () => read<Expense[]>(keys.expenses, []);
export const saveExpenses = (value: Expense[]) => save(keys.expenses, value);
export const loadActiveConversation = () => localStorage.getItem(keys.activeConversation);
export const saveActiveConversation = (id: string) => save(keys.activeConversation, id);
export const localStorageKeys = Object.values(keys);
