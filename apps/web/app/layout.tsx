import "./style.css";
import "./landing.css";
export const metadata = {
  title: "VaaniAI • Speak your language",
  description: "Speak your language. Get things done.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/mark.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/typography.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
