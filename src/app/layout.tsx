import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "BudExpense", template: "%s | BudExpense" },
  description: "A calm, shared budget and expense tracker for two.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans min-h-screen">{children}</body>
    </html>
  );
}
