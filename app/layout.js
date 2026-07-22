import { Providers } from "./providers";
import "./globals.css";

export const metadata = {
  title: "IPT Computer Center",
  description: "Student Management Portal — IPT Computer Center",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
