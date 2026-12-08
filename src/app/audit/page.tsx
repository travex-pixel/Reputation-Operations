import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { RequestForm } from "@/components/RequestForm";
import { TextLink } from "@/components/Button";
import { intakeIsLive } from "./fields";

export const metadata: Metadata = {
  title: "Request your Reputation Benchmark",
  description: "Tell us your business name, suburb and trade. A person reads the public listings and sends you a five-page report within three working days.",
  alternates: { canonical: "/audit" },
  robots: { index: true, follow: true },
  openGraph: {
    url: "/audit",
    title: "Request your Reputation Benchmark · Reputrail",
    description: "A five-page report on how your Google reviews compare with the businesses next to you.",
  },
  twitter: { card: "summary_large_image", title: "Request your Reputation Benchmark · Reputrail" },
};

export default function RequestPage() {
  return (
    <>
      <Header />
      <main id="main" className="bg-ground-raised">
        <div className="container-x grid gap-10 py-10 md:py-20 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
          <div>
            <h1 className="text-title text-ink">Request your Benchmark.</h1>
            <p className="mt-5 max-w-[30rem] text-lede text-ink-soft">
              Four fields. A person replies within one working day to confirm we have the right business and the price. The report follows within
              three working days.
            </p>
            <p className="mt-4 max-w-[30rem] text-small text-ink">No logins or access needed. We only use what’s already public.</p>
            <div className="mt-6">
              <TextLink href="/#sample">See the sample report</TextLink>
            </div>
          </div>
          <RequestForm live={intakeIsLive()} />
        </div>
      </main>
      <Footer />
    </>
  );
}
