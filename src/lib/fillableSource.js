import { base44 } from "@/api/base44Client";
import { findPrintableForm } from "@/lib/printableFill";

// The two catalogues a fillable sheet can come from.
const SOURCES = [
  { kind: "digital_product", entity: base44.entities.DigitalProduct },
  { kind: "printable", entity: base44.entities.Printable },
];

// Resolve the sheet behind a /fill-printable link. The link carries ?kind=, so
// the right catalogue is looked up first and a catalogue that cannot hold this
// record is never poked. Links without a kind fall back to trying both.
export async function loadFillableSource(id, kind) {
  if (!id) return null;
  const order = kind ? SOURCES.filter((source) => source.kind === kind) : SOURCES;
  for (const source of order) {
    try {
      const record = await source.entity.get(id);
      const form = findPrintableForm(record);
      if (record && record.isPublished && form) return { kind: source.kind, record, form };
    } catch {
      // Not in this catalogue — try the next one.
    }
  }
  return null;
}