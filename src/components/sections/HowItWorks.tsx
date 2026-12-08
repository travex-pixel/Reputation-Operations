import { Section, SectionHeading } from "@/components/Section";

const steps = [
  { title: "Tell us your business name, suburb and trade.", body: "" },
  {
    title: "A person reads the public listings.",
    body: "Yours, and the three to five competitors Google shows for the same search. We record what’s displayed, with the date.",
  },
  { title: "You get the PDF within three working days.", body: "And a 15-minute walk-through if you want one." },
];

export function HowItWorks() {
  return (
    <Section id="how-it-works" labelledBy="how-heading">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <SectionHeading id="how-heading" title="How it works." lede="No logins, no access, no software to install." />
        <ol className="border-t rule">
          {steps.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-b rule py-6 md:grid-cols-[4rem_1fr]">
              <span className="pt-0.5 text-[1.25rem] font-semibold leading-none tracking-[-0.02em] tabular text-ink-faint">{i + 1}</span>
              <div>
                <h3 className="text-heading text-ink">{s.title}</h3>
                {s.body ? <p className="mt-2 max-w-[34rem] text-body text-ink-soft">{s.body}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
