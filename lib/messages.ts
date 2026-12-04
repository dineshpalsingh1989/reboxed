import type { Case, Product } from "./model";
import { money } from "./settle";

/** Prepared customer message. Copied by staff, never sent by the app. */
export function customerMessage(c: Case, products: Product[]): string {
  const s = c.settlement;
  if (!s) return "";
  const first = c.customer.split(" ")[0];
  const names = c.items.map((i) => products.find((p) => p.id === i.productId)?.name).join(", ");
  const lost = c.items.some((i) => i.state === "lost");
  const body = {
    refund: `We've refunded ${money(s.total)} to your original payment method. It usually shows within 3 to 5 working days.`,
    credit: `We've added ${money(s.total)} of store credit to your account. Use code ${s.code} at checkout.`,
    exchange: `We're sending your replacement (${products.find((p) => p.id === s.exchangeFor)?.name}) and have put ${money(s.total)} toward it.`,
  }[s.kind];
  return [
    `Hi ${first},`,
    ``,
    `Thanks for sending back your return ${c.rma} (${names}). It has been inspected at our returns desk.`,
    ``,
    body,
    lost ? `\nPart of your parcel went missing in transit on our label, so we've covered it in full.` : "",
    s.adjustment ? `\nWe made a manual adjustment of ${money(s.adjustment)}: ${s.adjustReason}.` : "",
    ``,
    `Order ${c.order} · ${c.shop}`,
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}
