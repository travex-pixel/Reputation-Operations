import Link from "next/link";
import { ButtonLink, TextLink } from "@/components/Button";
import { SamplePage } from "@/components/SamplePage";
import { site } from "@/lib/site";

const alt =
  "First page of a sample Reputation Benchmark for a fictional plumber: a 4.3-star Google rating from 41 reviews, fourth of five businesses compared, with three things to look at first.";

export function Hero() {
  const { benchmark } = site.pricing;
  return (
    <section className="bg-ground" aria-labelledby="hero-heading">
      <div className="container-x grid gap-10 pb-16 pt-8 md:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.78fr)] lg:items-center lg:gap-x-16 lg:pb-24 lg:pt-16">
        <div className="max-w-[37rem]">
          <h1 id="hero-heading" className="text-[clamp(2.25rem,1.45rem+3.4vw,3.75rem)] font-semibold leading-[1.05] tracking-[-0.032em] text-ink">
            See how your Google reviews compare with the businesses next to you.
          </h1>
          <p className="mt-6 max-w-[33rem] text-lede text-ink-soft">
            The Reputation Benchmark is a five-page report: your rating, reviews and replies beside three to five local competitors, the
            gaps a customer can see, and what to fix first.
          </p>
          <p className="mt-4 max-w-[33rem] text-body text-ink-soft">
            It shows what someone sees when they search for your trade in your area, on the day we look.
          </p>

          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-6">
            <ButtonLink href="/#request" size="lg" className="w-full sm:w-auto">
              Request your Benchmark
            </ButtonLink>
            <TextLink href="/#sample">See the sample report</TextLink>
          </div>

          <p className="mt-6 max-w-[33rem] text-small text-ink-soft">
            <span className="tabular font-medium text-ink">A${benchmark.price}</span>, one-off. A person checks every figure. No logins.
          </p>
        </div>

        <Link href="/#sample" className="group mx-auto block w-full max-w-[26rem] lg:max-w-none" aria-label="See the pages of the sample report">
          {/* Phones get the top of page one, cropped to its text, so the figures can be read. Wider screens get the whole sheet. */}
          <SamplePage page="1-top" priority sizes="92vw" alt={alt} className="sm:hidden" />
          <SamplePage
            page={1}
            sizes="(min-width: 64rem) 30rem, 26rem"
            alt={alt}
            className="hidden transition-transform duration-300 ease-out-quart group-hover:-translate-y-0.5 sm:block"
          />
          <span className="mt-3 block text-center text-[0.8125rem] text-ink-faint">Sample report. The business and its figures are fictional.</span>
        </Link>
      </div>
    </section>
  );
}
