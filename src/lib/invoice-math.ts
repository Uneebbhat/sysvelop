// Invoice money (task.md, Task 2 §2.2). Pure functions, no imports: the editor, the API, the
// client view and the unit tests (tests/unit/invoice-math.test.ts) all use this one file.
//
// Units, everywhere:
//   money       whole minor units of the invoice currency (cents, pence, fils, yen), integers
//   percentages hundredths of a percent, integers (1250 = 12.5%)
//   quantity    a plain number with at most 3 decimals (1.5 hours)

export const CURRENCIES = [
  "USD", "EUR", "GBP", "AED", "SAR", "QAR", "KWD", "BHD", "OMR", "CAD", "AUD", "NZD",
  "PKR", "INR", "BDT", "LKR", "CNY", "JPY", "SGD", "HKD", "MYR", "CHF", "SEK", "NOK",
  "DKK", "ZAR", "NGN", "KES", "EGP", "TRY", "BRL", "MXN",
] as const;
export type Currency = (typeof CURRENCIES)[number];

export type LineItem = { description: string; quantity: number; unitPrice: number; discountPercent: number };
export type DiscountType = "PERCENT" | "FIXED";
export type TotalsInput = {
  items: LineItem[];
  discountType: DiscountType;
  discountValue: number;
  taxRate: number;
  shipping: number;
  amountPaid: number;
};
export type Totals = {
  lines: number[];
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  amountPaid: number;
  balance: number;
};

export const MAX_MONEY = 10 ** 13; // far above any invoice, far below Number.MAX_SAFE_INTEGER
export const MAX_QUANTITY = 1_000_000;
export const HUNDRED_PERCENT = 10_000;

// ISO 4217 decimal places. Fixed here, not read from Intl: browsers and servers ship different
// locale data (some show PKR with no decimals), and stored amounts must mean the same thing everywhere.
const DIGITS: Partial<Record<string, number>> = { JPY: 0, KWD: 3, BHD: 3, OMR: 3 };

/** Decimal places of a currency (JPY 0, USD 2, KWD 3). */
export function minorDigits(currency: string) {
  return DIGITS[currency] ?? 2;
}

const percentOf = (amount: number, hundredths: number) => Math.round((amount * hundredths) / HUNDRED_PERCENT);

/** One line: quantity × unit price, less its own discount. */
export function lineAmount({ quantity, unitPrice, discountPercent }: LineItem) {
  // Quantity in thousandths keeps the multiplication on integers.
  const gross = Math.round((Math.round(quantity * 1000) * unitPrice) / 1000);
  return gross - percentOf(gross, Math.min(discountPercent, HUNDRED_PERCENT));
}

/**
 * Subtotal, then the invoice discount (never more than the subtotal), then tax on what's left,
 * then shipping or other fees (not taxed). Balance due never goes below zero.
 */
export function calculateTotals(input: TotalsInput): Totals {
  const lines = input.items.map(lineAmount);
  const subtotal = lines.reduce((sum, n) => sum + n, 0);
  const discount =
    input.discountType === "PERCENT"
      ? percentOf(subtotal, Math.min(input.discountValue, HUNDRED_PERCENT))
      : Math.min(input.discountValue, subtotal);
  const tax = percentOf(subtotal - discount, input.taxRate);
  const total = subtotal - discount + tax + input.shipping;
  return { lines, subtotal, discount, tax, shipping: input.shipping, total, amountPaid: input.amountPaid, balance: Math.max(0, total - input.amountPaid) };
}

/** "1,234.5" → 123450 (USD). null when it isn't a valid amount for that currency. */
export function parseMoney(text: string, currency: string): number | null {
  const clean = text.replace(/[,\s]/g, "");
  if (clean === "") return 0;
  const digits = minorDigits(currency);
  const match = /^(\d+)(?:\.(\d*))?$/.exec(clean);
  if (!match || (match[2] ?? "").length > digits) return null;
  const value = Number(match[1]) * 10 ** digits + Number((match[2] ?? "").padEnd(digits, "0") || 0);
  return value <= MAX_MONEY ? value : null;
}

/** 123450 → "1234.50" (USD), for an input field. */
export function moneyInput(minor: number, currency: string) {
  const digits = minorDigits(currency);
  return digits ? (minor / 10 ** digits).toFixed(digits) : String(minor);
}

/** 123450 → "$1,234.50". */
export function formatMoney(minor: number, currency: string) {
  const digits = minorDigits(currency);
  return new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
    minor / 10 ** digits,
  );
}

/** "12.5" → 1250. null unless 0–100 with at most 2 decimals. */
export function parsePercent(text: string): number | null {
  const clean = text.trim();
  if (clean === "") return 0;
  const match = /^(\d{1,3})(?:\.(\d{0,2}))?$/.exec(clean);
  if (!match) return null;
  const value = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0") || 0);
  return value <= HUNDRED_PERCENT ? value : null;
}

/** 1250 → "12.5". */
export const percentInput = (hundredths: number) => String(hundredths / 100);

/** "1.5" → 1.5. null unless 0–1,000,000 with at most 3 decimals. */
export function parseQuantity(text: string): number | null {
  const clean = text.replace(/[,\s]/g, "");
  if (clean === "") return 0;
  if (!/^\d+(\.\d{0,3})?$/.test(clean)) return null;
  const value = Number(clean);
  return value <= MAX_QUANTITY ? value : null;
}

/** Sent, unpaid and past its due date (dates as YYYY-MM-DD, compared in UTC). */
export function isOverdue(status: string, dueDate: string, balance: number, today = new Date().toISOString().slice(0, 10)) {
  return status === "SENT" && balance > 0 && dueDate < today;
}
