import { Document, Link, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { MATRIX_COLUMNS, type ReportModel } from "../report";
import { fmtHalf, type Row } from "../analyse";

/**
 * The Reputation Benchmark report. A4, five pages:
 *   1 the answer, 2 the comparison, 3 what we found, 4 what we would do, 5 method and evidence.
 * Charts are drawn with plain boxes so that what is printed is exactly the
 * number in the model: no chart library, no scaling surprises.
 * Nothing is repeated across pages: findings carry no advice, advice carries its reasons.
 */

const MATRIX_W = [36, 44, 58, 58, 28, 42, 60];
const C = {
  ink: "#171717",
  soft: "#55524D",
  faint: "#6B6B6B",
  rule: "#E3E0DA",
  ruleStrong: "#B5B0A6",
  paper: "#FFFFFF",
  wash: "#F6F4EF",
  accent: "#315B49",
  accentSoft: "#E6EDE8",
  neutral: "#B8B3AA",
  caution: "#9A5B2E",
};
const SERIF = "Instrument Serif";
const SANS = "Instrument Sans";

const s = StyleSheet.create({
  page: { paddingTop: 64, paddingBottom: 62, paddingHorizontal: 52, fontFamily: SANS, fontSize: 9.5, color: C.ink, lineHeight: 1.5, backgroundColor: C.paper },
  header: { position: "absolute", top: 26, left: 52, right: 52, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 0.6, borderBottomColor: C.rule, paddingBottom: 8 },
  brand: { fontFamily: SANS, fontWeight: 600, fontSize: 10.5, letterSpacing: -0.1, color: C.ink },
  headRight: { fontSize: 7.8, color: C.faint },
  footer: { position: "absolute", bottom: 26, left: 52, right: 52, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderTopWidth: 0.6, borderTopColor: C.rule, paddingTop: 7 },
  foot: { fontSize: 7.4, color: C.faint, lineHeight: 1.4 },
  /** In-page label: sentence case, semibold, quiet. */
  label: { fontSize: 8.6, fontWeight: 600, color: C.soft },
  th: { fontSize: 7.8, fontWeight: 600, color: C.faint },
  h1: { fontFamily: SERIF, fontSize: 38, lineHeight: 1.05, letterSpacing: -0.6, color: C.ink },
  h2: { fontFamily: SERIF, fontSize: 25, lineHeight: 1.1, letterSpacing: -0.3, color: C.ink },
  h3: { fontFamily: SERIF, fontSize: 15.5, lineHeight: 1.2, color: C.ink },
  lede: { fontFamily: SERIF, fontSize: 14.5, lineHeight: 1.38, color: C.ink },
  body: { fontSize: 9.8, lineHeight: 1.55, color: C.soft },
  small: { fontSize: 8.2, lineHeight: 1.45, color: C.faint },
});

const Header = ({ r }: { r: ReportModel }) => (
  <View style={s.header} fixed>
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <View style={{ width: 9, height: 9, backgroundColor: C.accent, borderRadius: 2, marginRight: 6 }} />
      <Text style={s.brand}>Reputrail</Text>
    </View>
    <Text style={s.headRight}>Reputation Benchmark  ·  {r.preparedFor.length > 52 ? `${r.preparedFor.slice(0, 50)}...` : r.preparedFor}</Text>
  </View>
);

const Footer = ({ r }: { r: ReportModel }) => (
  <View style={s.footer} fixed>
    <View style={{ maxWidth: 380 }}>
      <Text style={s.foot}>Figures are as displayed publicly on the dates shown on the last page. Checked by {r.verifiedBy}.</Text>
      {r.illustrative ? <Text style={[s.foot, { color: C.caution }]}>Illustrative sample. The businesses and every figure in it are fictional.</Text> : null}
      {r.draft ? <Text style={[s.foot, { color: C.caution }]}>DRAFT. Not for release: items remain unverified.</Text> : null}
    </View>
  </View>
);

const Shell = ({ r, children }: { r: ReportModel; children: ReactNode }) => (
  <Page size="A4" style={s.page}>
    <Header r={r} />
    {children}
    <Footer r={r} />
    {/* A draft is marked across the page itself, not only in the footer, so a crop or a forward cannot pass as final. */}
    {r.draft ? (
      <Text fixed style={{ position: "absolute", top: 330, left: 0, right: 0, textAlign: "center", fontFamily: SANS, fontWeight: 600, fontSize: 104, letterSpacing: 10, color: C.caution, opacity: 0.13, transform: "rotate(-32deg)" }}>
        DRAFT
      </Text>
    ) : null}
    {/* Page numbers: a direct, fixed child of the page, placed from the top. react-pdf drops
        dynamic text that is placed from the bottom when a line height is set. */}
    <Text style={[s.foot, { position: "absolute", top: 805, left: 52, right: 52, textAlign: "right" }]} fixed render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
  </Page>
);

const na = (v: string | number | null) => (v === null ? "n/a" : String(v));

/* ----------------------------- charts ----------------------------- */

const NAME_W = 172;
const VALUE_W = 44;
const ROW_H = 21;

/** A dashed vertical line spanning a chart's rows, with its label underneath. */
const MedianLine = ({ left, rows }: { left: string; rows: number }) => (
  <View style={{ position: "absolute", left, top: 0, height: rows * ROW_H, borderLeftWidth: 0.8, borderLeftColor: C.ruleStrong, borderLeftStyle: "dashed" }} />
);

function RatingChart({ rows, median }: { rows: Row[]; median: number | null }) {
  const vals = rows.map((r) => r.rating).filter((x): x is number => x !== null);
  const lowest = vals.length ? Math.min(...vals) : 4;
  const min = Math.max(1, Math.min(4, Math.floor((lowest - 0.25) * 2) / 2));
  const max = 5;
  const pos = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  const ticks: number[] = [];
  for (let t = min; t <= max + 1e-9; t += 0.5) ticks.push(Math.round(t * 10) / 10);
  return (
    <View>
      <View style={{ position: "relative" }}>
        <View style={{ position: "absolute", left: NAME_W, right: VALUE_W, top: 0, height: rows.length * ROW_H }}>{median !== null ? <MedianLine left={pos(median)} rows={rows.length} /> : null}</View>
        {rows.map((r) => (
          <View key={r.id} style={{ flexDirection: "row", alignItems: "center", height: ROW_H }}>
            <Text style={{ width: NAME_W, fontSize: 9, paddingRight: 8, color: r.isSubject ? C.ink : C.soft, fontWeight: r.isSubject ? 600 : 400 }}>{r.name.length > 34 ? `${r.name.slice(0, 32)}...` : r.name}</Text>
            <View style={{ flex: 1, height: ROW_H, position: "relative" }}>
              <View style={{ position: "absolute", left: 0, right: 0, top: 10.2, borderBottomWidth: 0.6, borderBottomColor: C.rule }} />
              {r.rating !== null ? (
                <View style={{ position: "absolute", left: pos(r.rating), top: r.isSubject ? 4.5 : 5.5, width: r.isSubject ? 12 : 10, height: r.isSubject ? 12 : 10, marginLeft: r.isSubject ? -6 : -5, borderRadius: 6, backgroundColor: r.isSubject ? C.accent : C.neutral }} />
              ) : null}
            </View>
            <Text style={{ width: VALUE_W, textAlign: "right", fontSize: 9.5, fontWeight: r.isSubject ? 600 : 400, color: r.rating === null ? C.faint : C.ink }}>{r.rating === null ? "n/a" : r.rating.toFixed(1)}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", marginTop: 3 }}>
        <View style={{ width: NAME_W }} />
        <View style={{ flex: 1, height: 12, position: "relative" }}>
          {ticks.map((t) => (
            <Text key={t} style={{ position: "absolute", left: pos(t), marginLeft: -10, width: 20, textAlign: "center", fontSize: 7.2, color: C.faint }}>
              {t.toFixed(1)}
            </Text>
          ))}
        </View>
        <View style={{ width: VALUE_W }} />
      </View>
      <Text style={[s.small, { marginTop: 4 }]}>
        The scale runs from {min.toFixed(1)} to 5.0, not from zero.{median !== null ? ` Dashed line: competitor median, ${median.toFixed(1)}.` : ""}
      </Text>
    </View>
  );
}

function VolumeChart({ rows, median }: { rows: Row[]; median: number | null }) {
  const vals = rows.map((r) => r.reviewCount).filter((x): x is number => x !== null);
  const max = vals.length ? Math.max(...vals) : 1;
  return (
    <View>
      <View style={{ position: "relative" }}>
        <View style={{ position: "absolute", left: NAME_W, right: VALUE_W, top: 0, height: rows.length * ROW_H }}>{median !== null ? <MedianLine left={`${(median / max) * 100}%`} rows={rows.length} /> : null}</View>
        {rows.map((r) => (
          <View key={r.id} style={{ flexDirection: "row", alignItems: "center", height: ROW_H }}>
            <Text style={{ width: NAME_W, fontSize: 9, paddingRight: 8, color: r.isSubject ? C.ink : C.soft, fontWeight: r.isSubject ? 600 : 400 }}>{r.name.length > 34 ? `${r.name.slice(0, 32)}...` : r.name}</Text>
            <View style={{ flex: 1, height: ROW_H, justifyContent: "center" }}>
              {r.reviewCount !== null ? <View style={{ width: `${Math.max(0.6, (r.reviewCount / max) * 100)}%`, height: 9, backgroundColor: r.isSubject ? C.accent : C.neutral, borderRadius: 1.5 }} /> : null}
            </View>
            <Text style={{ width: VALUE_W, textAlign: "right", fontSize: 9.5, fontWeight: r.isSubject ? 600 : 400, color: r.reviewCount === null ? C.faint : C.ink }}>{na(r.reviewCount)}</Text>
          </View>
        ))}
      </View>
      <Text style={[s.small, { marginTop: 4 }]}>Bars start at zero.{median !== null ? ` Dashed line: competitor median, ${fmtHalf(median)}.` : ""}</Text>
    </View>
  );
}

/* ---------------------- the ten most recent reviews ---------------------- */

/**
 * One square per review. Two signals, neither relying on hue alone:
 * a filled square is a low review, an outlined square is 4 or 5 stars; a tick means the business replied.
 */
const ReviewCell = ({ low, replied, size = 19 }: { low: boolean; replied: boolean; size?: number }) => (
  <View style={{ width: size, height: size, backgroundColor: low ? C.caution : C.paper, borderWidth: 1.2, borderColor: low ? C.caution : C.ruleStrong, borderRadius: 2.5, alignItems: "center", justifyContent: "center" }}>
    {replied ? (
      <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 12 12">
        <Path d="M2.2 6.4l2.5 2.5 5-5.6" stroke={low ? C.paper : C.ink} strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    ) : null}
  </View>
);

const Key = ({ low, replied, text }: { low: boolean; replied: boolean; text: string }) => (
  <View style={{ flexDirection: "row", alignItems: "center", marginRight: 16, marginTop: 6 }}>
    <ReviewCell low={low} replied={replied} size={11} />
    <Text style={[s.small, { marginLeft: 5, color: C.soft }]}>{text}</Text>
  </View>
);

function RecentStrip({ recent }: { recent: NonNullable<ReportModel["recent"]> }) {
  // The model only offers the strip when the three counts are whole numbers inside the window.
  // They are clamped again here so that nothing can make this component draw more than `w` squares.
  const w = Math.max(0, Math.min(10, Math.trunc(recent.window) || 0));
  const within = (x: number | null) => Math.max(0, Math.min(w, Math.trunc(x ?? 0) || 0));
  const low = within(recent.low);
  const lowUn = Math.min(low, within(recent.lowUnanswered));
  const replies = within(recent.replies);
  const lowAnswered = Math.max(0, low - lowUn);
  const otherReplied = Math.max(0, replies - lowAnswered);
  const otherSilent = Math.max(0, w - low - otherReplied);
  const cells: { low: boolean; replied: boolean }[] = [
    ...Array(lowUn).fill({ low: true, replied: false }),
    ...Array(lowAnswered).fill({ low: true, replied: true }),
    ...Array(otherReplied).fill({ low: false, replied: true }),
    ...Array(otherSilent).fill({ low: false, replied: false }),
  ].slice(0, w);
  return (
    <View>
      <View style={{ flexDirection: "row" }}>
        {cells.map((c, i) => (
          <View key={i} style={{ marginRight: 5 }}>
            <ReviewCell low={c.low} replied={c.replied} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        <Key low replied={false} text={`3 stars or lower, no reply: ${lowUn}`} />
        <Key low replied text={`3 stars or lower, replied: ${lowAnswered}`} />
        <Key low={false} replied text={`4 or 5 stars, replied: ${otherReplied}`} />
        <Key low={false} replied={false} text={`4 or 5 stars, no reply: ${otherSilent}`} />
      </View>
      <Text style={[s.small, { marginTop: 5 }]}>Grouped by type, not in date order.</Text>
    </View>
  );
}

/* ----------------------------- pages ----------------------------- */

const SectionTitle = ({ title, intro }: { title: string; intro?: string }) => (
  <View style={{ marginBottom: 18, marginTop: 6 }}>
    <Text style={s.h2}>{title}</Text>
    {intro ? <Text style={[s.body, { marginTop: 8, maxWidth: 430 }]}>{intro}</Text> : null}
  </View>
);

const Th = ({ children, w, right }: { children: ReactNode; w?: number | string; right?: boolean }) => (
  <Text style={[s.th, { width: w, flex: w ? undefined : 1, textAlign: right ? "right" : "left" }]}>{children}</Text>
);

export function BenchmarkReport({ r }: { r: ReportModel }) {
  const allStrengths = r.opportunities.length > 0 && r.opportunities.every((o) => o.kind === "strength");
  const hasNa = r.rows.some((row) => row.rating === null || row.reviewCount === null || row.newestAge === null || row.replies === null);
  const matrixHasNa = r.matrix.some((m) => m.cells.some((c) => c.status === "unavailable"));
  const matrixHasMarked = r.matrix.some((m) => m.cells.some((c) => c.status === "stale" || c.status === "indicative"));
  const statusWord = (st: string) => (st === "verified" ? "Verified" : st === "stale" ? "Out of date" : st === "indicative" ? "Indicative" : "Not available");
  /** Extra facts about the subject, grouped by where and when they were read. */
  const extraGroups: { head: string; items: string[] }[] = [];
  for (const e of r.extras) {
    const head = `${e.source}${e.observed ? `, ${e.observed}` : ""}`;
    const item = `${e.metric}: ${e.status === "verified" ? e.value : `${e.value} (${statusWord(e.status).toLowerCase()})`}`;
    const g = extraGroups.find((x) => x.head === head);
    if (g) g.items.push(item);
    else extraGroups.push({ head, items: [item] });
  }
  /** Which recommendation answers a finding, for the pointer on the findings page. */
  const recFor = (because: string | undefined, title: string) => {
    const needle = because ?? `${title.charAt(0).toLowerCase()}${title.slice(1)}`;
    const i = r.recommendations.findIndex((x) => x.because.includes(needle));
    return i === -1 ? null : i + 1;
  };

  return (
    <Document title={`${r.draft ? "DRAFT, not for release. " : ""}Reputation Benchmark: ${r.preparedFor}`} author="Reputrail" subject={`${r.industry}, ${r.area}`} creator="Reputrail benchmark engine">
      {/* 1. The answer */}
      <Shell r={r}>
        <View style={{ marginTop: 34 }}>
          <Text style={[s.h1, { fontSize: r.preparedFor.length > 34 ? 30 : 38 }]}>{r.preparedFor}</Text>
          <Text style={[s.body, { marginTop: 10 }]}>
            Reputation Benchmark  ·  {r.industry}  ·  {r.area}  ·  Prepared {r.preparedOn}
          </Text>
        </View>

        <View style={{ flexDirection: "row", marginTop: 34, borderTopWidth: 0.8, borderTopColor: C.ink }}>
          {r.keyFigures.map((k, i) => (
            <View key={k.label} style={{ flex: 1, paddingTop: 12, paddingRight: 12, borderLeftWidth: i ? 0.6 : 0, borderLeftColor: C.rule, paddingLeft: i ? 14 : 0 }}>
              <Text style={s.label}>{k.label}</Text>
              <Text style={{ fontFamily: SERIF, fontSize: 31, lineHeight: 1.1, marginTop: 5, color: C.ink }}>{k.value}</Text>
              <Text style={[s.small, { marginTop: 3 }]}>{k.note}</Text>
            </View>
          ))}
        </View>

        <View style={{ marginTop: 32, maxWidth: 400 }}>
          <Text style={s.lede}>{r.summary[0]}</Text>
        </View>
        {r.operatorNote ? (
          <View style={{ marginTop: 16, paddingLeft: 12, borderLeftWidth: 1.5, borderLeftColor: C.accent, maxWidth: 400 }}>
            <Text style={s.label}>A note from {r.verifiedBy}</Text>
            <Text style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 12.5, lineHeight: 1.4, marginTop: 4, color: C.ink }}>{r.operatorNote}</Text>
          </View>
        ) : null}

        {r.opportunities.length ? (
          <View style={{ marginTop: 28, backgroundColor: C.wash, borderRadius: 4, paddingVertical: 14, paddingHorizontal: 16 }}>
            <Text style={s.label}>{allStrengths ? "What to protect" : "Where to look first"}</Text>
            {r.opportunities.map((o, i) => (
              <View key={o.id} style={{ flexDirection: "row", marginTop: 8 }}>
                <Text style={{ width: 18, fontFamily: SERIF, fontSize: 13, color: C.accent }}>{i + 1}</Text>
                <Text style={{ flex: 1, fontSize: 10.6, fontWeight: 500, color: C.ink }}>{o.title}</Text>
              </View>
            ))}
            <Text style={[s.small, { marginTop: 9, marginLeft: 18, color: C.soft }]}>{r.opportunitiesNote ? `${r.opportunitiesNote} ` : ""}The detail is on page 3 and the steps, in order, on page 4.</Text>
          </View>
        ) : (
          <Text style={[s.body, { marginTop: 18, maxWidth: 400 }]}>{r.summary[1] ?? ""}</Text>
        )}

        {r.recent ? (
          <View style={{ marginTop: 30 }} wrap={false}>
            <Text style={[s.label, { marginBottom: 8 }]}>Your {r.recent.window} most recent Google reviews</Text>
            <RecentStrip recent={r.recent} />
          </View>
        ) : null}

        <Text style={[s.small, { marginTop: 22, maxWidth: 430 }]}>
          {r.draft ? "This is a draft. Some figures are not yet verified." : "Every figure in this report was read from a public listing by a person."} Sources and dates are on the last page.{hasNa || matrixHasNa ? " Where something could not be verified it is shown as “n/a”, never as zero or an estimate." : ""}
        </Text>
      </Shell>

      {/* 2. The comparison */}
      <Shell r={r}>
        <SectionTitle
          title="Side by side with the businesses Google showed next to you"
          intro={`The first ${r.rows.length - 1} ${r.industry.toLowerCase()} businesses shown for the search "${r.searchQuery}" on ${r.dataTo}, leaving out advertisements and directories. Results change with the day and with where the searcher is.`}
        />
        <Text style={[s.label, { marginBottom: 6 }]}>Google rating</Text>
        <RatingChart rows={r.rows} median={r.ratingMedian} />
        <Text style={[s.label, { marginTop: 24, marginBottom: 6 }]}>Number of Google reviews</Text>
        <VolumeChart rows={r.rows} median={r.countMedian} />

        <View style={{ marginTop: 26 }} wrap={false}>
          <Text style={[s.label, { marginBottom: 7 }]}>How current, and how often answered</Text>
          <View style={{ flexDirection: "row", paddingBottom: 5, borderBottomWidth: 0.8, borderBottomColor: C.ink }}>
            <Th>Business</Th>
            <Th w={120} right>
              Newest review
            </Th>
            <Th w={150} right>
              Replies to the last 10 reviews
            </Th>
          </View>
          {r.rows.map((row) => (
            <View key={row.id} style={{ flexDirection: "row", paddingVertical: 6, borderBottomWidth: 0.6, borderBottomColor: C.rule, backgroundColor: row.isSubject ? C.accentSoft : C.paper }}>
              <Text style={{ flex: 1, fontSize: 9.4, paddingLeft: row.isSubject ? 6 : 0, fontWeight: row.isSubject ? 600 : 400 }}>{row.name}</Text>
              <Text style={{ width: 120, textAlign: "right", fontSize: 9.4, fontWeight: row.isSubject ? 600 : 400, color: row.newestAge ? C.ink : C.caution }}>{row.newestAge ?? "n/a"}</Text>
              <Text style={{ width: 150, textAlign: "right", fontSize: 9.4, paddingRight: row.isSubject ? 6 : 0, fontWeight: row.isSubject ? 600 : 400, color: row.replies === null ? C.caution : C.ink }}>{row.replies === null ? "n/a" : `${row.replies} of 10`}</Text>
            </View>
          ))}
          <Text style={[s.small, { marginTop: 6 }]}>Google shows review dates as phrases such as “3 weeks ago”, so ages are given as ranges.{hasNa ? " n/a means the figure could not be verified." : ""}</Text>
        </View>
      </Shell>

      {/* 3. What we found */}
      <Shell r={r}>
        <SectionTitle
          title={allStrengths ? "What is working, and worth protecting" : r.opportunities.length === 1 ? "The one thing most worth your attention" : `The ${["", "", "two", "three"][r.opportunities.length] ?? "three"} things most worth your attention`}
          intro={r.opportunitiesNote || undefined}
        />
        {r.opportunities.map((o, i) => {
          const rec = recFor(o.because, o.title);
          return (
            <View key={o.id} style={{ flexDirection: "row", paddingVertical: 17, borderTopWidth: i === 0 ? 0.8 : 0.6, borderTopColor: i === 0 ? C.ink : C.rule }} wrap={false}>
              <Text style={{ width: 36, fontFamily: SERIF, fontSize: 30, lineHeight: 1, color: C.accent }}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.h3}>{o.title}</Text>
                <View style={{ flexDirection: "row", marginTop: 10 }}>
                  <Text style={[s.label, { width: 100, marginTop: 1 }]}>What we saw</Text>
                  <Text style={[s.body, { flex: 1, color: C.ink }]}>{o.finding}</Text>
                </View>
                <View style={{ flexDirection: "row", marginTop: 7 }}>
                  <Text style={[s.label, { width: 100, marginTop: 1 }]}>Why it matters</Text>
                  <Text style={[s.body, { flex: 1 }]}>{o.why}</Text>
                </View>
                {rec ? <Text style={[s.small, { marginTop: 8, marginLeft: 100, color: C.accent, fontWeight: 600 }]}>{allStrengths ? "What we would keep doing" : "What we would do"}: step {rec} on the next page.</Text> : null}
              </View>
            </View>
          );
        })}
        {r.themes ? (
          <View style={{ marginTop: 22, paddingTop: 16, borderTopWidth: 0.6, borderTopColor: C.rule }} wrap={false}>
            <View style={{ flexDirection: "row" }}>
              <View style={{ flex: 1, paddingRight: 16 }}>
                <Text style={[s.label, { marginBottom: 5 }]}>What customers praise</Text>
                {r.themes.praise.length ? r.themes.praise.map((t) => <Text key={t} style={[s.body, { marginBottom: 3 }]}>{t}</Text>) : <Text style={s.body}>Nothing recurring in the reviews read.</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.label, { marginBottom: 5 }]}>What comes up as a complaint</Text>
                {r.themes.complaints.length ? r.themes.complaints.map((t) => <Text key={t} style={[s.body, { marginBottom: 3 }]}>{t}</Text>) : <Text style={s.body}>Nothing recurring in the reviews read.</Text>}
              </View>
            </View>
            <Text style={[s.small, { marginTop: 5 }]}>From {r.themes.reviewsRead} recent reviews read in full. Our summary of what was written. No reviewer is quoted or named.</Text>
          </View>
        ) : null}
      </Shell>

      {/* 4. What we would do */}
      <Shell r={r}>
        <SectionTitle title={allStrengths ? "What we would keep doing" : "What we would do, in order"} />
        <View style={{ flexDirection: "row", paddingBottom: 5, borderBottomWidth: 0.8, borderBottomColor: C.ink }}>
          <Th w={24}>Step</Th>
          <Th>Action</Th>
          <Th w={84}>Effort</Th>
          <Th w={70} right>
            Start
          </Th>
        </View>
        {r.recommendations.map((o, i) => (
          <View key={o.key} style={{ flexDirection: "row", paddingVertical: 10, borderBottomWidth: 0.6, borderBottomColor: C.rule }} wrap={false}>
            <Text style={{ width: 24, fontFamily: SERIF, fontSize: 15, lineHeight: 1, color: C.accent }}>{i + 1}</Text>
            <View style={{ flex: 1, paddingRight: 14 }}>
              <Text style={{ fontSize: 10.2, fontWeight: 600 }}>{o.title}</Text>
              <Text style={[s.body, { fontSize: 9.4, marginTop: 3 }]}>{o.detail}</Text>
              <Text style={[s.small, { marginTop: 4 }]}>Because {o.because.join("; ")}.</Text>
            </View>
            <Text style={{ width: 84, fontSize: 9.2, color: C.soft }}>{o.effort}</Text>
            <Text style={{ width: 70, fontSize: 9.2, color: C.soft, textAlign: "right" }}>{o.when}</Text>
          </View>
        ))}

        <View style={{ marginTop: 24 }} wrap={false}>
          <Text style={[s.label, { marginBottom: 5 }]}>What this report does not show</Text>
          {r.notAssessed.map((t) => (
            <Text key={t} style={[s.body, { fontSize: 9.2, marginBottom: 2.5 }]}>
              {t}
            </Text>
          ))}
        </View>
      </Shell>

      {/* 5. Method and evidence */}
      <Shell r={r}>
        <SectionTitle title="How this was put together" />
        <View style={{ flexDirection: "row" }}>
          <View style={{ flex: 1, paddingRight: 18 }}>
            {[
              ["Who", `Every figure was read from the public listing in a web browser by ${r.verifiedBy}. Nothing was taken from a login, an automated tool or an estimate.`],
              ["Competitors", `The first ${r.rows.length - 1} trading businesses in the same trade shown for the search "${r.searchQuery}", leaving out advertisements, directories and listings with no reviews.`],
            ].map(([k, v]) => (
              <View key={k} style={{ flexDirection: "row", marginBottom: 5 }}>
                <Text style={[s.label, { width: 72, marginTop: 0.5 }]}>{k}</Text>
                <Text style={[s.body, { flex: 1, fontSize: 9.1 }]}>{v}</Text>
              </View>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            {[
              ["Recent", "The 10 newest reviews, sorted by newest."],
              ["Low review", "3 stars or lower."],
              ["Median", "The middle figure among the competitors, not including you. With an even number it is the midpoint. A rating midpoint is rounded to one decimal."],
              ["Gap", "A rating difference under 0.2 stars is not treated as a gap."],
            ].map(([k, v]) => (
              <View key={k} style={{ flexDirection: "row", marginBottom: 5 }}>
                <Text style={[s.label, { width: 66, marginTop: 0.5 }]}>{k}</Text>
                <Text style={[s.body, { flex: 1, fontSize: 9.1 }]}>{v}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ marginTop: 10 }}>
          <Text style={[s.label, { marginBottom: 7 }]}>Google figures as recorded</Text>
          <View style={{ flexDirection: "row", alignItems: "flex-end", paddingBottom: 5, borderBottomWidth: 0.8, borderBottomColor: C.ink }}>
            <Th w={16}>No.</Th>
            <Th>Business</Th>
            {MATRIX_COLUMNS.map((c, i) => (
              <Th key={c} w={MATRIX_W[i]} right>
                {c}
              </Th>
            ))}
          </View>
          {r.matrix.map((m, n) => (
            <View key={m.business} style={{ flexDirection: "row", paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: C.rule }} wrap={false}>
              <Text style={{ width: 16, fontSize: 8.4, color: C.faint }}>{n + 1}</Text>
              <Text style={{ flex: 1, fontSize: 8.4, fontWeight: m.isSubject ? 600 : 400, paddingRight: 6 }}>{m.business}</Text>
              {m.cells.map((c, i) => (
                <Text key={i} style={{ width: MATRIX_W[i], fontSize: 8.4, textAlign: "right", color: c.status === "verified" ? C.ink : c.status === "not_collected" ? C.faint : C.caution }}>
                  {c.status === "not_collected" ? "-" : c.status === "verified" || c.status === "unavailable" ? c.text : `${c.text}*`}
                </Text>
              ))}
            </View>
          ))}
          <Text style={[s.small, { marginTop: 5 }]}>
            Low means 3 stars or lower. The last three columns are counted within the 10 most recent reviews. A dash means the figure is not collected for competitors.{matrixHasNa ? " n/a means it could not be verified." : ""}
            {matrixHasMarked ? " An asterisk marks a figure that is out of date or not confirmed. It is not used in the analysis." : ""}
          </Text>
        </View>

        <View style={{ marginTop: 12 }}>
          <Text style={[s.label, { marginBottom: 5 }]}>Where and when each was read</Text>
          {r.matrix.map((m, n) => (
            <View key={m.business} style={{ flexDirection: "row", paddingVertical: 2 }} wrap={false}>
              <Text style={{ width: 16, fontSize: 8, color: C.faint }}>{n + 1}</Text>
              <Text style={{ flex: 1, fontSize: 8, color: C.soft }}>
                {/^https:\/\//i.test(m.url) ? (
                  <Link src={m.url} style={{ color: C.accent, textDecoration: "none" }}>
                    {m.url.replace(/^https?:\/\/(www\.)?/, "").length > 64 ? `${m.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 62)}...` : m.url.replace(/^https?:\/\/(www\.)?/, "")}
                  </Link>
                ) : (
                  "No listing link recorded"
                )}
              </Text>
              <Text style={{ width: 170, fontSize: 8, color: C.soft, textAlign: "right" }}>{m.recordedAt}</Text>
            </View>
          ))}
        </View>

        {extraGroups.length ? (
          <View style={{ marginTop: 12 }} wrap={false}>
            <Text style={[s.label, { marginBottom: 5 }]}>Also recorded for {r.preparedFor.length > 50 ? "the business" : r.preparedFor}</Text>
            {extraGroups.map((g) => (
              <View key={g.head} style={{ flexDirection: "row", paddingVertical: 2.6 }}>
                <Text style={{ width: 16 }} />
                <Text style={{ flex: 1, fontSize: 8.2, color: C.ink, paddingRight: 10 }}>{g.items.join("  ·  ")}</Text>
                <Text style={{ width: 214, fontSize: 8, color: C.soft, textAlign: "right" }}>{g.head}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ marginTop: 10 }} wrap={false}>
          <Text style={s.small}>
            Source for Google figures: each business’s public Google listing. Reputrail is independent and is not affiliated with, endorsed by or a partner of Google. This report records what was publicly displayed at the times shown. Ratings and reviews change. It is not a valuation, and it does not promise any change in ratings, rankings, enquiries or revenue. Method version {r.protocolVersion}. Report reference {r.id}.
          </Text>
        </View>
      </Shell>
    </Document>
  );
}
