import type { Metadata } from "next";
import type { ReactNode } from "react";

// What the potential match sees in the tab and link preview: "By Liora", never a name.
export const metadata: Metadata = {
  title: "By Liora",
  description: "A profile shared privately by Liora.",
  robots: { index: false, follow: false },
  openGraph: { title: "By Liora", description: "A profile shared privately by Liora." },
  appleWebApp: { title: "By Liora" },
};

export default function ShareLayout({ children }: { children: ReactNode }) {
  return children;
}
