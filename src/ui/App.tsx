import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { PixllerClient } from "../core/client";
import { resolveMode, themeToCssVars } from "../core/theme";
import type { Brand } from "../core/types";
import { BrandSheet } from "./BrandSheet";
import { MyCards, Orders } from "./Cards";
import { BrandLogo, Ctx, ErrorState, Icon, Spinner, errorText, useAsync, useUi, type UiContext } from "./common";
import { createTranslator, intlLocale } from "./i18n";

type Tab = "store" | "cards" | "orders";
export interface AppProps { client: PixllerClient; overlay: boolean; screen?: Tab; onClose: () => void }

export function App({ client, overlay, screen = "store", onClose }: AppProps) {
  const [, force] = useState(0);
  useEffect(() => client.subscribe(() => force((n) => n + 1)), [client]);
  const theme = client.theme;
  const cfg = client.config;
  const ctx = useMemo<UiContext>(() => {
    const loc = intlLocale(cfg.locale);
    const nf = new Intl.NumberFormat(loc);
    const mf = new Intl.NumberFormat(loc, { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
    return {
      client, theme, t: createTranslator(cfg.locale, cfg.messages),
      money: (n) => mf.format(n), num: (n) => nf.format(n),
      date: (iso) => new Date(iso).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" }),
    };
    // theme identity changes on every notify, which is the intent
  }, [client, theme, cfg.locale, cfg.messages]);

  const [mode, setMode] = useState(() => resolveMode(theme));
  useEffect(() => {
    setMode(resolveMode(theme));
    if (theme.mode !== "auto" || typeof matchMedia !== "function") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => setMode(mq.matches ? "dark" : "light");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme.mode]);

  return (
    <Ctx.Provider value={ctx}>
      <div className={`px ${overlay ? "px--overlay" : ""}`} data-mode={mode} data-button={theme.components.button} data-card={theme.components.brandCard}
        style={themeToCssVars(theme, mode) as CSSProperties} lang={cfg.locale ?? "en"}>
        <Shell overlay={overlay} initial={screen} onClose={onClose} />
      </div>
    </Ctx.Provider>
  );
}

function Shell({ overlay, initial, onClose }: { overlay: boolean; initial: Tab; onClose: () => void }) {
  const { client, theme, t } = useUi();
  const [tab, setTab] = useState<Tab>(initial);
  const [brand, setBrand] = useState<Brand | null>(null);

  useEffect(() => {
    if (!overlay) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !brand) onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [overlay, brand, onClose]);

  const tabs: [Tab, string][] = [["store", t("store")], ["cards", t("myCards")]];
  if (theme.behavior.showHistory) tabs.push(["orders", t("orders")]);

  return (
    <div className="px-shell" role={overlay ? "dialog" : undefined} aria-modal={overlay || undefined} aria-label={theme.brand.name}>
      <header className="px-top">
        <div className="px-brand">{theme.brand.logoUrl ? <img src={theme.brand.logoUrl} alt={theme.brand.name} /> : <span>{theme.brand.name}</span>}</div>
        <nav className="px-tabs" aria-label={theme.brand.name}>
          {tabs.map(([k, label]) => <button key={k} className={tab === k ? "is-on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>{label}</button>)}
        </nav>
        {overlay && <button className="px-iconbtn px-iconbtn--round" onClick={onClose} aria-label={t("close")}>{Icon.close()}</button>}
      </header>

      {client.isSandboxSimulator && <div className="px-banner">{t("sandboxBanner")} · {t("sandboxNote")}</div>}

      <main className="px-main">
        {tab === "store" && <Catalogue onSelect={setBrand} />}
        {tab === "cards" && <MyCards onBrowse={() => setTab("store")} />}
        {tab === "orders" && <Orders onBrowse={() => setTab("store")} />}
      </main>

      <footer className="px-foot">
        {theme.content.legalLinks.map((l) => <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>)}
        {!theme.content.hideBranding && <span>{t("powered")}</span>}
      </footer>

      {brand && <BrandSheet brand={brand} onClose={() => setBrand(null)} onViewCards={() => { setBrand(null); setTab("cards"); }} />}
    </div>
  );
}

function Catalogue({ onSelect }: { onSelect: (b: Brand) => void }) {
  const { client, theme, t } = useUi();
  const data = useAsync(async () => {
    const [categories, brands] = await Promise.all([client.getCategories(), client.getBrands()]);
    return { categories, brands };
  }, [client]);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState(theme.behavior.defaultSort);

  const categories = useMemo(() => {
    const list = [...(data.data?.categories ?? [])];
    const order = theme.content.categoryOrder;
    return list.sort((a, b) => {
      const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
  }, [data.data, theme.content.categoryOrder]);

  const brands = useMemo(() => {
    const feat = new Set(theme.content.featuredBrandIds);
    const list = (data.data?.brands ?? []).filter((b) => (cat === "all" || b.categoryId === cat) && b.name.toLowerCase().includes(q.trim().toLowerCase()));
    if (sort === "alphabetical") return list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "newest") return list.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    return list.sort((a, b) => Number(feat.has(b.id) || !!b.featured) - Number(feat.has(a.id) || !!a.featured));
  }, [data.data, q, cat, sort, theme.content.featuredBrandIds]);

  if (data.loading) return <Skeleton />;
  if (data.error) return <ErrorState message={`${t("loadFail")} ${errorText(data.error, t)}`} onRetry={data.reload} />;

  return (
    <>
      {theme.content.showHero && !q && cat === "all" && (
        <section className="px-hero" style={theme.content.heroImage ? { backgroundImage: `linear-gradient(90deg,rgba(10,10,25,.78),rgba(10,10,25,.15)),url("${theme.content.heroImage.replace(/"/g, "%22")}")` } : undefined}>
          <span className="px-pill px-pill--glass">{Icon.star()} {theme.brand.name}</span>
          <h1>{theme.content.heroTitle}</h1>
          <p>{theme.content.heroSubtitle}</p>
          <a className="px-btn px-btn--light" href="#px-brands" onClick={(e) => { e.preventDefault(); (e.currentTarget.getRootNode() as ShadowRoot).getElementById?.("px-brands")?.scrollIntoView({ behavior: "smooth" }); }}>{t("exploreHero")} {Icon.arrow()}</a>
        </section>
      )}

      <section id="px-brands" className="px-toolbar">
        <label className="px-search">{Icon.search()}<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} /></label>
        <label className="px-sort"><span>{t("sortBy")}</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="popular">{t("sortPopular")}</option><option value="alphabetical">{t("sortAlpha")}</option><option value="newest">{t("sortNewest")}</option>
          </select>
        </label>
      </section>

      <div className="px-chips" role="tablist" aria-label="Categories">
        <button role="tab" aria-selected={cat === "all"} className={cat === "all" ? "is-on" : ""} onClick={() => setCat("all")}>{t("allBrands")}</button>
        {categories.map((c) => <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? "is-on" : ""} onClick={() => setCat(c.id)}>{c.name}</button>)}
      </div>

      {brands.length === 0 ? <p className="px-state">{t("noMatch")}</p> : (
        <div className="px-grid">
          {brands.map((b) => (
            <button key={b.id} className="px-card" onClick={() => onSelect(b)} aria-label={b.name}>
              <div className="px-card-media"><BrandLogo name={b.name} src={b.logoUrl} size={72} />{b.badge && <span className="px-pill px-pill--corner">{b.badge}</span>}</div>
              <div className="px-card-copy"><strong>{b.name}</strong><span>{b.description}</span></div>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="px-skel px-skel--hero" />
      <div className="px-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="px-skel px-skel--card" />)}</div>
      <div className="px-state"><Spinner size={20} /></div>
    </div>
  );
}
