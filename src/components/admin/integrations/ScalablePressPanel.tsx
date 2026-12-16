"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { MODES, PersonalizationSettings } from "./PersonalizationSettings";
import { artworkProblem, marginProblem, suggestedPrice } from "./scalablePressActivation";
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
  ScalablePressPersonalization,
  ScalablePressOrderRow,
  ScalablePressProductDetail,
  ScalablePressQuotedPrice,
  PrintMethod,
  ScalablePressShipMethod,
  ScalablePressStatus,
  ScalablePressUnitQuote,
  ScalablePressVariant,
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

const PRINT_LABEL: Record<PrintMethod, string> = {
  dtg: "Front DTG", screenprint: "Screen print", poster: "Poster",
};

const SHIP_LABEL: Record<ScalablePressShipMethod, string> = {
  STANDARD: "Standard",
  SUPPLIER_DEFAULT: "Supplier default (service may vary)",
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
const VARIANT_PAGE_SIZE = 20;
const CATALOG_PAGE_SIZE = 100;
const QUOTE_CONCURRENCY = 4;
const VARIANT_SIZE_LABELS: Record<string, string> = {
  xsml: "xs extra small",
  sml: "s small",
  med: "m medium",
  lrg: "l large",
  xlg: "xl extra large",
  xxl: "2xl",
  xxxl: "3xl",
  xxxxl: "4xl",
  xxxxxl: "5xl",
};

function VariantThumb({ variant }: { variant: ScalablePressVariant }) {
  if (!variant.imageUrl) return <span className="sub">No photo</span>;
  return (
    <a href={variant.imageUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open photo of ${variant.name}`} style={{ cursor: "zoom-in" }}>
      <Thumb src={variant.imageUrl} />
    </a>
  );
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

type CatalogScan = {
  checked: number;
  candidates: number;
  unverified: number;
  unverifiedQuotes: number;
  pendingQuotes: number;
  matches: ScalablePressCatalogRow[];
};

function CatalogTab({ onImported }: { onImported: () => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [show, setShow] = useState<ScalablePressCatalogShow>("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [verifiedQuotesOnly, setVerifiedQuotesOnly] = useState(false);
  const checkStock = inStockOnly || verifiedQuotesOnly;
  const [catalogLimit, setCatalogLimit] = useState(CATALOG_PAGE_SIZE);
  const [scan, setScan] = useState<CatalogScan | null>(null);
  const [retry, setRetry] = useState(0);
  const debounced = useDebounced(search, 250);
  const [data, setData] = useState<ScalablePressCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ScalablePressCatalogRow | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setScan(null);
    setCatalogLimit(CATALOG_PAGE_SIZE);
    if (search !== debounced) return;

    const controller = new AbortController();
    const { signal } = controller;
    const filters = { search: debounced || undefined, category: category || undefined, show };
    const state: CatalogScan = { checked: 0, candidates: 0, unverified: 0, unverifiedQuotes: 0, pendingQuotes: 0, matches: [] };
    let timer: number | undefined;
    const publish = () => {
      window.clearTimeout(timer);
      timer = undefined;
      if (!signal.aborted) setScan({ ...state, matches: state.matches.slice() });
    };
    // Publish a match immediately, coalescing progress-only updates on fast cache hits.
    const update = () => {
      if (!signal.aborted && timer === undefined) timer = window.setTimeout(publish, 120);
    };
    const accept = (row: ScalablePressCatalogRow) => {
      state.matches.push(row);
      publish();
    };

    // Keep the stock stream moving while at most four styles are being quoted.
    const seen = new Set<string>();
    const queue: ScalablePressCatalogRow[] = [];
    const running = new Set<Promise<void>>();
    const verify = async (row: ScalablePressCatalogRow) => {
      try {
        const result = (await scalablePressService.importReadiness(row.id, signal)).data.data;
        if (signal.aborted) return;
        if (result?.status === "ready") accept({ ...row, verifiedVariant: result });
        if (!result || result.status === "unverified") state.unverifiedQuotes++;
      } catch {
        if (!signal.aborted) state.unverifiedQuotes++;
      } finally {
        state.pendingQuotes--;
        update();
      }
    };
    const pump = () => {
      while (!signal.aborted && queue.length && running.size < QUOTE_CONCURRENCY) {
        const task = verify(queue.shift()!).finally(() => {
          running.delete(task);
          pump();
        });
        running.add(task);
      }
    };
    const stocked = (row: ScalablePressCatalogRow) => {
      if (signal.aborted || seen.has(row.id)) return;
      seen.add(row.id);
      if (!verifiedQuotesOnly) return accept(row);
      state.pendingQuotes++;
      queue.push(row);
      pump();
    };

    async function loadCatalog() {
      if (!checkStock) {
        const response = await scalablePressService.catalog(filters, signal);
        if (!signal.aborted) setData(response.data.data);
        return;
      }
      let offset = 0;
      while (!signal.aborted) {
        const previousFailures = state.unverified;
        const page = await scalablePressService.stockPage({ ...filters, stockOffset: offset }, signal, (event) => {
          state.checked = event.checked;
          state.candidates = event.candidates;
          state.unverified = previousFailures + event.unverified;
          if (event.product) stocked(event.product);
          update();
        });
        if (signal.aborted) return;
        const { end, candidates, nextOffset, unverified } = page.stockScan;
        state.checked = end;
        state.candidates = candidates;
        state.unverified = previousFailures + unverified;
        page.products.forEach(stocked);
        setData(page);
        publish();
        if (nextOffset === null) break;
        if (nextOffset <= offset) throw new Error("Catalog scan stopped advancing.");
        offset = nextOffset;
      }
    }

    loadCatalog().catch((err) => {
      if (!signal.aborted) setError(getApiErrorMessage(err, "Couldn't load Scalable Press catalog"));
    }).finally(async () => {
      // Finish queued quotes even if a later stock page failed. Earlier matches stay usable.
      while (!signal.aborted && running.size) await Promise.race(running);
      if (signal.aborted) return;
      if (checkStock) publish();
      setLoading(false);
    });
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [search, debounced, category, show, checkStock, verifiedQuotesOnly, retry]);

  const products = checkStock ? scan?.matches ?? [] : loading || error ? [] : data?.products ?? [];
  const canRetry = !loading && (error || scan?.unverified || scan?.unverifiedQuotes);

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
          {(data?.categories ?? []).filter((c, index, all) => all.findIndex((item) => item.id === c.id) === index).map((c) => (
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
        <label className="sub">
          <input type="checkbox" checked={checkStock} disabled={verifiedQuotesOnly} onChange={(e) => setInStockOnly(e.target.checked)} />{" "}
          In stock only
        </label>
        <label className="sub">
          <input type="checkbox" checked={verifiedQuotesOnly} onChange={(e) => setVerifiedQuotesOnly(e.target.checked)} />{" "}
          Print quote passed
        </label>
      </div>
      {checkStock || error ? (
        <div className="pad">
          {checkStock ? (
            <div role="status" className="sub">
              <strong>{products.length} {products.length === 1 ? "product" : "products"} {verifiedQuotesOnly ? "with a verified print quote" : "in stock"}</strong>
              {scan?.candidates ? ` · Stock checked for ${scan.checked} of ${scan.candidates}` : ""}
              {scan?.pendingQuotes ? ` · ${scan.pendingQuotes} ${scan.pendingQuotes === 1 ? "quote" : "quotes"} pending` : ""}
              {loading ? " · Checking…" : error ? " · Scan interrupted" : " · Scan complete"}
            </div>
          ) : null}
          {verifiedQuotesOnly ? <div className="sub">Each style has at least one in-stock variant that passed a sample quote.</div> : null}
          {error ? <p className="err-text">{error}</p> : null}
          {scan?.unverified ? <p className="err-text">Couldn&apos;t verify stock for {scan.unverified} products.</p> : null}
          {scan?.unverifiedQuotes ? <p className="err-text">Couldn&apos;t verify a print quote for {scan.unverifiedQuotes} stocked styles.</p> : null}
          {canRetry ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRetry((n) => n + 1)}>Retry checks</button> : null}
        </div>
      ) : null}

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
            {!products.length && loading ? (
              <tr className="loading-row">
                <td colSpan={5}>{checkStock ? "Looking for the first match…" : "Loading Scalable Press catalog…"}</td>
              </tr>
            ) : !products.length && error ? null : !products.length ? (
              <tr className="empty-row">
                <td colSpan={5}>
                  {scan?.candidates
                    ? verifiedQuotesOnly ? "No stocked variants passed a print quote in the range checked." : "No in-stock products found in the range checked."
                    : "No products match these filters."}
                </td>
              </tr>
            ) : (
              products.slice(0, catalogLimit).map((p) => (
                <tr key={p.id} className="click" tabIndex={0} onClick={() => setSelected(p)} onKeyDown={(e) => e.key === "Enter" && setSelected(p)}>
                  <td>
                    <strong>{p.name}</strong>
                    {p.inStockVariants === undefined ? null : <div className="sub">{p.inStockVariants} in-stock variants</div>}
                    {p.verifiedVariant ? (
                      <div className="sub">{PRINT_LABEL[p.verifiedVariant.quote.printMethod ?? "dtg"]} quote passed · {p.verifiedVariant.variant.color} / {p.verifiedVariant.variant.size}</div>
                    ) : null}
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

      {products.length > catalogLimit ? (
        <div className="pad actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCatalogLimit((limit) => limit + CATALOG_PAGE_SIZE)}>
            Show more products
          </button>
          <span className="sub">Showing {catalogLimit} of {products.length}</span>
        </div>
      ) : null}

      <ImportDrawer
        product={selected}
        initialInStockOnly={checkStock}
        onClose={() => setSelected(null)}
        onImported={() => {
          setSelected(null);
          onImported();
        }}
      />
    </>
  );
}

function ImportDrawer({
  product,
  initialInStockOnly,
  onClose,
  onImported,
}: {
  product: ScalablePressCatalogRow | null;
  initialInStockOnly: boolean;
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
  const [printMethod, setPrintMethod] = useState<PrintMethod>("dtg");
  const [ink, setInk] = useState<"black" | "white">("black");
  const screenInk = printMethod === "screenprint" ? ink : undefined;
  const methods = detail?.printMethods ?? ["dtg" as const];
  const supported = methods.includes(printMethod);
  const [printFileUrl, setPrintFileUrl] = useState("");
  const [personalization, setPersonalization] = useState<ScalablePressPersonalization>("OFF");
  const [requestedSkus, setRequestedSkus] = useState<Set<string>>(new Set());
  const [variantSearch, setVariantSearch] = useState("");
  const [previewColor, setPreviewColor] = useState("");
  const [photoState, setPhotoState] = useState<Record<string, "loaded" | "failed">>({});
  const [variantLimit, setVariantLimit] = useState(VARIANT_PAGE_SIZE);
  const [variantInStockOnly, setVariantInStockOnly] = useState(false);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, string>>({});
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quoteResults, setQuoteResults] = useState<QuoteResults>({ context: "", rows: {} });
  const quoteCache = useRef<QuoteResults>({ context: "", rows: {} });
  const [saving, setSaving] = useState(false);
  const [quoteArtwork, setQuoteArtwork] = useState("");
  const artworkPending = quoteArtwork !== printFileUrl.trim();
  const quoteProductId = product && detail && !detail.importedParentId ? detail.id : null;
  const quoteContext = JSON.stringify([quoteProductId, quoteArtwork, quoteAttempt, printMethod, screenInk]);
  const variantTerms = variantSearch.toLowerCase().split(/[\s/(),-]+/).filter(Boolean);
  const matchesVariant = (variant: ScalablePressVariant) => {
    const size = variant.size.toLowerCase();
    const label = `${variant.name.toLowerCase()} ${VARIANT_SIZE_LABELS[size] ?? ""}`;
    return variantTerms.every((term) => label.includes(term));
  };
  const variants = (detail?.variants ?? []).map((v) =>
    v.imageUrl && photoState[v.imageUrl] === "failed" ? { ...v, imageUrl: null } : v
  );
  const inStockVariants = variants.filter((v) => (v.supplierStock ?? 0) > 0);
  const matchingVariants = variants.filter(matchesVariant);
  const filteredVariants = variantInStockOnly ? matchingVariants.filter((v) => (v.supplierStock ?? 0) > 0) : matchingVariants;
  const setVariantStockFilter = (checked: boolean) => {
    setVariantInStockOnly(checked);
    setVariantLimit(VARIANT_PAGE_SIZE);
    if (checked) setRequestedSkus((current) => new Set(inStockVariants.filter((v) => current.has(v.sku)).map((v) => v.sku)));
  };
  const markupNum = Number(markup);
  const validMarkup = markup.trim() !== "" && Number.isFinite(markupNum) && markupNum >= 0 && markupNum <= 1000;
  const activeQuotes = quoteResults.context === quoteContext && !artworkPending ? quoteResults.rows : {};
  const requestedVariants = variants.filter((v) => v.imageUrl && requestedSkus.has(v.sku));
  const selectedVariants = requestedVariants.filter((v) => !activeQuotes[v.sku]?.error);
  const selectedSkus = new Set(selectedVariants.map((v) => v.sku));
  const selectionFull = selectedSkus.size >= MAX_IMPORT_VARIANTS;
  const reviewVariants = variantInStockOnly ? inStockVariants : variants;
  const colorPhotos = Array.from(new Map(reviewVariants.filter((v) => v.imageUrl).map((v) => [v.color, v.imageUrl!])).entries());
  const preview = colorPhotos.find(([color]) => color === previewColor) ?? colorPhotos[0];
  const previewVariants = reviewVariants.filter((v) => v.color === preview?.[0] && v.imageUrl);
  const previewSelected = previewVariants.filter((v) => selectedSkus.has(v.sku)).length;
  const missingPhotos = reviewVariants.filter((v) => !v.imageUrl).length;
  const selectedPhotos = new Set(selectedVariants.map((v) => v.imageUrl));
  const pendingPhotos = selectedVariants.some((v) => v.imageUrl && !photoState[v.imageUrl]);
  const selectableSizes = previewVariants.filter((v) => (v.supplierStock ?? 0) > 0 && !activeQuotes[v.sku]?.error);
  const remainingVariants = filteredVariants.length - variantLimit;
  const selectableStock = filteredVariants.filter((v) =>
    v.imageUrl && (v.supplierStock ?? 0) > 0 && !selectedSkus.has(v.sku) && !activeQuotes[v.sku]?.error
  );
  const failedQuotes = requestedVariants.length - selectedVariants.length;
  const visibleQuotes = requestedVariants.filter(matchesVariant);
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
    setRequestedSkus(new Set());
    setVariantSearch("");
    setPreviewColor("");
    setPhotoState({});
    setVariantLimit(VARIANT_PAGE_SIZE);
    setVariantInStockOnly(initialInStockOnly);
    setPrintFileUrl("");
    setQuoteArtwork("");
    setPersonalization("OFF");
    setPriceOverrides({});
    setQuoteAttempt(0);
    quoteCache.current = { context: "", rows: {} };
    setQuoteResults(quoteCache.current);
    setStatus("DRAFT");
    setLoading(true);
    setError(null);
    scalablePressService
      .product(product.id)
      .then((r) => {
        const d = r.data.data;
        if (!d || !active) return;
        setDetail(d);
        const initialMethod = product.verifiedVariant?.quote.printMethod ?? d.printMethods?.[0] ?? "dtg";
        setPrintMethod(initialMethod);
        if (initialMethod === "screenprint" && d.printLayout) setPersonalization("BOTH");
        setInk("black");
        setName(d.name);
        setBrand(d.brand ?? "");
        if (d.importedParentId) return;
        setVariantInStockOnly(d.stockChecked);
        const stocked = d.variants.filter((v) => v.imageUrl && (v.supplierStock ?? 0) > 0);
        const initialSkus = new Set<string>();
        const verifiedQuote = product.verifiedVariant?.quote;
        if (verifiedQuote && stocked.some((v) => v.sku === verifiedQuote.sku)) {
          initialSkus.add(verifiedQuote.sku);
          if (verifiedQuote.expiresAt > Date.now() + 5000) {
            quoteCache.current = { context: JSON.stringify([d.id, "", 0, initialMethod, initialMethod === "screenprint" ? "black" : undefined]), rows: { [verifiedQuote.sku]: { quote: verifiedQuote } } };
            setQuoteResults(quoteCache.current);
          }
        }
        for (const { sku } of stocked) {
          if (initialSkus.size === MAX_IMPORT_VARIANTS) break;
          initialSkus.add(sku);
        }
        setRequestedSkus(initialSkus);
      })
      .catch((err) => { if (active) setError(getApiErrorMessage(err, "Couldn't load product variants")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [product, initialInStockOnly]);

  useEffect(() => {
    if (!subcategoryId && subcategories.length) setSubcategoryId(subcategories[0].id);
  }, [subcategoryId, subcategories]);

  useEffect(() => {
    if (artworkPending || !supported || !quoteProductId || !requestedSkus.size) return;
    if (quoteCache.current.context !== quoteContext) quoteCache.current = { context: quoteContext, rows: {} };
    const cached = quoteCache.current;
    const pending = Array.from(requestedSkus).filter((sku) => !cached.rows[sku]);
    const controller = new AbortController();

    async function fetchQuotes(id: string) {
      for (let start = 0; start < pending.length && !controller.signal.aborted; start += QUOTE_CONCURRENCY) {
        await Promise.all(pending.slice(start, start + QUOTE_CONCURRENCY).map(async (sku) => {
          let result: QuoteResult;
          try {
            const quote = (await scalablePressService.quoteVariant(id, { sku, printFileUrl: quoteArtwork || undefined, printMethod, ink: screenInk }, controller.signal)).data.data;
            result = quote?.pricingProof && (quote.printMethod ?? "dtg") === printMethod && quote.ink === screenInk ? { quote } : { error: "Supplier pricing quote unavailable. Try again or contact an admin." };
          } catch (err) {
            result = { error: getApiErrorMessage(err, "Couldn't quote this variant") };
          }
          if (controller.signal.aborted || quoteCache.current !== cached) return;
          cached.rows[sku] = result;
          setQuoteResults({ context: quoteContext, rows: { ...cached.rows } });
        }));
      }
    }

    void fetchQuotes(quoteProductId);
    return () => controller.abort();
  }, [requestedSkus, quoteArtwork, artworkPending, quoteContext, quoteProductId, supported, printMethod, screenInk]);

  const resetFailedQuotes = (skus: Iterable<string>) => {
    const rows = { ...activeQuotes };
    for (const sku of Array.from(skus)) {
      if (rows[sku]?.error) delete rows[sku];
    }
    quoteCache.current = { context: quoteContext, rows };
    setQuoteResults(quoteCache.current);
  };

  const retryFailedQuotes = () => {
    resetFailedQuotes(requestedSkus);
    setRequestedSkus(new Set(requestedSkus));
  };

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
  const activationError = status === "ACTIVE" && detail ? (
    artworkProblem(!!printFileUrl.trim(), printMethod !== "poster" && personalization !== "OFF", detail.uploadsEnabled)
    ?? pricesForImport.map((p) => marginProblem(p.sku, p.sellingPrice ?? suggestedPrice(p.total, p.shipping ?? 0, markupNum), p.total)).find(Boolean)
  ) : null;
  const readyToImport = supported && !activationError && !pendingPhotos && selectedSkus.size > 0 && selectedSkus.size <= MAX_IMPORT_VARIANTS && pricesForImport.length === selectedSkus.size && validMarkup;

  const addVariants = (toAdd: ScalablePressVariant[]) => {
    const next = new Set(selectedSkus);
    for (const { sku } of toAdd) {
      if (next.size >= MAX_IMPORT_VARIANTS) break;
      next.add(sku);
    }
    // Retain failed rows for retry only while there is room for them.
    for (const { sku } of requestedVariants) {
      if (next.size >= MAX_IMPORT_VARIANTS) break;
      if (activeQuotes[sku]?.error) next.add(sku);
    }
    setRequestedSkus(next);
  };

  const toggle = (variant: ScalablePressVariant) => {
    if (!selectedSkus.has(variant.sku)) {
      if (activeQuotes[variant.sku]?.error) resetFailedQuotes([variant.sku]);
      addVariants([variant]);
      return;
    }
    const next = new Set(requestedSkus);
    next.delete(variant.sku);
    setRequestedSkus(next);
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
          skus: Array.from(selectedSkus),
          name: name.trim() || undefined,
          brand: brand.trim() || undefined,
          printFileUrl: printFileUrl.trim() || undefined,
          printMethod,
          ink: screenInk,
          personalization: printMethod !== "poster" ? personalization : "OFF",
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
              {saving ? "Importing…" : `Import ${selectedSkus.size} variant${selectedSkus.size === 1 ? "" : "s"}`}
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
              <Link className="link" href={`/admin/products?edit=${detail.importedParentId}`}>
                Open in catalog
              </Link>
            </div>
          ) : null}
          {preview ? (
            <section className="sp-photos" aria-label="Variant photos">
              <a href={preview[1]} target="_blank" rel="noopener noreferrer" title="Open full-size photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview[1]} alt={`${detail.name} in ${preview[0]}`} />
              </a>
              <div>
                <strong style={{ textTransform: "capitalize" }}>{preview[0]}</strong>
                <div className="sub">
                  {colorPhotos.length} {variantInStockOnly ? "in-stock " : ""}{colorPhotos.length === 1 ? "color" : "colors"} with photos
                </div>
                <div className="sp-colors">
                  {colorPhotos.map(([color, url]) => (
                    <button type="button" key={color} aria-label={`Preview ${color}`} title={color}
                      aria-pressed={color === preview[0]} onClick={() => setPreviewColor(color)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" loading={selectedPhotos.has(url) || preview[1] === url ? "eager" : "lazy"}
                        onLoad={() => setPhotoState((s) => ({ ...s, [url]: "loaded" }))}
                        onError={() => setPhotoState((s) => ({ ...s, [url]: "failed" }))} />
                    </button>
                  ))}
                </div>
                {!detail.importedParentId ? (
                  <button type="button" className="btn btn-secondary btn-sm"
                    disabled={saving || (!previewSelected && (selectionFull || !selectableSizes.length))}
                    onClick={() => {
                      if (previewSelected) {
                        const next = new Set(requestedSkus);
                        previewVariants.forEach(({ sku }) => next.delete(sku));
                        setRequestedSkus(next);
                      } else {
                        addVariants(selectableSizes);
                      }
                    }}>
                    {previewSelected ? `Deselect color (${previewSelected})` : "Select stocked sizes"}
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}
          {missingPhotos ? (
            <p className="note">
              {missingPhotos} {missingPhotos === 1 ? "variant" : "variants"} without a matching photo{detail.importedParentId ? "." : " excluded from import."}
            </p>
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
                <dt>Supplier listing</dt>
                <dd>{detail.available ? "Available" : "Unavailable"}</dd>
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
                    <label htmlFor="sp-print-method">Print method</label>
                    <select id="sp-print-method" className="sel inp" value={supported ? printMethod : ""} disabled={!methods.length || saving}
                      onChange={(e) => {
                        setPrintMethod(e.target.value as PrintMethod);
                        setPersonalization(e.target.value === "screenprint" && detail.printLayout ? "BOTH" : "OFF");
                        setPrintFileUrl("");
                        setQuoteArtwork("");
                        setPriceOverrides({});
                      }}>
                      {!methods.length ? <option value="">No confirmed method</option> : null}
                      {methods.map(m => <option key={m} value={m}>{PRINT_LABEL[m]}</option>)}
                    </select>
                  </div>
                  {printMethod === "screenprint" && (
                    <div className="fld">
                      <label htmlFor="sp-ink">Single ink color</label>
                      <select className="sel inp" id="sp-ink" value={ink} disabled={saving}
                        onChange={(e) => { setInk(e.target.value as "black" | "white"); setPriceOverrides({}); }}>
                        <option value="black">Black</option>
                        <option value="white">White</option>
                      </select>
                    </div>
                  )}
                </div>
                {!supported ? <p className="err-text">No supported print method is available for this item.</p>
                  : printMethod !== "dtg" && <p className="sub">
                    {printMethod === "poster" ? "Add fixed landscape artwork for a 17 × 11 inch poster before activation."
                      : "10-inch front print. Choose a contrasting ink before confirming the price."}
                  </p>}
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
                  {(!screenInk || personalization === "OFF") && <div className="fld">
                    <label>Default print file URL (optional for draft)</label>
                    <input
                      className="inp"
                      type="url"
                      placeholder={printMethod === "screenprint" ? "https://…/artwork.eps" : "https://…/artwork.png"}
                      value={printFileUrl}
                      onChange={(e) => setPrintFileUrl(e.target.value)}
                      onBlur={(e) => { if (e.currentTarget.validity.valid) setQuoteArtwork(e.currentTarget.value.trim()); }}
                    />
                    {artworkPending && <p className="sub">Enter a valid artwork URL and leave this field to refresh prices.</p>}
                  </div>}
                </div>
                {activationError && <p role="alert" className="err-text">{activationError}</p>}
                {printMethod !== "poster" && supported && <PersonalizationSettings mode={personalization} ink={screenInk}
                  onChange={(mode) => {
                    if (screenInk && mode !== "OFF") { setPrintFileUrl(""); setQuoteArtwork(""); }
                    setPersonalization(mode);
                  }} layout={detail.printLayout}
                  uploadsEnabled={detail.uploadsEnabled} hasDefault={!!printFileUrl.trim()} name={name}
                  image={preview?.[1]} saving={saving} />}
              </div>
            </div>
          ) : null}

          <div className="d-sec" style={{ flexShrink: 0 }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <strong>Variants ({variants.length}){detail.stockChecked ? ` · ${inStockVariants.length} in stock` : ""}</strong>
              {!detail.importedParentId ? (
                <span className="sub" role="status">{selectedSkus.size} selected · {pricesForImport.length} ready</span>
              ) : null}
            </div>
            {variants.length ? (
              <>
                <input
                  type="search"
                  aria-label="Search variants"
                  placeholder="Search color or size…"
                  className="inp"
                  style={{ margin: "12px 0" }}
                  value={variantSearch}
                  onChange={(e) => {
                    setVariantSearch(e.target.value);
                    setVariantLimit(VARIANT_PAGE_SIZE);
                  }}
                />
                <div className="actions" style={{ alignItems: "center", marginBottom: 10 }}>
                  <label className="sub">
                    <input type="checkbox" checked={variantInStockOnly} disabled={!detail.stockChecked} onChange={(e) => setVariantStockFilter(e.target.checked)} />{" "}
                    In-stock variants only
                  </label>
                  {!detail.importedParentId ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={selectionFull || !selectableStock.length}
                        onClick={() => addVariants(selectableStock)}
                      >
                        {variantTerms.length ? "Select matching stock" : "Select in stock"}
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={!requestedSkus.size} onClick={() => setRequestedSkus(new Set())}>
                        Deselect all
                      </button>
                    </>
                  ) : null}
                </div>
              </>
            ) : null}
            {!detail.stockChecked ? <p className="sub">Supplier stock could not be verified.</p> : null}
            {pendingPhotos ? <p className="sub">Checking selected photos…</p> : null}
            {selectionFull ? <p className="sub">100 selected. Deselect a variant to choose another.</p> : null}
            {failedQuotes ? <p className="err-text">{failedQuotes} excluded due to quote errors.</p> : null}
            <div className="twrap" style={{ maxHeight: 315 }} key={JSON.stringify([variantInStockOnly, variantSearch])}>
              <table aria-label="Product variants">
                <thead>
                  <tr>
                    <th>Color / Size</th>
                    <th className="num">Stock</th>
                    <th className="num">Blank cost</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVariants.slice(0, variantLimit).map((v) => (
                    <tr key={v.sku}>
                      <td data-label="" style={{ whiteSpace: "normal" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          {!detail.importedParentId ? (
                            <input
                              type="checkbox"
                              className="chk"
                              aria-label={`Select ${v.name}`}
                              checked={selectedSkus.has(v.sku)}
                              id={`sp-select-${encodeURIComponent(v.sku)}`}
                              disabled={!v.imageUrl || saving || (selectionFull && !selectedSkus.has(v.sku))}
                              onChange={() => toggle(v)}
                            />
                          ) : null}
                          <VariantThumb variant={v} />
                          <label htmlFor={`sp-select-${encodeURIComponent(v.sku)}`}>
                            {v.name}
                            {activeQuotes[v.sku]?.error ? <span className="err-text" style={{ display: "block" }}>Quote failed</span> : null}
                          </label>
                        </div>
                      </td>
                      <td data-label="Stock" className="num">{typeof v.supplierStock === "number" ? v.supplierStock.toLocaleString() : "Unknown"}</td>
                      <td data-label="Blank cost" className="num">{v.cost !== null ? money(v.cost) : "—"}</td>
                    </tr>
                  ))}
                  {!filteredVariants.length ? (
                    <tr className="empty-row">
                      <td colSpan={3} style={{ whiteSpace: "normal" }}>
                        {matchingVariants.length && variantInStockOnly
                          ? "No in-stock matches. Turn off the stock filter to see other sizes."
                          : "No variants match this search."}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            {filteredVariants.length ? (
              <div className="actions" style={{ marginTop: 10, alignItems: "center", justifyContent: "space-between" }}>
                <span className="sub" role="status">Showing {Math.min(variantLimit, filteredVariants.length)} of {filteredVariants.length} variants</span>
                {remainingVariants > 0 ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setVariantLimit((limit) => limit + VARIANT_PAGE_SIZE)}>
                    Show {Math.min(VARIANT_PAGE_SIZE, remainingVariants)} more variants
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {!detail.importedParentId ? (
            <div className="d-sec">
              <h3>Quantity-one pricing</h3>
              <p className="sub">
                Estimates use {PRINT_LABEL[printMethod]} and shipping to the company address
                {estimateDestination ? ` in ${estimateDestination.city}, ${estimateDestination.state} ${estimateDestination.zip}` : ""}.
                {" "}Shipping and tax vary by the customer’s delivery address. A sample print is used when no print file is supplied.
              </p>
              {!requestedVariants.length ? <p className="sub">Select a variant to fetch its supplier quote automatically.</p> : (
                <>
                  <p className="sub">Margin with free shipping is estimated before payment fees and discounts.</p>
                  <p className="sub" role="status">
                    {pricesForImport.length} of {requestedVariants.length} variants ready.
                    {failedQuotes ? ` ${failedQuotes} excluded due to quote errors.` : ""}
                  </p>
                  {failedQuotes ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={retryFailedQuotes}>
                      Retry failed quotes
                    </button>
                  ) : null}
                  <div className="twrap" style={{ maxHeight: 340 }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Variant</th>
                          <th>Estimated supplier cost</th>
                          <th>Selling price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleQuotes.map((variant) => {
                          const result = activeQuotes[variant.sku];
                          const quote = result?.quote;
                          const display = (value: number) => money(value, detail.currency);
                          const supplierCents = Math.round((quote?.total ?? 0) * 100);
                          const pricingBaseCents = supplierCents - Math.round((quote?.shipping ?? 0) * 100);
                          const suggested = quote && validMarkup ? suggestedPrice(quote.total, quote.shipping ?? 0, markupNum).toFixed(2) : "";
                          const sellingPrice = priceOverrides[variant.sku] ?? suggested;
                          const sellingCents = Math.round(Number(sellingPrice) * 100);
                          const marginCents = quote && Number.isFinite(sellingCents) && sellingCents > 0 ? sellingCents - supplierCents : null;
                          const marginId = `scalable-press-margin-${encodeURIComponent(variant.sku)}`;
                          return (
                            <tr key={variant.sku}>
                              <td data-label="Variant" style={{ whiteSpace: "normal" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                  <VariantThumb variant={variant} />
                                  {variant.name}
                                </div>
                              </td>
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
                                    <div className="sub">{quote.mode === "test" ? "Test quote" : "Live quote"} · {quote.supplierDefault ? "Supplier default shipping" : "Standard shipping"}</div>
                                  </td>
                                  <td data-label="Selling price" style={{ whiteSpace: "normal", width: "32%" }}>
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
                                <td colSpan={2} className={result?.error ? "err-text" : "sub"} style={{ whiteSpace: "normal" }}>
                                  {result?.error ?? "Fetching supplier quote…"}
                                  {result?.error ? <div className="sub">Excluded from import</div> : null}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                        {!visibleQuotes.length ? <tr className="empty-row"><td colSpan={3}>No quoted variants match this search.</td></tr> : null}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </>
      ) : null}
    </Drawer>
  );
}

function ProductsTab({ onChanged }: { onChanged: () => void }) {
  const [rows, setRows] = useState<ScalablePressLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ScalablePressLink | null>(null);
  const [inkQuote, setInkQuote] = useState<ScalablePressUnitQuote | null>(null);
  const [checkingInk, setCheckingInk] = useState(false);
  const inkRequest = useRef<AbortController | null>(null);
  const [printUrl, setPrintUrl] = useState("");
  const [personalization, setPersonalization] = useState<ScalablePressPersonalization>("OFF");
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
    inkRequest.current?.abort();
    setCheckingInk(false);
    setInkQuote(null);
    setEditing(row);
    setPrintUrl(row.printFileUrl ?? "");
    setPersonalization(row.personalization ?? "OFF");
  };

  const checkInk = async () => {
    if (!editing || !editing.ink || checkingInk) return;
    const sku = editing.vendorSkus[0];
    const ink = editing.ink === "black" ? "white" : "black";
    const controller = new AbortController();
    inkRequest.current = controller;
    setCheckingInk(true);
    try {
      const response = await scalablePressService.quoteVariant(editing.vendorProductId,
        { sku, printMethod: "screenprint", ink }, controller.signal);
      if (controller.signal.aborted) return;
      const q = response.data.data;
      if (!q?.pricingProof || q.sku !== sku || q.ink !== ink || q.printMethod !== "screenprint" || q.supplierDefault) {
        toast("Standard shipping not confirmed. The original ink and price are unchanged.");
        return;
      }
      setInkQuote(q);
    } catch (err) {
      if (!controller.signal.aborted) toast(getApiErrorMessage(err, "Couldn't refresh the ink quote."));
    } finally {
      if (!controller.signal.aborted) setCheckingInk(false);
    }
  };
  const artworkError = editing?.statuses.includes("ACTIVE")
    ? artworkProblem(!!printUrl.trim(), !!editing.printLayout && personalization !== "OFF", editing.uploadsEnabled)
    : null;
  const save = async () => {
    if (!editing || artworkError || checkingInk) return;
    setSaving(true);
    try {
      await scalablePressService.updateLink(editing.id, {
        printFileUrl: printUrl.trim(), personalization,
        screenQuote: inkQuote?.ink && personalization !== "OFF" ? {
          sku: inkQuote.sku, total: inkQuote.total, shipping: inkQuote.shipping,
          proof: inkQuote.pricingProof, ink: inkQuote.ink, expiresAt: inkQuote.expiresAt,
        } : undefined,
      });
      toast("Print settings saved");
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
              <th>Artwork</th>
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
                    <Link className="link" href={`/admin/products?edit=${r.parentId}`}>
                      <strong>{r.name}</strong>
                    </Link>
                    <div className="sub">{r.code} · {PRINT_LABEL[r.printMethod ?? "dtg"]}{r.ink ? " · " + r.ink + " ink" : ""}</div>
                  </td>
                  <td>
                    <code>{r.vendorProductId}</code>
                  </td>
                  <td className="num">{r.variants}</td>
                  <td className="num">
                    {r.minPrice !== null ? (r.minPrice === r.maxPrice ? money(r.minPrice) : `${money(r.minPrice)}–${money(r.maxPrice!)}`) : "—"}
                  </td>
                  <td className="sub">
                    {r.personalization && r.personalization !== "OFF" ? (
                      <span className="pill p-info">{MODES[r.personalization]}</span>
                    ) : r.printFileUrl ? <span className="pill p-ok">Default file</span> : <span className="pill p-warn">Missing</span>}
                  </td>
                  <td className="sub">
                    {r.statuses.map((s) => PRODUCT_STATUS_LABEL[s] ?? s).join(", ")}
                  </td>
                  <td className="num">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(r)}>
                      Print settings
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
        onClose={() => { inkRequest.current?.abort(); setEditing(null); }}
        title={editing?.name ?? "Print settings"}
        sub="Artwork and personalization for all variants"
        foot={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => { inkRequest.current?.abort(); setEditing(null); }}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" disabled={saving || checkingInk || !!artworkError} onClick={save}>
              {saving ? "Saving…" : "Save"}
            </button>
          </>
        }
      >
        {(!editing?.ink || personalization === "OFF") && <div className="fld">
          <label>Default artwork URL {editing?.ink ? "(EPS)" : "(PNG/JPG)"}</label>
          <input
            className="inp"
            type="url"
            placeholder="https://…/artwork.png"
            value={printUrl}
            onChange={(e) => setPrintUrl(e.target.value)}
          />
        </div>}
        {artworkError && <p role="alert" className="err-text">{artworkError}</p>}
        {editing?.printLayout ? (
          <PersonalizationSettings mode={personalization} ink={inkQuote?.ink ?? editing.ink}
            onChange={(mode) => {
              if (editing.ink && mode !== "OFF" && printUrl.trim()) {
                toast("Clear the fixed artwork URL before switching to customer designs.");
                return;
              }
              if (mode === "OFF") setInkQuote(null);
              setPersonalization(mode);
            }} layout={editing.printLayout}
            uploadsEnabled={editing.uploadsEnabled} hasDefault={!!printUrl.trim()} name={editing.name} saving={saving || checkingInk} />
        ) : null}
        {editing?.ink && personalization !== "OFF" && editing.variants === 1 && editing.vendorSkus.length === 1 &&
          editing.statuses.length === 1 && editing.statuses[0] === "DRAFT" && (
          <div className="fld">
            <strong>{editing.vendorSkus[0].replace("::", " / ")}</strong>
            {inkQuote ? <>
              <p className="sub">Save to apply {inkQuote.ink} ink and {money(inkQuote.total)} estimated supplier cost
                {" "}({inkQuote.mode} quote). Selling price stays {money(editing.minPrice ?? 0)}.
                {" "}Estimated free-shipping margin {money((editing.minPrice ?? 0) - inkQuote.total)}.</p>
              <button type="button" className="btn btn-secondary btn-sm" disabled={saving} onClick={() => setInkQuote(null)}>
                Keep {editing.ink} ink
              </button>
            </> : <button type="button" className="btn btn-secondary btn-sm" disabled={saving || checkingInk} onClick={checkInk}>
              {checkingInk ? "Checking price…" : `Quote ${editing.ink === "black" ? "white" : "black"} ink`}
            </button>}
          </div>
        )}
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
