import Link from "next/link";
import { ChatWidget } from "./chat-widget";
import "./globals.css";

export const metadata = { title: "Brewline Coffee", description: "Fresh roasted specialty coffee, delivered across Pakistan." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="wrap">
          <header className="nav">
            <Link href="/" className="brand">brewline<span>.</span></Link>
            <nav>
              <Link href="/">Coffee</Link>
              <Link href="/shipping">Shipping and returns</Link>
              <Link href="/subscriptions">Brew Club</Link>
            </nav>
          </header>
          {children}
          <footer>Brewline Coffee, Islamabad. A demo website for the OneClick RAG final year project.</footer>
        </div>
        <ChatWidget />
      </body>
    </html>
  );
}
