import "./style.css";
export const metadata = {
  title: "VaaniAI • Speak your language",
  description: "Speak your language. Get things done.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/mark.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
