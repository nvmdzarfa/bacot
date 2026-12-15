import type { Metadata } from "next";
import { Anton, Bangers, Montserrat, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["900"],
  variable: "--font-montserrat",
  display: "swap",
});

const anton = Anton({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-anton",
  display: "swap",
});

const bangers = Bangers({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-bangers",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-ui",
  display: "swap",
});

const FAVICON_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
  `<rect width="64" height="64" rx="14" fill="#0A0A0A"/>` +
  `<rect x="23" y="11" width="18" height="27" rx="9" fill="#FACC15"/>` +
  `<path d="M16 30a16 16 0 0 0 32 0" fill="none" stroke="#FACC15" stroke-width="5" stroke-linecap="round"/>` +
  `<line x1="32" y1="46" x2="32" y2="54" stroke="#FACC15" stroke-width="5" stroke-linecap="round"/>` +
  `<line x1="22" y1="54" x2="42" y2="54" stroke="#FACC15" stroke-width="5" stroke-linecap="round"/>` +
  `</svg>`;

const FAVICON_DATA_URI = `data:image/svg+xml,${encodeURIComponent(FAVICON_SVG)}`;

export const metadata: Metadata = {
  title: "BACOT — Live Subtitle Reaktif",
  description:
    "Overlay subtitle real-time yang membesar, berubah warna, dan bergetar ngikutin volume mic buat TikTok Live & OBS.",
  icons: {
    icon: [{ url: FAVICON_DATA_URI, type: "image/svg+xml" }],
    shortcut: [{ url: FAVICON_DATA_URI, type: "image/svg+xml" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${montserrat.variable} ${anton.variable} ${bangers.variable} ${plusJakarta.variable}`}
    >
      <body className="antialiased selection:bg-yellow-400 selection:text-neutral-950">
        {children}
      </body>
    </html>
  );
}
