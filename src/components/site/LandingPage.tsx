import Header from "./Header";
import NewsFeature from "./NewsFeature";
import NewsletterCard from "./NewsletterCard";
import Footer from "./Footer";

export default function LandingPage({ inert, bottomPad }: { inert: boolean; bottomPad: boolean }) {
  return (
    <div
      id="top"
      // `inert` blocks interaction/focus with the website while any overlay or stage owns the screen.
      inert={inert}
      aria-hidden={inert || undefined}
      className="flex min-h-screen flex-col bg-[#f4f6fa] text-slate-800"
    >
      <Header />
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 content-center gap-5 px-4 py-5 lg:grid-cols-[1.25fr_1fr]">
        <NewsFeature />
        <NewsletterCard />
      </main>
      <Footer />
      <div style={{ height: bottomPad ? 240 : 0 }} className="transition-[height] duration-300" />
    </div>
  );
}
