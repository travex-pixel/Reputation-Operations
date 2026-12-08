import { Section, SectionHeading } from "@/components/Section";

export const faqs = [
  {
    q: "How do you get the figures?",
    a: "A person opens each public listing and records what it shows, with the date. No bots, no logins, no estimates. If a figure can’t be verified, the report says so.",
  },
  {
    q: "I can see my own reviews. Why pay for this?",
    a: "You can. What’s harder to see is how you look beside the businesses a customer compares you with, and which gap matters most. That’s the report.",
  },
  {
    q: "Will this get me a higher rating or more work?",
    a: "We can’t promise that, and nobody honestly can. The report shows where you stand and what we’d do first. We don’t remove reviews, and we never buy, filter or reward them.",
  },
  {
    q: "Do you need access to my Google account?",
    a: "Not for the Benchmark or Watch. Managed needs you to add us as a manager on your profile. We never ask for a password.",
  },
];

export function Faq() {
  return (
    <Section id="faq" labelledBy="faq-heading">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-20">
        <SectionHeading id="faq-heading" title="Straight answers." />
        <div className="border-t rule">
          {faqs.map((f) => (
            <details key={f.q} className="faq group border-b rule">
              <summary className="flex cursor-pointer items-start justify-between gap-6 py-5 text-left text-ink transition-colors duration-200 hover:text-accent">
                <h3 className="text-heading">{f.q}</h3>
                <svg className="mt-1.5 h-5 w-5 shrink-0 text-ink-faint transition-transform duration-300 ease-out-expo group-open:rotate-45" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                  <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </summary>
              <p className="max-w-[40rem] pb-6 pt-1 text-body text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}
