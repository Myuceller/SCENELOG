import type { Metadata } from "next";
import { AccountSettings } from "@/components/profile/account-settings";

export const metadata: Metadata = { title: "설정", robots: { index: false, follow: false } };

export default function SettingsPage() {
  return <AccountSettings />;
}
