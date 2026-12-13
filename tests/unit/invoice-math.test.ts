// Unit tests for the invoice money rules. Run: npm run test:unit (Node's built-in runner).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculateTotals,
  formatMoney,
  isOverdue,
  lineAmount,
  minorDigits,
  moneyInput,
  parseMoney,
  parsePercent,
  parseQuantity,
  type TotalsInput,
} from "../../src/lib/invoice-math.ts";

const item = (quantity: number, unitPrice: number, discountPercent = 0) => ({ description: "x", quantity, unitPrice, discountPercent });
const base: TotalsInput = { items: [], discountType: "PERCENT", discountValue: 0, taxRate: 0, shipping: 0, amountPaid: 0 };

test("empty rows and zero quantities add nothing", () => {
  const t = calculateTotals({ ...base, items: [item(0, 5000), { description: "", quantity: 0, unitPrice: 0, discountPercent: 0 }] });
  assert.deepEqual([t.subtotal, t.total, t.balance], [0, 0, 0]);
});

test("line amounts multiply on integers and round half up", () => {
  assert.equal(lineAmount(item(3, 1999)), 5997);
  assert.equal(lineAmount(item(1.5, 333)), 500); // 499.5 → 500
  assert.equal(lineAmount(item(0.1, 3)), 0); // 0.3 → 0
  assert.equal(lineAmount(item(2, 1000, 1250)), 1750); // 12.5% off 2000
  assert.equal(lineAmount(item(1, 1000, 20000)), 0); // a line discount is capped at 100%
});

test("discount, tax, shipping and payments in order", () => {
  const t = calculateTotals({ ...base, items: [item(2, 10000), item(1, 5000)], discountValue: 1000, taxRate: 1700, shipping: 1500, amountPaid: 5000 });
  // 25000, less 10% = 22500, plus 17% tax 3825, plus 1500 shipping
  assert.deepEqual(
    { subtotal: t.subtotal, discount: t.discount, tax: t.tax, total: t.total, balance: t.balance },
    { subtotal: 25000, discount: 2500, tax: 3825, total: 27825, balance: 22825 },
  );
});

test("a fixed discount larger than the subtotal stops at the subtotal", () => {
  const t = calculateTotals({ ...base, items: [item(1, 3000)], discountType: "FIXED", discountValue: 99999, taxRate: 500 });
  assert.deepEqual([t.discount, t.tax, t.total], [3000, 0, 0]);
});

test("overpayment leaves a zero balance, never negative", () => {
  assert.equal(calculateTotals({ ...base, items: [item(1, 1000)], amountPaid: 5000 }).balance, 0);
});

test("currencies with 0, 2 and 3 decimals", () => {
  assert.deepEqual([minorDigits("JPY"), minorDigits("USD"), minorDigits("KWD")], [0, 2, 3]);
  assert.equal(parseMoney("1,234.5", "USD"), 123450);
  assert.equal(parseMoney("1234", "JPY"), 1234);
  assert.equal(parseMoney("12.5", "JPY"), null);
  assert.equal(parseMoney("1.234", "KWD"), 1234);
  assert.equal(parseMoney("1.001", "USD"), null);
  assert.equal(parseMoney("-5", "USD"), null);
  assert.equal(parseMoney("", "USD"), 0);
  assert.equal(moneyInput(123450, "USD"), "1234.50");
  assert.equal(formatMoney(123450, "USD"), "$1,234.50");
  assert.equal(formatMoney(150000, "PKR").replace(/\s/g, " "), "PKR 1,500.00");
});

test("percentages and quantities are parsed strictly", () => {
  assert.equal(parsePercent("12.5"), 1250);
  assert.equal(parsePercent("100"), 10000);
  assert.equal(parsePercent("100.01"), null);
  assert.equal(parsePercent("5.555"), null);
  assert.equal(parseQuantity("1.5"), 1.5);
  assert.equal(parseQuantity("1.2345"), null);
  assert.equal(parseQuantity("abc"), null);
});

test("overdue only when sent, unpaid and past due", () => {
  assert.equal(isOverdue("SENT", "2026-01-01", 100, "2026-01-02"), true);
  assert.equal(isOverdue("SENT", "2026-01-02", 100, "2026-01-02"), false);
  assert.equal(isOverdue("PAID", "2026-01-01", 0, "2026-01-02"), false);
  assert.equal(isOverdue("SENT", "2026-01-01", 0, "2026-01-02"), false);
});
