"use client";
import { useEffect } from "react";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { LoginScreen } from "./login-screen";

export function LoginPage() {
  const session = useSupabaseUser();
  useEffect(() => {
    if (!session.user) return;
    const next = new URLSearchParams(location.search).get("next") || "/app";
    // Restrict return destinations to this application's known routes.
    const allowed = /^\/(app(?:[?#].*)?|movies\/[1-9]\d*|films|community)$/.test(next) && !next.includes("\\");
    location.replace(allowed ? next : "/app");
  }, [session.user]);
  return <LoginScreen error={session.error} />;
}
