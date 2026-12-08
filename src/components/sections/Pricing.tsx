import { Section, SectionHeading } from "@/components/Section";
import { site } from "@/lib/site";

export function Pricing() {
  const { benchmark, founding, watch, managed } = site.pricing;
  const five = founding.places === 5 ? "five" : String(founding.places);
  const later = [
    {
      name: watch.name,
      price: `A$${watch.price} a month`,
      body: "One check of your own listing each month, reply drafts for new reviews that you approve and post yourself, and a fresh Benchmark twice a year. No lock-in.",
      need: "We need nothing from you. Public information only.",
    },
    {
      name: managed.name,
      price: `A$${managed.price} a month`,
      body: "We write your replies and publish them once you approve each one.",
      need: "You add us as a manager on your Google Business Profile. Never a password.",
    },
  ];
  return (
    <Section id="pricing" tone="raised" labelledBy="pricing-heading">
      <SectionHeading id="pricing-heading" title="One report, one price." />
      <div className="mt-10 grid gap-x-10 gap-y-4 border-y rule py-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)]">
        <div>
          <h3 className="text-heading text-ink">{benchmark.name}</h3>
          <p className="mt-1.5 text-ink">
            <span className="text-[2.25rem] font-semibold leading-none tracking-[-0.02em] tabular">A${benchmark.price}</span>{" "}
            <span className="text-small text-ink-soft">one-off</span>
          </p>
        </div>
        <div className="max-w-[36rem]">
          <p className="text-body text-ink">The five-page report and a 15-minute walk-through. We need your business name, suburb and trade, nothing else.</p>
          {founding.places > 0 ? (
            <p className="mt-4 border-l-2 border-accent pl-3 text-small text-ink">
              <span className="font-medium">
                Our first {five} customers pay A${founding.price}.
              </span>{" "}
              You pay up front, and we refund it in full if you tell us the report wasn’t useful. In return we ask for 20 minutes of your honest
              feedback.
            </p>
          ) : null}
        </div>
      </div>

      <details className="faq group border-b rule">
        <summary className="flex cursor-pointer items-start justify-between gap-6 py-5 text-left text-ink transition-colors duration-200 hover:text-accent">
          <h3 className="text-body font-medium">After the report: monthly options from A${watch.price}, only if you want them</h3>
          <svg className="mt-1 h-5 w-5 shrink-0 text-ink-faint transition-transform duration-300 ease-out-expo group-open:rotate-45" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
            <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </summary>
        <ul className="grid gap-6 pb-7 pt-1 md:grid-cols-2 md:gap-10">
          {later.map((r) => (
            <li key={r.name}>
              <p className="text-ink">
                <span className="font-medium">{r.name}</span> <span className="tabular text-small text-ink-soft">{r.price}</span>
              </p>
              <p className="mt-1.5 text-small text-ink-soft">{r.body}</p>
              <p className="mt-1.5 text-small text-ink-faint">{r.need}</p>
            </li>
          ))}
        </ul>
      </details>
      <p className="mt-6 text-small text-ink-faint">Prices are in Australian dollars. Invoiced by bank transfer or PayID. We don’t take card details.</p>
    </Section>
  );
}
