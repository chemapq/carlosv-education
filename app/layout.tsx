import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Questrial } from "next/font/google";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/useAuth";
import { Soporte } from "@/components/Soporte";

const bebas = Bebas_Neue({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-bebas",
  display: "swap",
});

const questrial = Questrial({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-questrial",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Carlos V Education — Español para el mundo",
  description:
    "Evalúa tu nivel de español online (con voz y pronunciación) y construye tu ruta formativa hacia el empleo y la vida en España.",
  icons: { icon: "/brand/lion-256.png" },
};

export const viewport: Viewport = {
  themeColor: "#b81b19",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${bebas.variable} ${questrial.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        <I18nProvider>
          <AuthProvider>
            {children}
            <Soporte />
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
