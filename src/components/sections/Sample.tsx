import { Section, SectionHeading } from "@/components/Section";
import { SamplePage } from "@/components/SamplePage";
import { ButtonLink } from "@/components/Button";
import { site } from "@/lib/site";

const pages = [
  { page: 2, title: "How you compare", body: "Rating, review count, newest review and replies, side by side.", alt: "Sample page two: a rating chart, a review-count chart and a comparison table for five fictional plumbing businesses." },
  { page: 3, title: "What stands out", body: "Up to three findings the evidence supports. Fewer if there are fewer.", alt: "Sample page three: three findings, each with what was seen and why it matters." },
  { page: 4, title: "What to do, in order", body: "Each step with the figures behind it, the effort and when to start.", alt: "Sample page four: four numbered steps, each with its reason, effort and start time." },
  { page: 5, title: "Where every figure came from", body: "The listing each figure was read from, and when a person read it.", alt: "Sample page five: the method, a table of every recorded figure, and the link and time for each listing." },
] as const;

export function Sample() {
  return (
    <Section id="sample" tone="raised" labelledBy="sample-heading">
      <SectionHeading
        id="sample-heading"
        title="This is the report you get."
        lede="Made by the same system, for a fictional plumber. Yours has your figures and your competitors."
      />
      <ul className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-8 sm:overflow-visible sm:pb-0 lg:grid-cols-4 lg:gap-8">
        {pages.map((p) => (
          <li key={p.page} className="w-[74%] shrink-0 snap-start sm:w-auto">
            <a href={`/sample/page-${p.page}.png`} className="block" aria-label={`${p.title}: open page ${p.page} of the sample report`}>
              <SamplePage page={p.page} alt={p.alt} sizes="(min-width: 64rem) 22vw, (min-width: 40rem) 45vw, 74vw" />
            </a>
            <h3 className="mt-4 text-heading text-ink">{p.title}</h3>
            <p className="mt-1.5 text-small text-ink-soft">{p.body}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[0.8125rem] text-ink-faint sm:hidden">Swipe to see more pages.</p>
      <div className="mt-8 sm:mt-10">
        <ButtonLink href={site.sample.pdf} variant="secondary" className="w-full sm:w-auto">
          Open the full sample (PDF, {site.sample.pages} pages)
        </ButtonLink>
      </div>
    </Section>
  );
}
