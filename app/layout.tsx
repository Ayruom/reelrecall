import "@fontsource-variable/newsreader";
import "@fontsource-variable/dm-sans";
import "./style.css";
export const metadata = {
  title: "ReelRecall",
  description: "Stop saving. Start doing.",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/icon.png" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
