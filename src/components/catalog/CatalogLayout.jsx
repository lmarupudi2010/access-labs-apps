import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SlidersHorizontal, ChevronRight, X, Search, WifiOff } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { hasText } from "@/lib/homeUtils";
import FilterSidebar, { PRICE_BANDS } from "@/components/catalog/FilterSidebar";
import SortDropdown from "@/components/catalog/SortDropdown";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { forgetCached, loadOnce } from "@/lib/visitCache";

const PAGE_SIZE = 12;

function valueOptions(f, records) {
  // A filter that knows its own real values (canonical themes, grouped age bands)
  // supplies them, so free-text junk in a record is never offered as a facet.
  if (Array.isArray(f.options)) return f.options.slice();
  if (typeof f.optionsFrom === "function") return f.optionsFrom(records) || [];
  const tokens = [];
  for (const r of records) {
    const raw = f.accessor(r);
    if (f.splitOn) {
      for (const t of String(raw || "").split(f.splitOn)) {
        const s = t.trim();
        if (hasText(s)) tokens.push(s);
      }
    } else if (hasText(raw)) {
      tokens.push(raw);
    }
  }
  return Array.from(new Set(tokens)).sort();
}

function valueMatches(f, item, sel) {
  const raw = f.accessor(item);
  if (f.splitOn) {
    const tokens = String(raw || "").split(f.splitOn).map((s) => s.trim());
    return sel.some((v) => tokens.includes(v));
  }
  return sel.includes(raw);
}

export default function CatalogLayout({
  entityName,
  title,
  sectionLabel,
  valueFilters = [],
  priceAccessor,
  freeAccessor,
  nameAccessor,
  defaultSort,
  renderCard,
  searchFields,
  showPrice = true,
  priceBandsConfig = PRICE_BANDS,
  topSlot,
  headerSlot,
  listFooter,
  describeCount,
}) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedValues, setSelectedValues] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const init = {};
    for (const f of valueFilters) {
      const v = params.get(f.key);
      if (v) init[f.key] = [v];
    }
    return init;
  });
  const [priceBands, setPriceBands] = useState([]);
  const [sort, setSort] = useState("default");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(
    () => new URLSearchParams(window.location.search).get("q") || ""
  );
  const [params] = useSearchParams();
  const searchKey = params.toString();
  const filtersRef = useRef(valueFilters);
  filtersRef.current = valueFilters;
  // A category link (?category=Bundles) has to apply when the reader arrives
  // and when they switch chips, not only on the first mount.
  useEffect(() => {
    const current = new URLSearchParams(searchKey);
    const init = {};
    for (const f of filtersRef.current) {
      const values = current.getAll(f.key);
      if (values.length) init[f.key] = values;
    }
    setSelectedValues(init);
    setVisible(PAGE_SIZE);
  }, [searchKey]);
  const { offline } = useOnlineStatus();
  const [loadFailed, setLoadFailed] = useState(false);
  // Bumped by "Try again": re-runs the one query below.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    // A failed request is retried before the page admits it could not load: with
    // the catalogue's own sort order, then as the plainest query there is (which
    // still fills the list if only the sort was rejected), each attempt itself
    // retried with a growing wait on a 429. The list is then reused for the rest
    // of the visit, so coming back to this catalogue asks the server nothing.
    // An empty result and a failed request are different things, and the page
    // now says which one happened instead of showing "0 available" for both.
    const fetchCatalog = async () => {
      const loaded = [];
      let cursor = null;
      try {
        do {
          const page = await base44.entities[entityName].filter(
            { isPublished: true },
            { sort: "sortOrder", limit: 200, ...(cursor ? { cursor } : {}) }
          );
          const pageRows = Array.isArray(page) ? page : page?.items || [];
          loaded.push(...pageRows);
          cursor = !Array.isArray(page) && page?.has_more ? page.next_cursor : null;
        } while (cursor);
        if (loaded.length) return loaded;
      } catch {
        // The paged query is newer than some catalogues. The single query below
        // still fills the list.
      }
      return base44.entities[entityName]
        .filter({ isPublished: true }, "sortOrder", 500)
        .catch(() => base44.entities[entityName].filter({ isPublished: true }));
    };
    loadOnce(`catalog:${entityName}`, fetchCatalog)
      .then((rows) => {
        if (cancelled) return;
        setRecords(Array.isArray(rows) ? rows : rows?.items || []);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setRecords([]);
        setLoading(false);
        setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [entityName, reloadKey]);

  const filtersWithOptions = useMemo(
    () =>
      valueFilters.map((f) => {
        const options = valueOptions(f, records);
        return {
          ...f,
          // An option that matches nothing in the catalogue is not offered.
          options: f.match ? options.filter((v) => records.some((r) => f.match(r, v))) : options,
          // Options listed in full but not on the shelf yet are shown as coming soon.
          disabled: typeof f.disabledWhen === "function" ? f.disabledWhen(records) || [] : [],
        };
      }),
    [valueFilters, records]
  );

  const hasActiveFilters =
    priceBands.length > 0 ||
    Object.values(selectedValues).some((arr) => arr.length > 0) ||
    (searchQuery.trim() !== "" && !!searchFields);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = records.filter((item) => {
      if (q && searchFields) {
        const fields = searchFields(item) || [];
        if (!fields.some((f) => hasText(f) && String(f).toLowerCase().includes(q))) return false;
      }
      if (priceBands.length > 0) {
        const p = priceAccessor(item);
        const free = freeAccessor(item);
        const matched = priceBands.some((id) => {
          const b = priceBandsConfig.find((c) => c.id === id);
          return b ? b.match(p, free) : false;
        });
        if (!matched) return false;
      }
      for (const f of valueFilters) {
        const sel = selectedValues[f.key] || [];
        if (sel.length === 0) continue;
        const matched = f.match ? sel.some((v) => f.match(item, v)) : valueMatches(f, item, sel);
        if (!matched) return false;
      }
      return true;
    });
    const sorted = [...list];
    switch (sort) {
      case "az":
        sorted.sort((a, b) => (nameAccessor(a) || "").localeCompare(nameAccessor(b) || ""));
        break;
      case "za":
        sorted.sort((a, b) => (nameAccessor(b) || "").localeCompare(nameAccessor(a) || ""));
        break;
      case "price-asc":
        sorted.sort((a, b) => (priceAccessor(a) ?? Infinity) - (priceAccessor(b) ?? Infinity));
        break;
      case "price-desc":
        sorted.sort((a, b) => (priceAccessor(b) ?? -Infinity) - (priceAccessor(a) ?? -Infinity));
        break;
      default:
        if (defaultSort) sorted.sort(defaultSort);
        break;
    }
    return sorted;
  }, [records, priceBands, selectedValues, sort, searchQuery, searchFields, priceAccessor, freeAccessor, nameAccessor, valueFilters, defaultSort]);

  const shown = filtered.slice(0, visible);
  const itemNoun = sectionLabel.toLowerCase();

  const toggleValue = (key, value) => {
    setSelectedValues((prev) => {
      const arr = prev[key] || [];
      return { ...prev, [key]: arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value] };
    });
    setVisible(PAGE_SIZE);
  };
  const toggleBand = (id) => {
    setPriceBands((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]));
    setVisible(PAGE_SIZE);
  };
  const clearAll = () => {
    setSelectedValues({});
    setPriceBands([]);
    setSearchQuery("");
    setVisible(PAGE_SIZE);
  };

  const sidebar = (onClose) => (
    <FilterSidebar
      valueFilters={filtersWithOptions}
      selectedValues={selectedValues}
      onToggleValue={toggleValue}
      priceBands={priceBands}
      onToggleBand={toggleBand}
      onClearAll={clearAll}
      hasActive={hasActiveFilters}
      showPrice={showPrice}
      bandOptions={priceBandsConfig}
    />
  );

  return (
    <div className="container-pad mx-auto max-w-pad py-10">
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
        <Link to="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-foreground font-medium">{sectionLabel}</span>
      </nav>

      <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">{title}</h1>
      {/* A count is only ever printed from records that really arrived: a failed
          request says nothing rather than "0 available". */}
      <p className="mt-2 text-muted-foreground">
        {loading
          ? "Loading."
          : loadFailed
            ? "This didn't load. Try again."
            : describeCount
              ? describeCount(records)
              : `${records.length} ${records.length === 1 ? itemNoun.replace(/s$/, "") : itemNoun} available`}
      </p>

      {typeof headerSlot === "function" &&
        headerSlot({ selectedValues, records, filtered, loading, hasActiveFilters, onToggleValue: toggleValue })}

      <div className="mt-8 grid lg:grid-cols-[260px_1fr] gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-2xl border border-border bg-card p-6 soft-shadow">
            {sidebar()}
          </div>
        </aside>

        <div>
          {typeof topSlot === "function" &&
            topSlot({ selectedValues, priceBands, records, filtered, hasActiveFilters, onToggleValue: toggleValue })}
          {searchFields && (
            <div className="relative mb-6">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisible(PAGE_SIZE);
                }}
                placeholder="Search by title or category."
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          )}
          <div className="flex items-center justify-between gap-3 mb-6">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold"
            >
              <SlidersHorizontal className="w-4 h-4" /> Filters
              {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-accent" />}
            </button>
            <p className="text-sm text-muted-foreground hidden sm:block">
              {loading ? "" : `Showing ${shown.length} of ${filtered.length} ${itemNoun}`}
            </p>
            <SortDropdown
              value={sort}
              onChange={(v) => {
                setSort(v);
                setVisible(PAGE_SIZE);
              }}
            />
          </div>

          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-72 rounded-2xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : loadFailed && offline ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-muted text-muted-foreground mb-4">
                <WifiOff className="w-7 h-7" strokeWidth={1.5} />
              </div>
              <p className="text-foreground font-bold text-lg">You&rsquo;re offline</p>
              <p className="mt-1 text-muted-foreground max-w-sm mx-auto">
                We can&rsquo;t reach the {sectionLabel.toLowerCase()} right now. Downloaded books still work - find them in your Library.
              </p>
              <Link
                to="/library"
                className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                Go to Library
              </Link>
            </div>
          ) : loadFailed ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
              <p className="text-foreground font-bold text-lg">This didn&rsquo;t load. Try again.</p>
              <p className="mt-1 text-muted-foreground">
                The {itemNoun} could not be reached just now. Nothing has been removed.
              </p>
              <button
                onClick={() => {
                  forgetCached(`catalog:${entityName}`);
                  setReloadKey((k) => k + 1);
                }}
                className="mt-5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                Try again
              </button>
            </div>
          ) : shown.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
              <p className="text-muted-foreground mb-4">
                {hasActiveFilters
                  ? `No ${itemNoun} match your filters.`
                  : `No ${itemNoun} are listed here yet.`}
              </p>
              {hasActiveFilters ? (
                <button
                  onClick={clearAll}
                  className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                >
                  Clear All Filters
                </button>
              ) : (
                <button
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="px-5 py-2.5 rounded-xl bg-card border border-border font-semibold hover:border-primary transition-colors"
                >
                  Refresh
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {shown.map((item) => (
                  <div key={item.id} className="h-full">{renderCard(item)}</div>
                ))}
              </div>
              {typeof listFooter === "function" && listFooter(shown)}
              {visible < filtered.length && (
                <div className="mt-10 text-center">
                  <button
                    onClick={() => setVisible((v) => v + PAGE_SIZE)}
                    className="px-6 py-3 rounded-xl bg-card border border-border font-semibold hover:border-primary transition-colors"
                  >
                    Load More
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative ml-auto w-80 max-w-[85vw] bg-background h-full p-6 overflow-y-auto soft-shadow-lg">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-lg">Filters</h3>
              <button
                onClick={() => setDrawerOpen(false)}
                className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebar()}
            <button
              onClick={() => setDrawerOpen(false)}
              className="mt-8 w-full px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold"
            >
              Show results
            </button>
          </div>
        </div>
      )}
    </div>
  );
}