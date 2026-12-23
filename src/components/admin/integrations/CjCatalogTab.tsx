"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import cjService from "@/services/admin/cj.service";
import publicCategoryService from "@/services/public/category.service";
import { getApiErrorMessage } from "@/lib/apiError";
import type { CategoryTreeNode } from "@/types/api/category.types";
import type { ProductStatus } from "@/types/api/common.types";
import type { CjCatalog, CjCategories, CjProductDetail, CjShipOption } from "@/types/api/cj.types";
import { Drawer, Icon, PRODUCT_STATUS_LABEL, Pager, Thumb, money, toast, useDebounced } from "@/components/admin/ui";

const STATUSES: ProductStatus[] = ["DRAFT", "ACTIVE", "INACTIVE"];
const MAX_VARIANTS = 100;

/** Browse CJ products that have US stock. Every page costs CJ API points, so nothing is loaded ahead. */
export default function CjCatalogTab({ onImported }: { onImported: () => void }) {
  const [cats, setCats] = useState<CjCategories | null>(null);
  const [target, setTarget] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [verified, setVerified] = useState(false);
  const [page, setPage] = useState(0);
  const [data, setData] = useState<CjCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const filters = useMemo(
    () => ({
      search: search.trim() || undefined,
      target: target || undefined,
      categoryId: categoryId || undefined,
      minPrice: /^\d+(\.\d+)?$/.test(minPrice) ? minPrice : undefined,
      maxPrice: /^\d+(\.\d+)?$/.test(maxPrice) ? maxPrice : undefined,
      verified: verified ? ("true" as const) : undefined,
      page: page + 1,
    }),
    [search, target, categoryId, minPrice, maxPrice, verified, page],
  );
  const q = useDebounced(filters, 600);
  /** Any filter change goes back to the first page. */
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(0);
  };

  useEffect(() => {
    cjService
      .categories()
      .then((r) => setCats(r.data.data))
      .catch(() => setCats({ targets: [], categories: [] }));
  }, []);

  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    cjService
      .catalog(q)
      .then((r) => live && setData(r.data.data))
      .catch((err) => live && setError(getApiErrorMessage(err, "Couldn't load the CJ catalog")));
    return () => {
      live = false;
    };
  }, [q, reload]);

  const categories = cats?.categories.filter((c) => !target || c.targets.includes(target)) ?? [];
  return (
    <>
      <div className="toolbar">
        <div className="seg" role="group" aria-label="Department" style={{ flexWrap: "wrap" }}>
          {[{ id: "", label: "All" }, ...(cats?.targets ?? [])].map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={target === t.id}
              onClick={() => {
                change(setTarget)(t.id);
                setCategoryId("");
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="toolbar">
        <label className="search">
          <Icon name="search" />
          <span className="sr-only">Search CJ products</span>
          <input value={search} onChange={(e) => change(setSearch)(e.target.value)} placeholder="Search CJ products with US stock" />
        </label>
        <select className="sel" aria-label="CJ category" value={categoryId} onChange={(e) => change(setCategoryId)(e.target.value)} style={{ maxWidth: 320 }}>
          <option value="">{cats ? "Any CJ category" : "Loading categories…"}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.path}</option>
          ))}
        </select>
        <input className="inp" style={{ width: 90 }} inputMode="decimal" aria-label="Lowest CJ price" placeholder="Min $" value={minPrice} onChange={(e) => change(setMinPrice)(e.target.value)} />
        <input className="inp" style={{ width: 90 }} inputMode="decimal" aria-label="Highest CJ price" placeholder="Max $" value={maxPrice} onChange={(e) => change(setMaxPrice)(e.target.value)} />
        <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" className="chk" checked={verified} onChange={(e) => change(setVerified)(e.target.checked)} />
          CJ-verified stock
        </label>
      </div>
      <div className="twrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>CJ category</th>
              <th className="num">CJ price</th>
              <th className="num">Stock</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {error ? (
              <tr className="empty-row"><td colSpan={6}><span className="err-text">{error}</span></td></tr>
            ) : !data ? (
              <tr className="loading-row"><td colSpan={6}>Loading CJ products…</td></tr>
            ) : !data.products.length ? (
              <tr className="empty-row"><td colSpan={6}>No CJ products with US stock match.</td></tr>
            ) : (
              data.products.map((p) => (
                <tr key={p.id} className="click" tabIndex={0} onClick={() => setOpen(p.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(p.id)}>
                  <td>
                    <div className="pcell">
                      <Thumb src={p.imageUrl} />
                      <div>
                        <strong>{p.name}</strong>
                        <span className="sub trunc">{p.sku}</span>
                      </div>
                    </div>
                  </td>
                  <td className="sub">{p.category ?? "—"}</td>
                  <td className="num">{!p.price ? "—" : Number.isFinite(Number(p.price)) ? money(Number(p.price)) : `$${p.price}`}</td>
                  <td className="num">{p.inventory?.toLocaleString() ?? "—"}</td>
                  <td>
                    {!p.importedParentId ? (
                      <span className="pill p-grey">Not imported</span>
                    ) : p.live ? (
                      <span className="pill p-ok">In catalog · live</span>
                    ) : (
                      <span className="pill p-warn">In catalog · not live</span>
                    )}
                  </td>
                  <td>
                    <button className="btn btn-sm btn-secondary" onClick={(e) => { e.stopPropagation(); setOpen(p.id); }}>
                      {p.importedParentId ? "View" : "Import"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="tfoot">
        <span>
          {data ? `${data.total.toLocaleString()} product${data.total === 1 ? "" : "s"} with US stock` : ""}
        </span>
        <Pager page={page} pages={data?.pages ?? 0} onPage={setPage} />
      </div>
      <ImportDrawer
        productId={open}
        sections={cats?.targets.find((t) => t.id === target)?.sections ?? []}
        onClose={() => setOpen(null)}
        onImported={() => {
          setOpen(null);
          setReload((n) => n + 1);
          onImported();
        }}
      />
    </>
  );
}

function ImportDrawer({ productId, sections, onClose, onImported }: { productId: string | null; sections: string[]; onClose: () => void; onImported: () => void }) {
  const [p, setP] = useState<CjProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tree, setTree] = useState<CategoryTreeNode[]>([]);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [markup, setMarkup] = useState("50");
  const [includeShipping, setIncludeShipping] = useState(false);
  const [status, setStatus] = useState<ProductStatus>("DRAFT");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [quote, setQuote] = useState<{ zip: string; options: CjShipOption[] } | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    publicCategoryService
      .getTree()
      .then((r) => setTree(r.data.data ?? []))
      .catch(() => setTree([]));
  }, []);

  useEffect(() => {
    if (productId === null) return;
    let live = true;
    setP(null);
    setError(null);
    setFormError(null);
    setQuote(null);
    setQuoteError(null);
    setBrand("");
    cjService
      .product(productId)
      .then(async (r) => {
        if (!live) return;
        const d = r.data.data!;
        setP(d);
        setName(d.name);
        const stocked = d.variants.filter((v) => v.available > 0);
        setSelected(new Set(stocked.slice(0, MAX_VARIANTS).map((v) => v.vid)));
        if (!stocked.length || d.importedParentId) return;
        // The import uses the heaviest variant's quote too.
        const heaviest = stocked.reduce((a, b) => ((b.weight ?? 0) > (a.weight ?? 0) ? b : a));
        try {
          const res = await cjService.quote(productId, { vid: heaviest.vid, quantity: 1 });
          if (live) setQuote(res.data.data);
        } catch (err) {
          if (live) setQuoteError(getApiErrorMessage(err, "Couldn't get a shipping quote"));
        }
      })
      .catch((err) => live && setError(getApiErrorMessage(err, "Couldn't load this CJ product")));
    return () => {
      live = false;
    };
  }, [productId]);

  // Suggest the subcategory that fits the department being browsed.
  useEffect(() => {
    const all = tree.flatMap((c) => c.subcategories ?? []);
    setSubcategoryId(sections.map((slug) => all.find((s) => s.slug === slug)?.id).find(Boolean) ?? "");
  }, [tree, sections, productId]);

  const markupNum = markup.trim() === "" ? NaN : Number(markup);
  const shipping = quote?.options[0]?.price ?? null;
  const figures = (cost: number | null) => {
    if (cost === null || !(markupNum >= 0)) return null;
    const price = Math.round((cost * (1 + markupNum / 100) + (includeShipping ? (shipping ?? 0) : 0)) * 100) / 100;
    return { price, margin: shipping === null ? null : price - cost - shipping };
  };
  const stocked = p?.variants.filter((v) => v.available > 0) ?? [];
  const soldOut = p?.variants.filter((v) => v.available <= 0) ?? [];
  const toggle = (vid: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(vid);
      else n.delete(vid);
      return n;
    });

  const save = async () => {
    if (!p) return;
    if (!subcategoryId) return setFormError("Choose a subcategory for the product.");
    if (!(markupNum >= 0)) return setFormError("Enter a markup of 0% or more.");
    if (!selected.size) return setFormError("Select at least one variant with US stock.");
    if (selected.size > MAX_VARIANTS) return setFormError(`Select at most ${MAX_VARIANTS} variants.`);
    setFormError(null);
    setBusy(true);
    try {
      const r = await cjService.importProduct(p.id, {
        subcategoryId,
        markupPercent: markupNum,
        includeShipping,
        status,
        vids: Array.from(selected),
        name: name.trim() || undefined,
        brand: brand.trim() || undefined,
      });
      toast(`${r.data.data!.name} imported with ${r.data.data!.variants} variants`);
      onImported();
    } catch (err) {
      setFormError(getApiErrorMessage(err, "Couldn't import this product"));
    } finally {
      setBusy(false);
    }
  };

  const imported = !!p?.importedParentId;
  return (
    <Drawer
      open={productId !== null}
      onClose={onClose}
      title={p?.name ?? "CJ product"}
      sub={p ? `${p.sku} · ${stocked.length} of ${p.variants.length} variants in US stock` : null}
      foot={
        imported ? (
          <>
            <button className="btn btn-secondary" onClick={onClose}>Close</button>
            <Link className="btn btn-primary" href="/admin/products">Open Products</Link>
          </>
        ) : (
          <>
            <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={busy || !p || !p.onSale || !stocked.length}>
              {busy ? "Importing…" : `Import ${selected.size} variant${selected.size === 1 ? "" : "s"}`}
            </button>
          </>
        )
      }
    >
      {error ? (
        <span className="err-text">{error}</span>
      ) : !p ? (
        <p className="sub">Loading from CJ…</p>
      ) : (
        <>
          <div className="d-sec">
            <div className="imgs" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {p.images.slice(0, 5).map((u) => <Thumb key={u} src={u} />)}
            </div>
          </div>
          {p.description ? (
            <details className="d-sec">
              <summary className="link">CJ description</summary>
              <p className="sub" style={{ whiteSpace: "pre-line" }}>{p.description}</p>
            </details>
          ) : null}
          {!p.onSale ? <div className="note warn">CJ no longer sells this product.</div> : null}
          {!p.stockChecked ? <div className="note warn">CJ didn&apos;t report stock per variant, so it can&apos;t be imported now.</div> : null}
          {imported ? (
            <div className="note">This product is already in the catalog.</div>
          ) : (
            <div className="d-sec">
              <h3>Add to catalog</h3>
              <div className="form">
                <div className="row2">
                  <div className="fld">
                    <label htmlFor="cj-name">Product name</label>
                    <input className="inp" id="cj-name" maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="fld">
                    <label htmlFor="cj-brand">Brand (optional)</label>
                    <input className="inp" id="cj-brand" maxLength={100} value={brand} onChange={(e) => setBrand(e.target.value)} />
                  </div>
                </div>
                <div className="row2">
                  <div className="fld">
                    <label htmlFor="cj-sub">Our subcategory <span className="req">*</span></label>
                    <select className="sel inp" id="cj-sub" value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)}>
                      <option value="">Choose…</option>
                      {tree.map((c) => (
                        <optgroup key={c.id} label={c.name}>
                          {(c.subcategories ?? []).map((s) => <option key={s.id} value={s.id}>{c.name} › {s.name}</option>)}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div className="fld">
                    <label htmlFor="cj-status">Status</label>
                    <select className="sel inp" id="cj-status" value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)}>
                      {STATUSES.map((s) => <option key={s} value={s}>{PRODUCT_STATUS_LABEL[s]}</option>)}
                    </select>
                    <span className="hint">Draft keeps it off the storefront until you review it.</span>
                  </div>
                </div>
                <div className="row2">
                  <div className="fld">
                    <label htmlFor="cj-markup">Markup on CJ&apos;s price (%)</label>
                    <input className="inp" id="cj-markup" inputMode="decimal" value={markup} onChange={(e) => setMarkup(e.target.value)} />
                  </div>
                  <div className="fld">
                    <span style={{ fontWeight: 600, fontSize: 13 }}>CJ shipping</span>
                    <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 400 }}>
                      <input type="checkbox" className="chk" checked={includeShipping} onChange={(e) => setIncludeShipping(e.target.checked)} />
                      Add it to our price
                    </label>
                    <span className="hint">
                      {quoteError ? (
                        <span className="err-text">{quoteError}</span>
                      ) : !quote ? (
                        stocked.length ? "Getting a quote…" : "—"
                      ) : quote.options.length ? (
                        `${money(quote.options[0].price)} with ${quote.options[0].name}${quote.options[0].days ? `, ${quote.options[0].days} days` : ""}, to ${quote.zip}`
                      ) : (
                        <span className="err-text">CJ offers no shipping from its US warehouses to {quote.zip}.</span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div className="d-sec">
            <h3>Variants ({p.variants.length})</h3>
            <div className="twrap">
              <table style={{ minWidth: 0 }}>
                <thead>
                  <tr>
                    {!imported ? (
                      <th>
                        <input
                          type="checkbox"
                          className="chk"
                          aria-label="Select all variants in US stock"
                          checked={stocked.length > 0 && stocked.every((v) => selected.has(v.vid))}
                          onChange={(e) => setSelected(new Set(e.target.checked ? stocked.slice(0, MAX_VARIANTS).map((v) => v.vid) : []))}
                        />
                      </th>
                    ) : null}
                    <th>Variant</th>
                    <th className="num">US stock</th>
                    <th className="num">CJ price</th>
                    {!imported ? <th className="num">Our price</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {[...stocked, ...soldOut].map((v) => {
                    const f = figures(v.cost);
                    return (
                      <tr key={v.vid}>
                        {!imported ? (
                          <td>
                            <input type="checkbox" className="chk" aria-label={`Select ${v.name}`} disabled={v.available <= 0} checked={selected.has(v.vid)} onChange={(e) => toggle(v.vid, e.target.checked)} />
                          </td>
                        ) : null}
                        <td style={{ whiteSpace: "normal" }}>
                          <div className="pcell" style={{ minWidth: 0 }}>
                            <Thumb src={v.imageUrl} />
                            <span title={v.ourSku}>{v.name}</span>
                          </div>
                        </td>
                        <td className="num" title={v.usStock ? `${v.usStock.cj} at CJ, ${v.usStock.total} with suppliers` : undefined}>
                          {v.usStock ? v.available.toLocaleString() : "?"}
                        </td>
                        <td className="num">{v.cost !== null ? money(v.cost) : "—"}</td>
                        {!imported ? (
                          <td className="num">
                            {f ? money(f.price) : "—"}
                            {f?.margin != null ? (
                              <div className={f.margin < 0 ? "sub err-text" : "sub"} title="Our price less CJ's price and shipping, when the customer's own shipping is free">
                                {f.margin < 0 ? `${money(-f.margin)} loss` : `${money(f.margin)} left`}
                              </div>
                            ) : null}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          {formError ? <p className="err-text" role="alert">{formError}</p> : null}
        </>
      )}
    </Drawer>
  );
}
