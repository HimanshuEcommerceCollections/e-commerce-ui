"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import scalablePressService from "@/services/admin/scalablepress.service";
import publicCategoryService from "@/services/public/category.service";
import { getApiErrorMessage } from "@/lib/apiError";
import type { CategoryTreeNode } from "@/types/api/category.types";
import type { ProductStatus } from "@/types/api/common.types";
import type {
  ScalablePressCatalog,
  ScalablePressCatalogRow,
  ScalablePressCatalogShow,
  ScalablePressLink,
  ScalablePressOrderRow,
  ScalablePressProductDetail,
  ScalablePressQuotedPrice,
  ScalablePressShipMethod,
  ScalablePressStatus,
  ScalablePressUnitQuote,
} from "@/types/api/scalablepress.types";
import {
  Drawer,
  Icon,
  OrderPill,
  PRODUCT_STATUS_LABEL,
  Thumb,
  money,
  toast,
  useDebounced,
  usePageTitle,
  whenText,
} from "@/components/admin/ui";
import { useAdminSession } from "@/components/admin/useAdminSession";

type Tab = "catalog" | "products" | "orders";

const SHIP_LABEL: Record<ScalablePressShipMethod, string> = {
  STANDARD: "Standard",
  EXPEDITED: "Expedited",
  OVERNIGHT: "Overnight",
};

const SUBMISSION_STATE: Record<string, [string, string]> = {
  SUBMITTED: ["Sent", "p-info"],
  FAILED: ["Rejected", "p-bad"],
};

type QuoteResult = { quote: ScalablePressUnitQuote; error?: never } | { error: string; quote?: never };
type QuoteResults = { context: string; rows: Record<string, QuoteResult> };
const MAX_IMPORT_VARIANTS = 100;
const QUOTE_CONCURRENCY = 4;

function priceWithMarkup(costCents: number, markup: number) {
  const basisPoints = Math.round(markup * 100);
  return Math.round(costCents * (10000 + basisPoints) / 10000) / 100;
}

/** The Scalable Press integration's tab (Admin › Vendors › <name>). */
export default function ScalablePressPanel({ name }: { name: string }) {
  usePageTitle(name);
  const { isAdmin } = useAdminSession();
  const [tab, setTab] = useState<Tab>("catalog");
  const [status, setStatus] = useState<ScalablePressStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [reload, setReload] = useState(0);

  const loadStatus = useCallback(async () => {
    setChecking(true);
    setStatusError(null);
    try {
      setStatus((await scalablePressService.status()).data.data);
    } catch (err) {
      setStatusError(getApiErrorMessage(err, "Couldn't load the Scalable Press connection"));
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus, reload]);

  const conn = status?.connection;
  return (
    <section aria-labelledby="h-vendors">
      <div className="page-head">
        <div>
          <h1 id="h-vendors">{name}</h1>
          <p>Print-on-demand products from Scalable Press: browse categories, import into the catalog, and quote/send paid orders.</p>
        </div>
        <div className="actions">
          <button className="btn btn-secondary" onClick={loadStatus} disabled={checking}>
            <Icon name="refresh" />
            {checking ? "Checking…" : "Test connection"}
          </button>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <span>Connection</span>
          <b>{status ? (conn?.ok ? "Connected" : "Error") : statusError ? "Error" : "…"}</b>
        </div>
        <div className="stat">
          <span>Mode</span>
          <b>{status ? (status.testMode ? "Test" : "Live") : "…"}</b>
        </div>
        <div className="stat">
          <span>Categories</span>
          <b>{conn?.categories?.toLocaleString() ?? "—"}</b>
        </div>
        <div className="stat">
          <span>In our catalog</span>
          <b>{status?.importedProducts.toLocaleString() ?? "—"}</b>
          {status ? <small>{status.liveProducts.toLocaleString()} live on the storefront</small> : null}
        </div>
        <div className="stat">
          <span>Orders sent</span>
          <b>{status?.ordersSent ?? "—"}</b>
        </div>
      </div>

      <ConnectionPanel status={status} error={statusError} isAdmin={isAdmin} />

      {status && !status.integration ? null : (
        <div className="panel">
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === "catalog"} onClick={() => setTab("catalog")}>
              Scalable Press catalog
            </button>
            <button role="tab" aria-selected={tab === "products"} onClick={() => setTab("products")}>
              Our Scalable Press products
            </button>
            {isAdmin ? (
              <button role="tab" aria-selected={tab === "orders"} onClick={() => setTab("orders")}>
                Orders
              </button>
            ) : null}
          </div>
          {tab === "catalog" ? (
            <CatalogTab key={`c${reload}`} onImported={() => setReload((n) => n + 1)} />
          ) : tab === "products" ? (
            <ProductsTab key={`p${reload}`} onChanged={() => setReload((n) => n + 1)} />
          ) : (
            <OrdersTab key={`o${reload}`} testMode={status?.testMode ?? true} onChanged={() => setReload((n) => n + 1)} />
          )}
        </div>
      )}
    </section>
  );
}

function ConnectionPanel({ status, error, isAdmin }: { status: ScalablePressStatus | null; error: string | null; isAdmin: boolean }) {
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
        <strong>Scalable Press is not connected yet.</strong>{" "}
        {isAdmin ? (
          <>
            Add it under{" "}
            <Link className="link" href="/admin/integrations?add=SCALABLE_PRESS">
              Settings › API integrations
            </Link>{" "}
            with your Test API key (<code>test_...</code>) and Live API key (<code>live_...</code>).
          </>
        ) : (
          "Ask an admin to connect Scalable Press under Settings › API integrations."
        )}
      </div>
    );
  }

  const conn = status.connection;
  const activeKeyReady = status.testMode ? status.testKeyConfigured : status.liveKeyConfigured;
  if (conn.ok && activeKeyReady) return null;

  return (
    <div className="note" style={{ marginBottom: 24 }}>
      {!conn.ok ? (
        <div className="err-text">{conn.error ?? "Can't reach Scalable Press right now."}</div>
      ) : null}
      {!activeKeyReady ? (
        <div>
          The {status.testMode ? "Test" : "Live"} API key isn&apos;t set yet.{" "}
          {isAdmin ? (
            <Link className="link" href={`/admin/integrations?edit=${status.integration.slug}`}>
              Edit {status.integration.name}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function CatalogTab({ onImported }: { onImported: () => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [show, setShow] = useState<ScalablePressCatalogShow>("all");
  const debounced = useDebounced(search, 250);
  const [data, setData] = useState<ScalablePressCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ScalablePressCatalogRow | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = (
        await scalablePressService.catalog({
          search: debounced || undefined,
          category: category || undefined,
          show,
        })
      ).data.data;
      setData(res);
      if (!category && res?.selectedCategory) {
        setCategory(res.selectedCategory);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Couldn't load the Scalable Press catalog"));
      setData(null);
    }
  }, [debounced, category, show]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <div className="toolbar">
        <div className="search">
          <Icon name="search" />
          <input
            type="search"
            placeholder="Search by product name or style…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="sel"
          aria-label="Category"
          value={category || data?.selectedCategory || ""}
          onChange={(e) => setCategory(e.target.value)}
        >
          {(data?.categories ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="seg" role="group" aria-label="Catalog filter">
          {(
            [
              ["all", "All", data?.counts.all],
              ["not-imported", "Not imported", data?.counts.notImported],
              ["imported", "In catalog", data?.counts.inCatalog],
            ] as const
          ).map(([id, label, count]) => (
            <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)}>
              {label}
              {count !== undefined ? ` (${count})` : ""}
            </button>
          ))}
        </div>
      </div>

      <div className="twrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Style</th>
              <th>ID</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {!data && !error ? (
              <tr className="loading-row">
                <td colSpan={5}>Loading Scalable Press catalog…</td>
              </tr>
            ) : error ? (
              <tr className="empty-row">
                <td colSpan={5}>
                  <span className="err-text">{error}</span>
                </td>
              </tr>
            ) : data!.products.length === 0 ? (
              <tr className="empty-row">
                <td colSpan={5}>No products match these filters.</td>
              </tr>
            ) : (
              data!.products.slice(0, 100).map((p) => (
                <tr key={p.id} className="click" tabIndex={0} onClick={() => setSelected(p)} onKeyDown={(e) => e.key === "Enter" && setSelected(p)}>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td className="sub">{p.style ?? "—"}</td>
                  <td>
                    <code>{p.id}</code>
                  </td>
                  <td>
                    {p.importedParentId ? (
                      p.live ? (
                        <span className="pill p-ok">Live</span>
                      ) : (
                        <span className="pill p-info">In catalog</span>
                      )
                    ) : (
                      <span className="pill p-grey">Not imported</span>
                    )}
                  </td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(p);
                      }}
                    >
                      {p.importedParentId ? "View" : "Import"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {data && data.products.length > 100 ? (
        <div className="pad sub">Showing first 100 of {data.products.length} products. Use search to narrow results.</div>
      ) : null}

      <ImportDrawer
        product={selected}
        onClose={() => setSelected(null)}
        onImported={() => {
          setSelected(null);
          load();
          onImported();
        }}
      />
    </>
  );
}

function ImportDrawer({
  product,
  onClose,
  onImported,
}: {
  product: ScalablePressCatalogRow | null;
  onClose: () => void;
  onImported: () => void;
}) {
  const [detail, setDetail] = useState<ScalablePressProductDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryTreeNode[]>([]);
  const [subcategoryId, setSubcategoryId] = useState("");
  const [markup, setMarkup] = useState("50");
  const [status, setStatus] = useState<ProductStatus>("DRAFT");
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [printFileUrl, setPrintFileUrl] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [variantSearch, setVariantSearch] = useState("");
  const [priceOverrides, setPriceOverrides] = useState<Record<string, string>>({});
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quoteResults, setQuoteResults] = useState<QuoteResults>({ context: "", rows: {} });
  const quoteCache = useRef<QuoteResults>({ context: "", rows: {} });
  const [saving, setSaving] = useState(false);
  const quoteArtwork = useDebounced(printFileUrl.trim(), 350);
  const quoteProductId = product && detail && !detail.importedParentId ? detail.id : null;
  const quoteContext = JSON.stringify([quoteProductId, quoteArtwork, quoteAttempt]);
  const selectedVariants = detail?.variants.filter((v) => chosen.has(v.sku)) ?? [];
  const filteredVariants = detail?.variants.filter((v) => v.name.toLowerCase().includes(variantSearch.trim().toLowerCase())) ?? [];
  const markupNum = Number(markup);
  const validMarkup = markup.trim() !== "" && Number.isFinite(markupNum) && markupNum >= 0 && markupNum <= 1000;
  const activeQuotes = quoteResults.context === quoteContext && printFileUrl.trim() === quoteArtwork ? quoteResults.rows : {};
  const estimateDestination = selectedVariants.map((variant) => activeQuotes[variant.sku]?.quote?.destination).find(Boolean);

  useEffect(() => {
    publicCategoryService
      .getTree()
      .then((r) => setCategories(r.data.data ?? []))
      .catch(() => setCategories([]));
  }, []);

  const subcategories = useMemo(() => {
    const out: Array<{ id: string; label: string }> = [];
    for (const c of categories) {
      if (c.subcategories?.length) {
        for (const sub of c.subcategories) out.push({ id: sub.id, label: `${c.name} › ${sub.name}` });
      } else {
        out.push({ id: c.id, label: c.name });
      }
    }
    return out;
  }, [categories]);

  useEffect(() => {
    if (!product) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetail(null);
    setChosen(new Set());
    setVariantSearch("");
    setPrintFileUrl("");
    setPriceOverrides({});
    setQuoteAttempt(0);
    setStatus("DRAFT");
    setLoading(true);
    setError(null);
    scalablePressService
      .product(product.id)
      .then((r) => {
        const d = r.data.data;
        if (!d || !active) return;
        setDetail(d);
        setName(d.name);
        setBrand(d.brand ?? "");
        if (d.variants.length === 1) setChosen(new Set([d.variants[0].sku]));
      })
      .catch((err) => { if (active) setError(getApiErrorMessage(err, "Couldn't load product variants")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [product]);

  useEffect(() => {
    if (!subcategoryId && subcategories.length) setSubcategoryId(subcategories[0].id);
  }, [subcategoryId, subcategories]);

  useEffect(() => {
    if (!quoteProductId || !chosen.size) return;
    if (quoteCache.current.context !== quoteContext) quoteCache.current = { context: quoteContext, rows: {} };
    const cached = quoteCache.current;
    const pending = Array.from(chosen).filter((sku) => !cached.rows[sku]);
    const controller = new AbortController();

    async function fetchQuotes(id: string) {
      for (let start = 0; start < pending.length && !controller.signal.aborted; start += QUOTE_CONCURRENCY) {
        await Promise.all(pending.slice(start, start + QUOTE_CONCURRENCY).map(async (sku) => {
          let result: QuoteResult;
          try {
            const quote = (await scalablePressService.quoteVariant(id, { sku, printFileUrl: quoteArtwork || undefined }, controller.signal)).data.data;
            result = quote?.pricingProof ? { quote } : { error: "Supplier pricing quote unavailable. Try again or contact an admin." };
          } catch (err) {
            result = { error: getApiErrorMessage(err, "Couldn't quote this variant") };
          }
          if (controller.signal.aborted) return;
          cached.rows[sku] = result;
          setQuoteResults({ context: quoteContext, rows: { ...cached.rows } });
        }));
      }
    }

    void fetchQuotes(quoteProductId);
    return () => controller.abort();
  }, [chosen, quoteArtwork, quoteContext, quoteProductId]);

  const earliestExpiry = Math.min(...selectedVariants.map((v) => activeQuotes[v.sku]?.quote?.expiresAt ?? Infinity));
  useEffect(() => {
    if (!Number.isFinite(earliestExpiry)) return;
    const refresh = window.setTimeout(() => setQuoteAttempt((n) => n + 1), Math.max(0, earliestExpiry - Date.now() - 5000));
    return () => window.clearTimeout(refresh);
  }, [earliestExpiry]);

  const pricesForImport = selectedVariants.flatMap((variant): ScalablePressQuotedPrice[] => {
    const quote = activeQuotes[variant.sku]?.quote;
    if (!quote) return [];
    const override = priceOverrides[variant.sku]?.trim();
    const sellingPrice = override ? Number(override) : undefined;
    if (sellingPrice !== undefined && (!Number.isFinite(sellingPrice) || sellingPrice < 0.01 || sellingPrice > 9_999_999_999.99)) return [];
    return [{ sku: variant.sku, total: quote.total, shipping: quote.shipping, expiresAt: quote.expiresAt, proof: quote.pricingProof, sellingPrice }];
  });
  const readyToImport = chosen.size > 0 && chosen.size <= MAX_IMPORT_VARIANTS && pricesForImport.length === chosen.size && validMarkup;

  const toggle = (sku: string) => {
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(sku)) next.delete(sku);
      else if (next.size < MAX_IMPORT_VARIANTS) next.add(sku);
      return next;
    });
  };

  const submit = async () => {
    if (!detail || !readyToImport || !subcategoryId || pricesForImport.some((p) => p.expiresAt <= Date.now())) return;
    setSaving(true);
    setError(null);
    try {
      const res = (
        await scalablePressService.importProduct(detail.id, {
          subcategoryId,
          markupPercent: Math.round(markupNum * 100) / 100,
          status,
          skus: Array.from(chosen),
          name: name.trim() || undefined,
          brand: brand.trim() || undefined,
          printFileUrl: printFileUrl.trim() || undefined,
          quotedPrices: pricesForImport,
        })
      ).data.data;
      toast(res ? `Imported ${res.name} (${res.variants} variants)` : "Imported");
      onImported();
    } catch (err) {
      setError(getApiErrorMessage(err, "Import failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={!!product}
      onClose={onClose}
      title={product?.name ?? "Scalable Press product"}
      sub={
        detail
          ? `${detail.id} · ${detail.variants.length} variants${detail.startingAtPrice !== null ? ` · from ${money(detail.startingAtPrice, detail.currency)}` : ""}`
          : product
            ? `ID: ${product.id}`
            : undefined
      }
      foot={
        detail && !detail.importedParentId ? (
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" disabled={saving || !readyToImport || !subcategoryId} onClick={submit}>
              {saving ? "Importing…" : `Import ${chosen.size} variant${chosen.size === 1 ? "" : "s"}`}
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        )
      }
    >
      {loading ? <p className="sub">Loading variants from Scalable Press…</p> : null}
      {error ? <p className="err-text">{error}</p> : null}
      {detail ? (
        <>
          {detail.importedParentId ? (
            <div className="note" style={{ marginBottom: 16 }}>
              Already imported.{" "}
              <Link className="link" href={`/admin/products/${detail.importedParentId}`}>
                Open in catalog
              </Link>
            </div>
          ) : null}
          {detail.images.length ? (
            <div className="d-sec">
              <div style={{ display: "flex", gap: 8, overflowX: "auto" }}>
                {detail.images.slice(0, 4).map((u) => (
                  <Thumb key={u} src={u} />
                ))}
              </div>
            </div>
          ) : null}
          {detail.brand || detail.style || detail.type ? (
            <div className="d-sec">
              <dl className="kv">
                {detail.brand ? (
                  <>
                    <dt>Brand</dt>
                    <dd>{detail.brand}</dd>
                  </>
                ) : null}
                {detail.style ? (
                  <>
                    <dt>Style</dt>
                    <dd>{detail.style}</dd>
                  </>
                ) : null}
                {detail.type ? (
                  <>
                    <dt>Type</dt>
                    <dd>{detail.type}</dd>
                  </>
                ) : null}
                <dt>Available</dt>
                <dd>{detail.available ? "Yes" : "No"}</dd>
              </dl>
            </div>
          ) : null}
          {detail.description ? (
            <div className="d-sec">
              <h3>About</h3>
              <p className="sub" style={{ whiteSpace: "pre-line" }}>
                {detail.description}
              </p>
            </div>
          ) : null}

          {!detail.importedParentId ? (
            <div className="d-sec">
              <h3>Add to catalog</h3>
              <div className="form">
                <div className="row2">
                  <div className="fld">
                    <label>Product name</label>
                    <input className="inp" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="fld">
                    <label>Brand</label>
                    <input className="inp" value={brand} onChange={(e) => setBrand(e.target.value)} />
                  </div>
                </div>
                <div className="row2">
                  <div className="fld">
                    <label>Subcategory</label>
                    <select className="sel inp" value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)}>
                      {subcategories.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="fld">
                    <label htmlFor="sp-quote-markup">Markup before supplier shipping (%)</label>
                    <input className="inp" id="sp-quote-markup" type="number" min="0" max="1000" step="0.01" value={markup} onChange={(e) => setMarkup(e.target.value)} />
                  </div>
                </div>
                <div className="row2">
                  <div className="fld">
                    <label>Catalog status</label>
                    <select className="sel inp" value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)}>
                      {(Object.keys(PRODUCT_STATUS_LABEL) as ProductStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {PRODUCT_STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="fld">
                    <label>Default print file URL (optional)</label>
                    <input
                      className="inp"
                      type="url"
                      placeholder="https://…/artwork.png"
                      value={printFileUrl}
                      onChange={(e) => setPrintFileUrl(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {!detail.importedParentId ? (
            <div className="d-sec">
              <h3>Quantity-one pricing</h3>
              <p className="sub">
                Estimates use front DTG and Standard shipping to the company address
                {estimateDestination ? ` in ${estimateDestination.city}, ${estimateDestination.state} ${estimateDestination.zip}` : ""}.
                {" "}Shipping and tax vary by the customer’s delivery address. A sample print is used when no print file is supplied.
              </p>
              {!selectedVariants.length ? <p className="sub">Select a variant to fetch its supplier quote automatically.</p> : (
                <>
                  <p className="sub">Margin with free shipping is estimated before payment fees and discounts.</p>
                  {selectedVariants.some((v) => activeQuotes[v.sku]?.error) ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setQuoteAttempt((n) => n + 1)}>
                      Retry quotes
                    </button>
                  ) : null}
                  <div className="twrap" aria-live="polite">
                    <table>
                      <thead>
                        <tr>
                          <th>Variant</th>
                          <th>Estimated supplier cost</th>
                          <th>Selling price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedVariants.map((variant) => {
                          const result = activeQuotes[variant.sku];
                          const quote = result?.quote;
                          const display = (value: number) => money(value, detail.currency);
                          const supplierCents = Math.round((quote?.total ?? 0) * 100);
                          const pricingBaseCents = supplierCents - Math.round((quote?.shipping ?? 0) * 100);
                          const suggested = quote && validMarkup ? priceWithMarkup(pricingBaseCents, markupNum).toFixed(2) : "";
                          const sellingPrice = priceOverrides[variant.sku] ?? suggested;
                          const sellingCents = Math.round(Number(sellingPrice) * 100);
                          const marginCents = quote && Number.isFinite(sellingCents) && sellingCents > 0 ? sellingCents - supplierCents : null;
                          const marginId = `scalable-press-margin-${encodeURIComponent(variant.sku)}`;
                          return (
                            <tr key={variant.sku}>
                              <td data-label="Variant" style={{ whiteSpace: "normal" }}>{variant.name}</td>
                              {quote ? (
                                <>
                                  <td data-label="Estimated supplier cost" style={{ whiteSpace: "normal" }}>
                                    <strong>{display(quote.total)}</strong>
                                    <div className="sub">
                                      {quote.blank !== null && quote.printing !== null
                                        ? `${display(quote.blank)} blank + ${display(quote.printing)} print`
                                        : `${display(quote.subtotal)} printed`}
                                    </div>
                                    <div className="sub">{display(quote.shipping)} estimated shipping · {display(quote.fees)} fees · {display(quote.tax)} estimated tax</div>
                                    <div className="sub">{display(pricingBaseCents / 100)} before shipping</div>
                                    <div className="sub">{quote.mode === "test" ? "Test quote" : "Live quote"}</div>
                                  </td>
                                  <td data-label="Selling price">
                                    <input
                                      type="number"
                                      className="inp"
                                      aria-label={`Selling price for ${variant.name}`}
                                      aria-describedby={marginCents !== null ? marginId : undefined}
                                      min="0.01"
                                      max="9999999999.99"
                                      step="0.01"
                                      value={sellingPrice}
                                      placeholder={suggested || "Enter markup"}
                                      onChange={(e) => setPriceOverrides((prev) => ({ ...prev, [variant.sku]: e.target.value }))}
                                      onBlur={(e) => {
                                        if (e.target.value !== "") return;
                                        setPriceOverrides((prev) => {
                                          const next = { ...prev };
                                          delete next[variant.sku];
                                          return next;
                                        });
                                      }}
                                    />
                                    {marginCents !== null ? (
                                      <div id={marginId} className={marginCents <= 0 ? "err-text" : "sub"}>
                                        {display(marginCents / 100)} margin with free shipping
                                      </div>
                                    ) : null}
                                  </td>
                                </>
                              ) : (
                                <td colSpan={2} className={result?.error ? "err-text" : "sub"}>
                                  {result?.error ?? "Fetching supplier quote…"}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          ) : null}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <strong>Variants ({detail.variants.length})</strong>
            {!detail.importedParentId && detail.variants.length ? (
              <div className="actions">
                <input
                  type="search"
                  aria-label="Search variants"
                  placeholder="Search color or size…"
                  className="inp"
                  value={variantSearch}
                  onChange={(e) => setVariantSearch(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setChosen(new Set(filteredVariants.slice(0, MAX_IMPORT_VARIANTS).map((v) => v.sku)))}
                >
                  Select up to 100
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setChosen(new Set())}>
                  Clear
                </button>
              </div>
            ) : null}
          </div>
          <div className="twrap">
            <table>
              <thead>
                <tr>
                  {!detail.importedParentId ? <th></th> : null}
                  <th>Color / Size</th>
                  <th className="num">Blank cost</th>
                </tr>
              </thead>
              <tbody>
                {filteredVariants.slice(0, 150).map((v) => (
                  <tr key={v.sku}>
                    {!detail.importedParentId ? (
                      <td>
                        <input type="checkbox" aria-label={`Select ${v.name}`} checked={chosen.has(v.sku)} onChange={() => toggle(v.sku)} />
                      </td>
                    ) : null}
                    <td>{v.name}</td>
                    <td className="num">{v.cost !== null ? money(v.cost) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </Drawer>
  );
}

function ProductsTab({ onChanged }: { onChanged: () => void }) {
  const [rows, setRows] = useState<ScalablePressLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ScalablePressLink | null>(null);
  const [printUrl, setPrintUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows((await scalablePressService.links()).data.data ?? []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Couldn't load imported Scalable Press products"));
      setRows([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEdit = (row: ScalablePressLink) => {
    setEditing(row);
    setPrintUrl(row.printFileUrl ?? "");
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await scalablePressService.updateLink(editing.id, { printFileUrl: printUrl.trim() || "" });
      toast("Print file saved");
      setEditing(null);
      load();
      onChanged();
    } catch (err) {
      toast(getApiErrorMessage(err, "Couldn't save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="twrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Scalable Press ID</th>
              <th className="num">Variants</th>
              <th className="num">Price</th>
              <th>Print file</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              <tr className="loading-row">
                <td colSpan={7}>Loading…</td>
              </tr>
            ) : error ? (
              <tr className="empty-row">
                <td colSpan={7}>
                  <span className="err-text">{error}</span>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr className="empty-row">
                <td colSpan={7}>No Scalable Press products imported yet.</td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link className="link" href={`/admin/products/${r.parentId}`}>
                      <strong>{r.name}</strong>
                    </Link>
                    <div className="sub">{r.code}</div>
                  </td>
                  <td>
                    <code>{r.vendorProductId}</code>
                  </td>
                  <td className="num">{r.variants}</td>
                  <td className="num">
                    {r.minPrice !== null ? (r.minPrice === r.maxPrice ? money(r.minPrice) : `${money(r.minPrice)}–${money(r.maxPrice!)}`) : "—"}
                  </td>
                  <td className="sub">{r.printFileUrl ? <span className="pill p-ok">Set</span> : <span className="pill p-warn">Missing</span>}</td>
                  <td className="sub">
                    {r.statuses.map((s) => PRODUCT_STATUS_LABEL[s] ?? s).join(", ")}
                  </td>
                  <td className="num">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>
                      Print file
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.name ?? "Print file"}
        sub="Required before sending an order to Scalable Press"
        foot={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>
              {saving ? "Saving…" : "Save"}
            </button>
          </>
        }
      >
        <div className="fld">
          <label>Artwork URL (PNG/JPG)</label>
          <input
            className="inp"
            type="url"
            placeholder="https://…/artwork.png"
            value={printUrl}
            onChange={(e) => setPrintUrl(e.target.value)}
          />
        </div>
      </Drawer>
    </>
  );
}

function OrdersTab({ testMode, onChanged }: { testMode: boolean; onChanged: () => void }) {
  const [rows, setRows] = useState<ScalablePressOrderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shipMethod, setShipMethod] = useState<Record<string, ScalablePressShipMethod>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows((await scalablePressService.orders()).data.data ?? []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Couldn't load Scalable Press orders"));
      setRows([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const send = async (orderId: string) => {
    setBusy(orderId);
    try {
      const res = (await scalablePressService.submitOrder(orderId, shipMethod[orderId] ?? "STANDARD")).data.data;
      toast(res ? `Order sent to Scalable Press (${res.vendorOrderId})` : "Order sent to Scalable Press");
      load();
      onChanged();
    } catch (err) {
      toast(getApiErrorMessage(err, "Couldn't send order"));
    } finally {
      setBusy(null);
    }
  };

  const refresh = async (submissionId: string) => {
    setBusy(submissionId);
    try {
      const res = (await scalablePressService.refresh(submissionId)).data.data;
      toast(res ? `Status: ${res.status}` : "Status refreshed");
      load();
    } catch (err) {
      toast(getApiErrorMessage(err, "Couldn't refresh status"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="twrap">
      <table>
        <thead>
          <tr>
            <th>Order</th>
            <th>Recipient</th>
            <th>Items</th>
            <th>Payment</th>
            <th>Scalable Press</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows === null ? (
            <tr className="loading-row">
              <td colSpan={6}>Loading orders…</td>
            </tr>
          ) : error ? (
            <tr className="empty-row">
              <td colSpan={6}>
                <span className="err-text">{error}</span>
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr className="empty-row">
              <td colSpan={6}>No orders contain Scalable Press products yet.</td>
            </tr>
          ) : (
            rows.map((o) => {
              const sub = o.submission;
              const [label, cls] = sub ? (SUBMISSION_STATE[sub.status] ?? [sub.status, "p-info"]) : ["Not sent", "p-grey"];
              return (
                <tr key={o.orderId}>
                  <td>
                    <Link className="link" href={`/admin/orders/${o.orderId}`}>
                      <strong>{o.orderNumber}</strong>
                    </Link>
                    <div className="sub">{whenText(o.createdAt)}</div>
                  </td>
                  <td>
                    <div>{o.recipient}</div>
                    <div className="sub">{o.shipTo}</div>
                  </td>
                  <td className="sub">
                    {o.items.map((i) => (
                      <div key={i.sku}>
                        {i.quantity}× {i.productName}
                      </div>
                    ))}
                  </td>
                  <td>
                    <OrderPill status={o.status} />
                  </td>
                  <td>
                    <span className={`pill ${cls}`}>{label}</span>
                    {sub?.vendorOrderId ? <div className="sub">#{sub.vendorOrderId}</div> : null}
                    {sub?.error ? <div className="err-text">{sub.error}</div> : null}
                  </td>
                  <td className="num">
                    {sub?.vendorOrderId ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busy === sub.id}
                        onClick={() => refresh(sub.id)}
                      >
                        Refresh
                      </button>
                    ) : (
                      <div className="actions" style={{ justifyContent: "flex-end" }}>
                        <select
                          className="sel"
                          aria-label="Shipping method"
                          value={shipMethod[o.orderId] ?? "STANDARD"}
                          onChange={(e) => setShipMethod((prev) => ({ ...prev, [o.orderId]: e.target.value as ScalablePressShipMethod }))}
                        >
                          {(Object.keys(SHIP_LABEL) as ScalablePressShipMethod[]).map((m) => (
                            <option key={m} value={m}>
                              {SHIP_LABEL[m]}
                            </option>
                          ))}
                        </select>
                        <button type="button" className="btn btn-primary btn-sm" disabled={busy === o.orderId} onClick={() => send(o.orderId)}>
                          {busy === o.orderId ? "Sending…" : testMode ? "Send (test)" : "Send"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
