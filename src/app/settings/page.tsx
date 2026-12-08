import type { Metadata } from "next";
import { SettingsSession } from "@/components/profile/settings-session";
import { getSupabaseConfig, getSupabaseSessionStorageKey } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "설정", robots: { index: false, follow: false } };

export default function SettingsPage() {
  let sessionStorageKey: string | undefined;
  try {
    sessionStorageKey = getSupabaseSessionStorageKey(getSupabaseConfig().url);
  } catch {
    // The session listener reports configuration errors through the login screen.
  }
  return <SettingsSession sessionStorageKey={sessionStorageKey} />;
}
