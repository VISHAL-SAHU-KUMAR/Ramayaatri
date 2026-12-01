export interface DemoSession {
  email: string;
}

interface LocalAccount extends DemoSession {
  salt: string;
  passwordHash: string;
}

const accountsKey = "ramayaatri.demo-accounts.v1";
const sessionKey = "ramayaatri.demo-session.v1";

function readAccounts(): LocalAccount[] {
  try {
    const stored = localStorage.getItem(accountsKey);
    return stored ? (JSON.parse(stored) as LocalAccount[]) : [];
  } catch {
    throw new Error("Local account data could not be read. Clear this site's demo data and try again.");
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, salt: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure password hashing is unavailable in this browser context. Use localhost or HTTPS, or continue as a guest.");
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${password}`));
  return toHex(new Uint8Array(digest));
}

export async function createLocalAccount(emailInput: string, password: string): Promise<DemoSession> {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (password.length < 8) throw new Error("Use at least 8 characters for this demo password.");
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure password hashing is unavailable in this browser context. Use localhost or HTTPS, or continue as a guest.");
  }

  const accounts = readAccounts();
  if (accounts.some((account) => account.email === email)) throw new Error("An account with this email already exists on this device. Try signing in.");
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const account: LocalAccount = {
    email,
    salt: toHex(saltBytes),
    passwordHash: await hashPassword(password, toHex(saltBytes)),
  };
  accounts.push(account);
  localStorage.setItem(accountsKey, JSON.stringify(accounts));
  const session = { email };
  localStorage.setItem(sessionKey, JSON.stringify(session));
  return session;
}

export async function signInLocalAccount(emailInput: string, password: string): Promise<DemoSession> {
  const email = emailInput.trim().toLowerCase();
  const account = readAccounts().find((item) => item.email === email);
  if (!account || (await hashPassword(password, account.salt)) !== account.passwordHash) {
    throw new Error("Email or password doesn’t match a demo account saved on this device.");
  }
  const session = { email };
  localStorage.setItem(sessionKey, JSON.stringify(session));
  return session;
}

export function loadLocalSession(): DemoSession | null {
  try {
    const stored = localStorage.getItem(sessionKey);
    return stored ? (JSON.parse(stored) as DemoSession) : null;
  } catch {
    return null;
  }
}

export function signOutLocalAccount(): void {
  localStorage.removeItem(sessionKey);
}
