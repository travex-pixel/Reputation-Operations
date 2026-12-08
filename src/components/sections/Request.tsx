import { Section } from "@/components/Section";
import { RequestForm } from "@/components/RequestForm";

/** The closing section is the intake itself. `live` is false until a delivery destination is configured. */
export function Request({ live }: { live: boolean }) {
  return (
    <Section id="request" tone="raised" labelledBy="request-heading">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <div>
          <h2 id="request-heading" className="text-title text-ink">
            Request your Benchmark.
          </h2>
          <p className="mt-5 max-w-[30rem] text-lede text-ink-soft">
            {live
              ? "Four fields. A person replies within one working day to confirm we have the right business and the price. Nothing is charged until you say go ahead."
              : "Email us these four details and a person replies within one working day to confirm the business and the price."}
          </p>
        </div>
        <RequestForm live={live} />
      </div>
    </Section>
  );
}
