"use client";
import { useCallback, useEffect, useState } from "react";
import cjService from "@/services/admin/cj.service";
import { getApiErrorMessage } from "@/lib/apiError";
import type { CjLink } from "@/types/api/cj.types";
import { Icon, PRODUCT_STATUS_LABEL, Thumb, money, toast, whenText } from "@/components/admin/ui";

const range = (r: { min: number; max: number } | null) => (!r ? "—" : r.min === r.max ? money(r.min) : `${money(r.min)} – ${money(r.max)}`);

/** Products imported from CJ, with their last stock and price sync. */
export default function CjProductsTab({ onSynced }: { onSynced: () => void }) {
  const [rows, setRows] = useState<CjLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows((await cjService.links()).data.data ?? []);
    } catch (err) {
      setRows([]);
      setError(getApiErrorMessage(err, "Couldn't load the CJ products"));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (key: string, work: () => Promise<string>) => {
    setBusy(key);
    try {
      toast(await work());
    } catch (err) {
      toast(getApiErrorMessage(err, "The sync failed"), true);
    } finally {
      setBusy(null);
      load();
      onSynced();
    }
  };
  const syncAll = () =>
    run("all", async () => {
      let synced = 0;
      let failed = 0;
      let before: string | undefined;
      for (;;) {
        const d = (await cjService.syncAll(before)).data.data!;
        before = d.before;
        synced += d.synced;
        failed += d.failed;
        if (d.error) throw new Error(d.error);
        if (!d.remaining || !(d.synced + d.failed)) break;
      }
      return `${synced} synced${failed ? `, ${failed} failed` : ""}`;
    });
  const syncOne = (l: CjLink) =>
    run(l.id, async () => {
      const { changes: c } = (await cjService.syncProduct(l.id)).data.data!;
      return c.stock + c.cost + c.price ? `Updated: ${c.stock} stock, ${c.cost} cost, ${c.price} price` : "Already up to date";
    });

  return (
    <>
      <div className="toolbar">
        <span className="sub">Stock is what CJ holds in the US, less units sold here that CJ hasn&apos;t been paid for yet.</span>
        <button className="btn btn-sm btn-secondary" style={{ marginLeft: "auto" }} onClick={syncAll} disabled={busy !== null || !rows?.length}>
          <Icon name="refresh" />
          {busy === "all" ? "Syncing…" : "Sync all"}
        </button>
      </div>
      <div className="twrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Status</th>
              <th className="num">US stock</th>
              <th className="num" title="CJ's price plus shipping">Landed cost</th>
              <th className="num">Our price</th>
              <th>CJ shipping</th>
              <th>Last sync</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              <tr className="loading-row"><td colSpan={8}>Loading…</td></tr>
            ) : error ? (
              <tr className="empty-row"><td colSpan={8}><span className="err-text">{error}</span></td></tr>
            ) : !rows.length ? (
              <tr className="empty-row"><td colSpan={8}>No CJ products imported yet.</td></tr>
            ) : (
              rows.map((l) => (
                <tr key={l.id}>
                  <td>
                    <div className="pcell">
                      <Thumb src={l.imageUrl} />
                      <div>
                        <strong>{l.name}</strong>
                        <span className="sub trunc">{l.code} · {l.variants} variant{l.variants === 1 ? "" : "s"}</span>
                      </div>
                    </div>
                  </td>
                  <td>{l.statuses.map((s) => PRODUCT_STATUS_LABEL[s]).join(", ")}</td>
                  <td className="num">{l.stock ? l.stock.toLocaleString() : <span className="err-text">0</span>}</td>
                  <td className="num">{range(l.cost)}</td>
                  <td className="num">
                    {range(l.price)}
                    <div className="sub">+{l.markupPercent}%{l.shipping?.included ? " + shipping" : ""}</div>
                  </td>
                  <td>
                    {l.shipping ? money(l.shipping.price) : "—"}
                    <div className="sub">{l.shipping?.method}{l.shipping?.days ? ` · ${l.shipping.days} days` : ""}</div>
                  </td>
                  <td>
                    <span className="sub">{l.syncedAt ? whenText(l.syncedAt) : "Due now"}</span>
                    {l.syncError ? <div className="sub err-text" style={{ maxWidth: 260 }}>{l.syncError}</div> : null}
                    {l.alerts.map((a) => <div key={a} className="sub err-text" style={{ maxWidth: 260 }}>{a}</div>)}
                  </td>
                  <td>
                    <button className="btn btn-sm btn-secondary" onClick={() => syncOne(l)} disabled={busy !== null}>
                      {busy === l.id ? "Syncing…" : "Sync"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
