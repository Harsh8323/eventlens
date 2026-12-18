import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource/caveat-brush/latin-400.css";
import "./globals.css";
import "./graphics.css";
export const metadata = {
  title: "EventLens | Product analytics",
  description:
    "Track custom events, compare visitor activity and find where people leave your conversion funnel.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
