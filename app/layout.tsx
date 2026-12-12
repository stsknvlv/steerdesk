import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Steerdesk", description: "Delivery review for project managers, with sources for every answer" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
