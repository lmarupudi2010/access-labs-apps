import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ChevronRight, ArrowLeft, FileText, Check } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { isActivityPackProduct, isFreeProduct, productMeta } from "@/lib/digitalProducts";
import { includedLabel } from "@/lib/downloadMessages";
import { recordHasFile, useDownloadableIds, useFileForViewing } from "@/lib/protectedDownloads";
import DigitalPriceChip from "@/components/catalog/DigitalPriceChip";
import DigitalProductActions from "@/components/catalog/DigitalProductActions";
import BundleColoringBooks from "@/components/catalog/BundleColoringBooks";
import ProductPagePreviews from "@/components/catalog/ProductPagePreviews";
import PackColorCanvas from "@/components/catalog/PackColorCanvas";
import YouMayAlsoLike from "@/components/catalog/YouMayAlsoLike";
import ReviewSection from "@/components/reviews/ReviewSection";
import { applySeo, productJsonLd } from "@/lib/seo";
import useCollectionWasPrice from "@/hooks/useCollectionWasPrice";
import PdfPageBatch from "@/components/printables/PdfPageBatch";

const LICENSE_LINE =
  "For personal, family and single-classroom use. Please don\u2019t resell or share the files.";

// A single digital product: preview gallery, price, what's inside, the buy /
// download controls and related products.
export default function DigitalProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [product, setProduct] = useState(null);
  const [status, setStatus] = useState("loading");
  const [activeImage, setActiveImage] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const downloadableIds = useDownloadableIds("digital");
  const viewing = useFileForViewing("digital", product?.id, previewOpen);
  const hasFile = recordHasFile("digital", product, downloadableIds);
  // A Book Collection's "was" price is the sum of the stories it holds, read
  // from their own prices; null means it cannot be worked out, so no saving is
  // claimed. Undefined (any other product) keeps the record's stored figure.
  const collectionWasUsd = useCollectionWasPrice(product);



  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      setPreviewOpen(false);
      try {
        const found = await base44.entities.DigitalProduct.get(id);
        if (cancelled) return;
        // The Parent Guides Collection is withdrawn: the guides are free to read,
        // so its address leads to the guides rather than to a dead product page.
        const isGuidesCollection =
          String(found?.title || "").trim().toLowerCase() === "the parent guides collection";
        if (found && !found.isPublished && isGuidesCollection) {
          navigate("/guides", { replace: true });
          return;
        }
        if (!found || !found.isPublished) {
          setStatus("notfound");
          return;
        }
        const gallery = found.preview_images || [];
        setProduct(found);
        setActiveImage(found.imageUrl || gallery[0] || null);
        setStatus("found");
        applySeo({
          title: `${found.title} \u2014 ${found.category || "digital download"}`,
          description: found.description || `${found.title}, a ${(found.category || "digital download").toLowerCase()} from Access Labs Apps.`,
          image: found.imageUrl,
          path: `/catalog/digital/${found.id}`,
          jsonLd: productJsonLd(found),
        });
      } catch {
        if (!cancelled) setStatus("notfound");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  if (settingLoading || status === "loading") return <PageLoader />;

  const previews = (product?.preview_images || []).slice(0, 4);
  const pagePreviews = product?.page_previews || [];
  const highlights = product?.highlights || [];
  const meta = productMeta(product || {});
  // The complete collection is the series bundle that unlocks every volume —
  // it is the one that carries the coloring books too.
  // A printable coloring pack: its pages are pictures to color, so a scan of its
  // QR can color them on the screen here.
  const isColoringPack =
    /coloring/i.test(`${product?.category || ""} ${product?.title || ""}`) &&
    (product?.page_previews || []).length > 0;
  const isCompleteCollection =
    product?.category === "Book Collection" &&
    !!product?.series_slug &&
    (product?.unlock_volumes || []).length === 0;

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link
            to={product && isActivityPackProduct(product) ? "/activity-packs" : "/catalog/digital"}
            className="hover:text-primary"
          >
            {product && isActivityPackProduct(product) ? "Activity Packs" : "Digital Products"}
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{product?.title}</span>
        </nav>

        {status === "notfound" || !product ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Product not found</h1>
            <p className="mt-3 text-muted-foreground">
              Looking for the Parent Guides Collection? All our parent guides are free —{" "}
              <Link to="/guides" className="text-primary underline underline-offset-2">
                read them here
              </Link>
              .
            </p>
            <Link to="/catalog/digital" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to digital products
            </Link>
          </div>
        ) : (
          <>
            <div className="grid md:grid-cols-2 gap-8">
              <div>
                <div className="rounded-2xl overflow-hidden bg-muted soft-shadow aspect-[3/4] max-h-[36rem]">
                  {activeImage ? (
                    <Image
                      src={activeImage}
                      alt={`${product.title} preview`}
                      className="w-full h-full object-contain"
                      fittingType="fit"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                      <FileText className="w-12 h-12" strokeWidth={1.5} />
                    </div>
                  )}
                </div>
                {previews.length > 0 && (
                  <div className="mt-4 grid grid-cols-4 gap-3">
                    {previews.map((src, i) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setActiveImage(src)}
                        aria-label="Show this preview"
                        className={`rounded-xl overflow-hidden h-20 bg-muted border-2 transition-colors ${
                          activeImage === src ? "border-primary" : "border-transparent hover:border-primary/40"
                        }`}
                      >
                        <Image
                          src={src}
                          alt={`${product.title} — preview page ${i + 1}`}
                          className="w-full h-full object-contain"
                          fittingType="fit"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                {hasText(product.badge) && (
                  <span className="inline-block px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-bold">
                    {product.badge}
                  </span>
                )}
                <h1 className="mt-3 font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight">
                  {product.title}
                </h1>
                {hasText(product.catalogNumber || product.catalog_number) && (
                  <p className="mt-2 text-xs font-semibold tracking-wide text-muted-foreground">
                    {product.catalogCategory || product.catalog_category || "Digital Prints"} · {product.catalogNumber || product.catalog_number}
                  </p>
                )}
                <div className="mt-4">
                  {isFreeProduct(product) ? (
                    <span className="text-3xl font-extrabold text-primary">{includedLabel(product)}</span>
                  ) : (
                    <DigitalPriceChip product={product} size="lg" compareUsd={collectionWasUsd} />
                  )}
                </div>
                {meta.length > 0 && (
                  <p className="mt-3 text-sm text-muted-foreground">{meta.join(" · ")}</p>
                )}
                <div className="mt-6">
                  <DigitalProductActions product={product} inviteAfterDownload />
                </div>
                {/* A printable coloring pack's printed QR opens this page: the
                    pack's own pages can be colored here, with Buy above. */}
                {isColoringPack && (
                  <PackColorCanvas product={product} pages={pagePreviews} />
                )}
                {hasFile && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => setPreviewOpen((value) => !value)}
                      aria-expanded={previewOpen}
                      className="inline-flex min-h-11 items-center rounded-xl border border-primary/30 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
                    >
                      {previewOpen ? "Hide preview" : "Open on screen"}
                    </button>
                    {previewOpen && (
                      <div className="mt-4">
                        {viewing.isSample && viewing.url && (
                          <p className="mb-2 text-sm text-muted-foreground">Sample pages</p>
                        )}
                        {!viewing.loading && !viewing.url && (
                          <p className="text-sm text-muted-foreground">Sample pages aren&rsquo;t ready for this file yet.</p>
                        )}
                        <PdfPageBatch url={viewing.url} title={product.title} />
                      </div>
                    )}
                  </div>
                )}
                {downloadableIds && !hasFile &&
                  (product.category === "Book Collection" || product.category === "Bundle") && (
                  <p className="mt-4 text-sm text-muted-foreground">
                    These books open in the online reader. This page lists a download only when the collection includes a file.
                  </p>
                )}
                <p className="mt-5 text-xs text-muted-foreground">{LICENSE_LINE}</p>
                {hasText(product.description) && (
                  <p className="mt-6 text-foreground/80 leading-relaxed whitespace-pre-wrap">
                    {product.description}
                  </p>
                )}
              </div>
            </div>

            {highlights.length > 0 && (
              <section className="mt-12">
                <h2 className="font-display text-2xl font-extrabold text-foreground mb-5">What&rsquo;s inside</h2>
                <ul className="grid sm:grid-cols-2 gap-3">
                  {highlights.slice(0, 4).map((line) => (
                    <li
                      key={line}
                      className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 text-sm text-foreground/80"
                    >
                      <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <ProductPagePreviews pages={pagePreviews} title={product.title} />

            {isCompleteCollection && <BundleColoringBooks />}

            <YouMayAlsoLike currentId={product.id} />

            <ReviewSection targetType="DigitalProduct" targetId={product.id} />

            <div className="mt-10">
              <Link
                to={isActivityPackProduct(product) ? "/activity-packs" : "/catalog/digital"}
                className="inline-flex items-center gap-1.5 text-primary font-semibold"
              >
                <ArrowLeft className="w-4 h-4" />{" "}
                {isActivityPackProduct(product) ? "Back to Activity Packs" : "Back to all digital products"}
              </Link>
            </div>
          </>
        )}
      </article>
    </PageShell>
  );
}