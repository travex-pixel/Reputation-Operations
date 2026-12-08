export const fieldNames = ["business", "suburb", "trade", "contact"] as const;

export type FieldName = (typeof fieldNames)[number];

export type RequestFormState = {
  /** "demo" means the details were valid but no delivery destination is configured, so nothing was sent. */
  status: "idle" | "success" | "demo" | "error";
  message?: string;
  errors?: Partial<Record<FieldName, string>>;
  values?: Partial<Record<FieldName, string>>;
};

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const isPhone = (s: string) => {
  const digits = s.replace(/[^\d]/g, "").length;
  return /^\+?[\d\s()-]+$/.test(s) && digits >= 8 && digits <= 15;
};
export const contactType = (s: string) => (isEmail(s) ? "email" : "mobile");

/** The one set of field rules, used by the server action and by the demonstration form in the browser. */
export function validateRequest(values: Record<FieldName, string>): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {};
  if (values.business.length < 2) errors.business = "Add your business name as it appears on Google.";
  if (values.suburb.length < 2) errors.suburb = "Add the suburb or area you work from.";
  if (values.trade.length < 2) errors.trade = "Add your trade, for example plumbing.";
  if (!isEmail(values.contact) && !isPhone(values.contact)) errors.contact = "Enter an email address or a mobile number so we can send you the report.";
  return errors;
}

export const FIELD_MAX: Record<FieldName, number> = { business: 160, suburb: 120, trade: 80, contact: 200 };

/** True when a request submitted on the site is delivered somewhere a person will read it. */
export function intakeIsLive(): boolean {
  return Boolean(process.env.AUDIT_WEBHOOK_URL);
}
