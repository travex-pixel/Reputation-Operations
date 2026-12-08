import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/sections/Hero";
import { Sample } from "@/components/sections/Sample";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Pricing } from "@/components/sections/Pricing";
import { Faq, faqs } from "@/components/sections/Faq";
import { Request } from "@/components/sections/Request";
import { intakeIsLive } from "@/app/audit/fields";
import { MobileCta } from "@/components/MobileCta";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: { url: "/", title: "Reputrail - See how your Google reviews compare", description: site.preview },
  twitter: { card: "summary_large_image", title: "Reputrail - See how your Google reviews compare", description: site.preview },
};

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfessionalService",
        name: site.name,
        description: site.description,
        url: site.url,
        email: site.email,
        areaServed: { "@type": "Country", name: "Australia" },
        address: { "@type": "PostalAddress", addressLocality: "Sydney", addressRegion: "NSW", addressCountry: "AU" },
        priceRange: `A$${site.pricing.benchmark.price} one-off, then from A$${site.pricing.watch.price} per month`,
        slogan: site.tagline,
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <>
      <Header />
      <main id="main">
        <Hero />
        <Sample />
        <HowItWorks />
        <Pricing />
        <Faq />
        <Request live={intakeIsLive()} />
      </main>
      <Footer />
      <MobileCta endId="request" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
