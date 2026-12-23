"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import cjService from "@/services/admin/cj.service";
import { getApiErrorMessage } from "@/lib/apiError";
import type { CjOrderRow, CjParcel, CjSubmission } from "@/types/api/cj.types";
import { Icon, OrderPill, StatusPill, money, toast, whenText } from "@/components/admin/ui";

/** Our own states (SENDING…PAYMENT_UNKNOWN) and CJ's. */
const STATE: Record<string, [string, string]> = {
  SENDING: ["Sending", "p-info"],
  UNKNOWN: ["No clear answer", "p-warn"],
  FAILED: ["Rejected", "p-bad"],
  CREATED: ["Created · unpaid", "p-warn"],
  IN_CART: ["In CJ cart · unpaid", "p-warn"],
  UNPAID: ["Confirmed · unpaid", "p-warn"],
  PAYING: ["Paying", "p-info"],
  PAYMENT_UNKNOWN: ["Payment unclear: refresh", "p-warn"],
  UNSHIPPED: ["Paid", "p-info"],
  PENDING: ["Paid · pending", "p-info"],
  PROCESSING: ["Processing", "p-info"],
  SHIPPED: ["Shipped", "p-ok"],
  DELIVERED: ["Delivered", "p-ok"],
  CANCELLED: ["Cancelled", "p-grey"],
  TRASH: ["Deleted at CJ", "p-grey"],
};
const CLOSED = ["FAILED", "CANCELLED", "TRASH"];
const UNPAID = ["CREATED", "IN_CART", "UNPAID"];

export default function CjOrdersTab({ testMode, walletPayments, onSent }: { testMode: boolean; walletPayments: boolean; onSent: () => void }) {
  const [rows, setRows] = useState<CjOrderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState<Record<string, CjParcel[]>>({});
  const [method, setMethod] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows((await cjService.orders()).data.data ?? []);
    } catch (err) {
      setRows([]);
      setError(getApiErrorMessage(err, "Couldn't load orders"));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (o: CjOrderRow, work: () => Promise<string>) => {
    setBusy(o.orderId);
    try {
      toast(await work());
    } catch (err) {
      toast(getApiErrorMessage(err, "CJ didn't accept the request"), true);
    } finally {
      setBusy(null);
      load();
    }
  };
  const quote = (o: CjOrderRow) =>
    run(o, async () => {
      const parcels = (await cjService.shippingOptions(o.orderId)).data.data?.parcels ?? [];
      if (!parcels.length || parcels.some((p) => !p.options.length)) throw new Error("CJ offers no shipping for this order");
      setOptions((m) => ({ ...m, [o.orderId]: parcels }));
      if (parcels.length > 1) return `Ships as ${parcels.length} parcels from different CJ warehouses`;
      setMethod((m) => ({ ...m, [o.orderId]: parcels[0].options[0].name }));
      return `${parcels[0].options.length} shipping method${parcels[0].options.length === 1 ? "" : "s"} offered`;
    });
  const send = (o: CjOrderRow) => {
    const what = testMode ? "as a SANDBOX order (not charged or shipped)" : "as a LIVE order. It is created unpaid; CJ ships it once paid";
    if (!window.confirm(`Send order ${o.orderNumber} to CJ ${what}?`)) return;
    run(o, async () => {
      const d = (await cjService.submitOrder(o.orderId, method[o.orderId])).data.data!;
      onSent();
      setOptions((m) => ({ ...m, [o.orderId]: [] }));
      return d.length > 1 ? `Created at CJ as ${d.length} parcels` : `Created at CJ as ${d[0].vendorOrderId}`;
    });
  };
  const act = (o: CjOrderRow, s: CjSubmission, action: "pay" | "refresh" | "cancel" | "shipment", confirm?: string) => {
    if (confirm && !window.confirm(confirm)) return;
    run(o, async () => `CJ order: ${STATE[(await cjService.submission(s.id, action)).data.data!.status]?.[0] ?? "updated"}`);
  };

  return (
    <>
      <div className="note" style={{ borderRadius: 0 }}>
        {testMode
          ? "Sandbox is on: orders sent from here are never charged or shipped, and don't change the customer's order."
          : `Orders sent from here are LIVE. ${walletPayments ? "They can be paid from the CJ balance here." : "Pay them on cjdropshipping.com."}`}
      </div>
      <div className="twrap">
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Ship to</th>
              <th>CJ items</th>
              <th>Order status</th>
              <th>CJ</th>
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              <tr className="loading-row"><td colSpan={5}>Loading orders…</td></tr>
            ) : error ? (
              <tr className="empty-row"><td colSpan={5}><span className="err-text">{error}</span></td></tr>
            ) : !rows.length ? (
              <tr className="empty-row"><td colSpan={5}>No orders with CJ products yet.</td></tr>
            ) : (
              rows.map((o) => {
                const off = busy !== null;
                const canSend = o.unsent && ["PAID", "CONFIRMED"].includes(o.status);
                const parcels = options[o.orderId] ?? [];
                const unclear = o.submissions.some((s) => s.status === "UNKNOWN");
                return (
                  <tr key={o.orderId}>
                    <td>
                      <Link className="link" href={`/admin/orders?id=${o.orderId}`}>{o.orderNumber}</Link>
                      <div className="sub">{whenText(o.createdAt)}</div>
                    </td>
                    <td>
                      {o.recipient}
                      <div className="sub">{o.shipTo}</div>
                      {o.shippingMethod === "EXPRESS" ? <span className="pill p-warn" title="Pick a fast enough CJ method; the cheapest is used otherwise">Customer paid for Express</span> : null}
                    </td>
                    <td className="sub" style={{ whiteSpace: "normal", minWidth: 200 }}>
                      {o.items.map((i) => <div key={i.id}>{i.quantity} × {i.productName}{i.variantName ? ` (${i.variantName})` : ""}</div>)}
                    </td>
                    <td><OrderPill status={o.status} /></td>
                    <td style={{ whiteSpace: "normal", minWidth: 340 }}>
                      {o.submissions.length === 0 ? <span className="pill p-grey">Not sent</span> : null}
                      {o.submissions.map((s) => (
                        <Submission key={s.id} o={o} s={s} off={off} walletPayments={walletPayments} act={act} />
                      ))}
                      {canSend ? (
                        <div style={{ marginTop: 8 }}>
                          {parcels.length > 1 ? (
                            <div className="sub" style={{ marginBottom: 8 }}>
                              Ships as {parcels.length} parcels, {money(parcels.reduce((n, p) => n + p.options[0].price, 0))} in total:
                              {parcels.map((p, i) => <div key={i}>{i + 1}. {p.items.join(", ")} · {p.options[0].name} {money(p.options[0].price)}</div>)}
                            </div>
                          ) : null}
                          <div className="actrow" style={{ gap: 6, flexWrap: "wrap" }}>
                            {parcels.length === 1 ? (
                              <select className="sel" aria-label={`Shipping for ${o.orderNumber}`} value={method[o.orderId] ?? ""} onChange={(e) => setMethod((m) => ({ ...m, [o.orderId]: e.target.value }))}>
                                {parcels[0].options.map((x) => <option key={x.name} value={x.name}>{x.name} · {money(x.price)}{x.days ? ` · ${x.days} days` : ""}</option>)}
                              </select>
                            ) : parcels.length === 0 && !unclear ? (
                              <button className="btn btn-sm btn-secondary" disabled={off} onClick={() => quote(o)}>Get shipping</button>
                            ) : null}
                            <button className="btn btn-sm btn-primary" disabled={off} onClick={() => send(o)}>
                              {busy === o.orderId ? "Working…" : unclear ? "Send again (same order)" : o.submissions.some((s) => s.vendorOrderId && s.testMode === testMode && !CLOSED.includes(s.status)) ? "Send the rest to CJ" : "Send to CJ"}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** One CJ order: its state, tracking and what can be done with it. */
function Submission({
  o,
  s,
  off,
  walletPayments,
  act,
}: {
  o: CjOrderRow;
  s: CjSubmission;
  off: boolean;
  walletPayments: boolean;
  act: (o: CjOrderRow, s: CjSubmission, action: "pay" | "refresh" | "cancel" | "shipment", confirm?: string) => void;
}) {
  const several = o.submissions.length > 1;
  const items = o.items.filter((i) => s.itemIds.includes(i.id)).map((i) => i.productName);
  return (
    <div style={{ marginBottom: 12 }}>
      <StatusPill map={STATE} status={s.status} />
      {several ? <div className="sub">Parcel {s.parcel}: {items.join(", ")}</div> : null}
      {s.vendorOrderId ? (
        <div className="sub">
          <code>{s.vendorOrderId}</code>{s.testMode ? " · sandbox" : ""}
          <br />
          {s.shipMethod}{s.orderAmount != null ? ` · ${money(s.orderAmount)}` : ""}
        </div>
      ) : null}
      {s.trackingNumber ? (
        <div className="sub">
          {s.carrier}{" "}
          {s.trackingUrl && /^https?:/i.test(s.trackingUrl) ? <a className="link" href={s.trackingUrl} target="_blank" rel="noreferrer">{s.trackingNumber}</a> : s.trackingNumber}
          {s.trackingStatus ? ` · ${s.trackingStatus}` : ""}
        </div>
      ) : null}
      {s.error ? <div className="sub err-text">{s.error}</div> : null}
      {s.notes?.map((n) => <div key={n} className="sub">{n}</div>)}
      {s.vendorOrderId && !CLOSED.includes(s.status) ? (
        <div className="actrow" style={{ gap: 6, flexWrap: "wrap", marginTop: 6 }}>
          <button className="btn btn-sm btn-secondary" disabled={off} onClick={() => act(o, s, "refresh")}>
            <Icon name="refresh" />
            Refresh
          </button>
          {UNPAID.includes(s.status) && (s.testMode || walletPayments) ? (
            <button
              className="btn btn-sm btn-primary"
              disabled={off}
              onClick={() => act(o, s, "pay", s.testMode ? "Simulate payment of this sandbox order? Nothing is charged." : `Pay ${money(s.orderAmount)} from the CJ balance for ${o.orderNumber}? This spends real money.`)}
            >
              {s.testMode ? "Simulate payment" : "Pay from CJ balance"}
            </button>
          ) : null}
          {["CREATED", "IN_CART"].includes(s.status) ? (
            <button className="btn btn-sm btn-secondary" disabled={off} onClick={() => act(o, s, "cancel", `Delete CJ order ${s.vendorOrderId}?`)}>Delete at CJ</button>
          ) : null}
          {s.trackingNumber && ["PAID", "CONFIRMED"].includes(o.status) ? (
            <button
              className="btn btn-sm btn-secondary"
              disabled={off}
              onClick={() => act(o, s, "shipment", `Mark the whole order ${o.orderNumber} as shipped with ${s.testMode ? "SANDBOX " : ""}tracking ${s.trackingNumber}? The customer is emailed.`)}
            >
              Mark order shipped
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
