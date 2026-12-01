import { useState } from "react";
import AuthPage from "./components/AuthPage";
import AssistantPage from "./components/AssistantPage";
import LandingPage from "./components/LandingPage";
import { loadLocalSession, signOutLocalAccount, type DemoSession } from "./services/auth";

export default function App() {
  const [session, setSession] = useState<DemoSession | null>(() => loadLocalSession());
  const [page, setPage] = useState<"home" | "auth" | "assistant">(() => loadLocalSession() ? "assistant" : "home");

  function signOut() {
    signOutLocalAccount();
    setSession(null);
    setPage("home");
  }

  if (page === "auth") {
    return <AuthPage
      onBack={() => setPage("home")}
      onContinueAsGuest={() => setPage("assistant")}
      onAuthenticated={(account) => { setSession(account); setPage("assistant"); }}
    />;
  }
  if (page === "assistant") {
    return <AssistantPage
      accountEmail={session?.email}
      onHome={() => setPage("home")}
      onSignIn={() => setPage("auth")}
      onSignOut={signOut}
    />;
  }
  return <LandingPage onStart={() => setPage("assistant")} onSignIn={() => setPage("auth")} />;
}
