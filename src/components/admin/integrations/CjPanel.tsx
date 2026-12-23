"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import cjService from "@/services/admin/cj.service";
import { getApiErrorMessage } from "@/lib/apiError";
import type { CjStatus } from "@/types/api/cj.types";
import { Icon, toast, usePageTitle, whenText } from "@/components/admin/ui";
import { useAdminSession } from "@/components/admin/useAdminSession";
import CjCatalogTab from "./CjCatalogTab";
import CjOrdersTab from "./CjOrdersTab";
import CjProductsTab from "./CjProductsTab";

type Tab = "catalog" | "products" | "orders";

/** The CJdropshipping integration's tab (Admin › Integrations › <name>). */
export default function CjPanel({ name }: { name: string }) {
  usePageTitle(name);
  const { isAdmin } = useAdminSession();
  const [tab, setTab] = useState<Tab>("catalog");
  const [status, setStatus] = useState<CjStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      setStatus((await cjService.status()).data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, "Couldn't load the CJ connection"));
    } finally {
      setChecking(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const connected = !!status?.connection.ok;
  return (
    <section aria-labelledby="h-vendors">
      <div className="page-head">
        <div>
          <h1 id="h-vendors">{name}</h1>
          <p>Products CJ keeps in US warehouses: import them, keep stock and cost in sync, and send paid orders for CJ to ship.</p>
        </div>
        <div className="actions">
          <button className="btn btn-secondary" onClick={load} disabled={checking}>
            <Icon name="refresh" />
            {checking ? "Checking…" : "Test connection"}
          </button>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <span>Connection</span>
          <b>{status ? (connected ? "Connected" : status.integration ? "Error" : "Not connected") : error ? "Error" : "…"}</b>
        </div>
        <div className="stat">
          <span>Order mode</span>
          <b>{status ? (status.testMode ? "Sandbox" : "Live") : "…"}</b>
          {status?.integration ? <small>{status.ordersSent.toLocaleString()} sent to CJ</small> : null}
        </div>
        <div className="stat">
          <span>In our catalog</span>
          <b>{status?.importedProducts.toLocaleString() ?? "—"}</b>
          {status ? <small>{status.liveProducts.toLocaleString()} live on the storefront</small> : null}
        </div>
        <div className="stat">
          <span>Last sync</span>
          <b style={{ fontSize: 16 }}>{status ? whenText(status.lastSyncAt) : "—"}</b>
          {status ? (
            <small className={status.syncErrors ? "err-text" : undefined}>
              {status.syncErrors ? `${status.syncErrors} product${status.syncErrors === 1 ? "" : "s"} failed` : status.syncHours ? `Every ${status.syncHours} hours` : "Automatic sync is off"}
            </small>
          ) : null}
        </div>
      </div>

      <Connection status={status} error={error} isAdmin={isAdmin} />

      {status?.integration ? (
        <div className="panel">
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === "catalog"} onClick={() => setTab("catalog")}>CJ catalog</button>
            <button role="tab" aria-selected={tab === "products"} onClick={() => setTab("products")}>Our CJ products</button>
            {isAdmin ? <button role="tab" aria-selected={tab === "orders"} onClick={() => setTab("orders")}>Orders</button> : null}
          </div>
          {tab === "catalog" ? (
            <CjCatalogTab onImported={load} />
          ) : tab === "products" ? (
            <CjProductsTab onSynced={load} />
          ) : (
            <CjOrdersTab testMode={status.testMode} walletPayments={status.walletPayments} onSent={load} />
          )}
        </div>
      ) : null}
    </section>
  );
}

function Connection({ status, error, isAdmin }: { status: CjStatus | null; error: string | null; isAdmin: boolean }) {
  if (error) {
    return (
      <div className="note" style={{ marginBottom: 24 }}>
        <span className="err-text">{error}</span>
      </div>
    );
  }
  if (!status) return null;
  if (!status.integration) {
    return (
      <div className="note" style={{ marginBottom: 24 }}>
        <span>
          CJdropshipping isn&apos;t connected yet. Add its API key to start importing products.{" "}
          {isAdmin ? <Link className="link" href="/admin/integrations?add=CJ_DROPSHIPPING">Connect CJ in API integrations</Link> : "Ask an admin to add it under Settings › API integrations."}
        </span>
      </div>
    );
  }
  return (
    <div className="panel" style={{ marginBottom: 24 }}>
      <div className="pad">
        <dl className="kv">
          <dt>Status</dt>
          <dd>
            {status.connection.ok ? <span className="pill p-ok">Connected</span> : <span className="err-text">{status.connection.error ?? "Not connected"}</span>}
          </dd>
          <dt>Orders</dt>
          <dd>
            {status.testMode ? (
              <span className="pill p-warn">Sandbox: CJ doesn&apos;t charge or ship them</span>
            ) : status.walletPayments ? (
              <span className="pill p-ok">Live: admins can pay from the CJ balance here</span>
            ) : (
              <span className="pill p-ok">Live: created unpaid, then paid on cjdropshipping.com</span>
            )}
          </dd>
          <dt>Stock we sell</dt>
          <dd>{status.stockSource === "cj" ? "Units in CJ's own US warehouses" : "US units at CJ and its suppliers"}</dd>
          <dt>Shipping estimates</dt>
          <dd>To ZIP {status.quoteZip}</dd>
        </dl>
        {isAdmin ? (
          <>
            <p className="sub" style={{ marginTop: 12 }}>
              The API key is stored encrypted.{" "}
              <Link className="link" href={`/admin/integrations?edit=${status.integration.slug}`}>Edit the key and settings</Link>
            </p>
            <Webhooks />
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Optional: CJ calls this URL when stock, products or orders change. Scheduled sync works without it. */
function Webhooks() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (enabled: boolean) => {
    setBusy(true);
    try {
      await cjService.setWebhooks({ enabled, callbackUrl: url.trim() });
      toast(enabled ? "CJ will push changes to this URL" : "CJ pushes turned off");
    } catch (err) {
      toast(getApiErrorMessage(err, "CJ didn't accept the URL"), true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <details style={{ marginTop: 12 }}>
      <summary className="link">CJ push notifications (optional)</summary>
      <p className="sub" style={{ margin: "8px 0" }}>
        Needs the API&apos;s public https address, ending in <code>/api/webhooks/cj</code>. Stock, prices and order status are also checked on schedule without it.
      </p>
      <div className="actrow" style={{ gap: 8 }}>
        <input className="inp" type="url" aria-label="Webhook URL" placeholder="https://api.example.com/api/webhooks/cj" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn btn-sm btn-secondary" disabled={busy || !url.trim()} onClick={() => save(true)}>Turn on</button>
        <button className="btn btn-sm btn-secondary" disabled={busy || !url.trim()} onClick={() => save(false)}>Turn off</button>
      </div>
    </details>
  );
}
