import type { Metadata } from "next";
import type { ReactNode } from "react";

// What families see in the browser tab and in link previews: "By Liora", never the app's own name.
export const metadata: Metadata = {
  title: "By Liora",
  description: "Share your details with Liora.",
  robots: { index: false, follow: false },
  openGraph: { title: "By Liora", description: "Share your details with Liora." },
  appleWebApp: { title: "By Liora" },
};

export default function ApplyLayout({ children }: { children: ReactNode }) {
  return children;
}
