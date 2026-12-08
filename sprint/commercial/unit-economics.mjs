/**
 * Reputrail unit economics, revision 2 (after the commercial red-team review).
 * Run: node sprint/commercial/unit-economics.mjs
 *
 * Every input is labelled: B = outside benchmark (see sprint/research/03-commercial-benchmarks.md,
 * mostly snippet-level), A = assumption nobody has tested. Nothing here is measured yet.
 * This is not a forecast. It shows what has to be true.
 */
const price = { benchmark: 190, founding: 95, watch: 99, managed: 499 };
const rate = { admin: 35, blended: 50, consultant: 85 }; // admin and consultant: B (03 section 7). blended: A, a rate chosen between them
const fixedMonthly = 45; // A: Vercel Pro (the free plan is non-commercial), domain, one mailbox

const scenarios = {
  bear: {
    acceptFounding: 0.015, // A: prepaid A$95 with a refund, cold call to a tradie
    acceptList: 0.007, // A: prepaid A$190, cold
    dialsPerHour: 12, // A, includes list building and Do Not Call checks
    verifyHours: 1.75, // B/A: research estimate of 10-15 min a listing, slow end, plus write-up
    handoverHours: 1.0, // A: walk-through, feedback, scheduling, invoice, one follow-up
    refundRate: 0.3, // A
    toRecurring: 0.1, // A: no benchmark exists for audit to retainer
    managedShare: 0.0, // A: nobody grants manager access
    months: 4, // A
    watchHoursPerMonth: 1.5, // A
    managedHoursPerMonth: 4.0, // A
  },
  base: {
    acceptFounding: 0.03, // A: the low end of the generic B2B call-to-meeting range (2.7-4.8%, B). A meeting is not a prepaid order
    acceptList: 0.015, // A
    dialsPerHour: 15,
    verifyHours: 1.25, // A: about 55 min checking five listings, 20 min note and checks
    handoverHours: 0.75,
    refundRate: 0.15,
    toRecurring: 0.2,
    managedShare: 0.25,
    months: 8.6, // B: First Page Sage, US agencies with 1-10 staff
    watchHoursPerMonth: 1.0,
    managedHoursPerMonth: 3.5,
  },
  bull: {
    acceptFounding: 0.048, // B: top of the generic range
    acceptList: 0.03,
    dialsPerHour: 18,
    verifyHours: 0.75, // A: the worksheet's own estimate plus a short note
    handoverHours: 0.5,
    refundRate: 0.05,
    toRecurring: 0.35,
    managedShare: 0.4,
    months: 14,
    watchHoursPerMonth: 0.6,
    managedHoursPerMonth: 3.0,
  },
};

const r0 = (n) => Math.round(n);
const r1 = (n) => Math.round(n * 10) / 10;

function compute(s) {
  const fulfil = s.verifyHours + s.handoverHours;
  const sellFounding = 1 / s.acceptFounding / s.dialsPerHour;
  const sellList = 1 / s.acceptList / s.dialsPerHour;
  const keep = 1 - s.refundRate;

  // A1. One-off at list price, prepaid, refund if not useful
  const a1 = { model: "A1. One-off at A$190", revenue: price.benchmark * keep, hours: sellList + fulfil };
  // A2. One-off at the founding price
  const a2 = { model: "A2. One-off at A$95 (founding)", revenue: price.founding * keep, hours: sellFounding + fulfil };

  // Recurring value and effort for one customer who moves to a monthly service
  const ltv = ((1 - s.managedShare) * price.watch + s.managedShare * price.managed) * s.months;
  const serviceHours = ((1 - s.managedShare) * s.watchHoursPerMonth + s.managedShare * s.managedHoursPerMonth) * s.months;
  const perSub = 1 / s.toRecurring;

  // B. Free Benchmark as the door-opener (accepted at the founding rate x 2, A), Watch only
  const sellFree = 1 / Math.min(1, s.acceptFounding * 2) / s.dialsPerHour;
  const b = { model: "B. Free Benchmark, then Watch only", revenue: price.watch * s.months, hours: perSub * (sellFree + fulfil) + s.watchHoursPerMonth * s.months };

  // C. Founding-price Benchmark, then Watch or Managed (per recurring customer won, counting every Benchmark it took)
  const c = { model: "C. A$95 Benchmark, then Watch or Managed", revenue: perSub * price.founding * keep + ltv, hours: perSub * (sellFounding + fulfil) + serviceHours };

  // C0. As C but nobody takes Managed
  const c0 = { model: "C0. As C, with no Managed customers", revenue: perSub * price.founding * keep + price.watch * s.months, hours: perSub * (sellFounding + fulfil) + s.watchHoursPerMonth * s.months };

  return { fulfil, sellFounding, sellList, perSub, rows: [a1, a2, b, c, c0].map((m) => ({ ...m, perHour: m.revenue / m.hours })) };
}

console.log("Return per founder hour (A$), counting selling, delivery and service time\n");
console.log("| Model | Bear | Base | Bull |\n|---|---|---|---|");
const out = Object.fromEntries(Object.entries(scenarios).map(([k, s]) => [k, compute(s)]));
for (let i = 0; i < out.base.rows.length; i++) console.log(`| ${out.base.rows[i].model} | ${r0(out.bear.rows[i].perHour)} | ${r0(out.base.rows[i].perHour)} | ${r0(out.bull.rows[i].perHour)} |`);

console.log("\n| Per unit | Bear | Base | Bull |\n|---|---|---|---|");
console.log(`| Hours to deliver one Benchmark (verify, write, hand over) | ${r1(out.bear.fulfil)} | ${r1(out.base.fulfil)} | ${r1(out.bull.fulfil)} |`);
console.log(`| Calling hours per accepted A$95 Benchmark | ${r1(out.bear.sellFounding)} | ${r1(out.base.sellFounding)} | ${r1(out.bull.sellFounding)} |`);
console.log(`| Calling hours per accepted A$190 Benchmark | ${r1(out.bear.sellList)} | ${r1(out.base.sellList)} | ${r1(out.bull.sellList)} |`);
console.log(`| Benchmarks delivered per recurring customer | ${r1(out.bear.perSub)} | ${r1(out.base.perSub)} | ${r1(out.bull.perSub)} |`);
console.log(`| Founder hours to win and serve one recurring customer (model C) | ${r0(out.bear.rows[3].hours)} | ${r0(out.base.rows[3].hours)} | ${r0(out.bull.rows[3].hours)} |`);

const s = scenarios.base;
const gm = (p, h) => `${r0(((p - h * rate.blended) / p) * 100)}%`;
const fulfil = s.verifyHours + s.handoverHours;
console.log(`\nGross margin before selling time, base case, at A$${rate.blended} an hour\n`);
console.log("| Product | Price | Hours | Labour cost | Gross margin |\n|---|---|---|---|---|");
console.log(`| Benchmark, list | ${price.benchmark} | ${fulfil} | ${r0(fulfil * rate.blended)} | ${gm(price.benchmark, fulfil)} |`);
console.log(`| Benchmark, founding | ${price.founding} | ${fulfil} | ${r0(fulfil * rate.blended)} | ${gm(price.founding, fulfil)} |`);
console.log(`| Watch, per month | ${price.watch} | ${s.watchHoursPerMonth} | ${r0(s.watchHoursPerMonth * rate.blended)} | ${gm(price.watch, s.watchHoursPerMonth)} |`);
console.log(`| Managed, per month | ${price.managed} | ${s.managedHoursPerMonth} | ${r0(s.managedHoursPerMonth * rate.blended)} | ${gm(price.managed, s.managedHoursPerMonth)} |`);

console.log("\nModel C, base case: what moves the hourly return\n");
console.log("| Change one input | Return per hour (A$) |\n|---|---|");
const baseC = compute(s).rows[3].perHour;
console.log(`| Base case | ${r0(baseC)} |`);
for (const [label, patch] of [
  ["Conversion to recurring 10% instead of 20%", { toRecurring: 0.1 }],
  ["Conversion to recurring 35%", { toRecurring: 0.35 }],
  ["Nobody takes Managed", { managedShare: 0 }],
  ["Half of recurring customers take Managed", { managedShare: 0.5 }],
  ["Benchmark takes 3 hours to deliver", { verifyHours: 2.0, handoverHours: 1.0 }],
  ["Benchmark takes 1.25 hours to deliver", { verifyHours: 0.75, handoverHours: 0.5 }],
  ["Customers stay 4 months instead of 8.6", { months: 4 }],
  ["Referrals: no calling time at all", { acceptFounding: 1, dialsPerHour: 1000 }],
]) console.log(`| ${label} | ${r0(compute({ ...s, ...patch }).rows[3].perHour)} |`);

console.log("\nCapacity, base mix, half of the hours spent serving recurring customers\n");
console.log("| Founder hours a month | Recurring customers carried | Recurring revenue a month (A$) |\n|---|---|---|");
const hoursPerCustomer = (1 - s.managedShare) * s.watchHoursPerMonth + s.managedShare * s.managedHoursPerMonth;
const revPerCustomer = (1 - s.managedShare) * price.watch + s.managedShare * price.managed;
for (const h of [35, 80]) { const n = Math.floor(h / 2 / hoursPerCustomer); console.log(`| ${h} | ${n} | ${r0(n * revPerCustomer)} |`); }

// How well can a five-customer test separate a good business from a bad one?
const choose = (n, k) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c; };
const atLeast = (n, k, p) => { let t = 0; for (let i = k; i <= n; i++) t += choose(n, i) * p ** i * (1 - p) ** (n - i); return t; };
console.log("\nWhy five customers cannot prove the model: chance of passing a threshold by luck\n");
console.log("| Threshold | If the true rate is | Chance of passing |\n|---|---|---|");
console.log(`| 1 or more of 5 take a monthly service | 10% (the bear case) | ${r0(atLeast(5, 1, 0.1) * 100)}% |`);
console.log(`| 1 or more of 5 take a monthly service | 20% (the base case) | ${r0(atLeast(5, 1, 0.2) * 100)}% |`);
console.log(`| 3 or more prepaid orders from 100 calls | 1.5% (the bear case) | ${r0(atLeast(100, 3, 0.015) * 100)}% |`);
console.log(`| 3 or more prepaid orders from 100 calls | 3% (the base case) | ${r0(atLeast(100, 3, 0.03) * 100)}% |`);
console.log(`| 3 or more prepaid orders from 100 calls | 0.5% | ${r0(atLeast(100, 3, 0.005) * 100)}% |`);

console.log(`\nFixed costs: about A$${fixedMonthly} a month. Data and API costs: A$0 (no paid data source is used).`);
