import { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { COUNTRIES } from "@/config/safetyFillForms";
import { usePreviewCountry } from "@/lib/previewMode";
import { CACHE_KEYS, loadOnce } from "@/lib/visitCache";

// The visitor's country for the Family Safety Printables — detected from the
// browser locale + timezone only (no IP lookup, nothing stored server-side),
// remembered in localStorage, and overridable from the visible selector.
//
// Country records (admin-seeded) are the source of truth for emergency numbers,
// paper size, traffic side, hemisphere, region and default language. Before the
// table is seeded, a small built-in fallback (IN/US/GB + Other) keeps the
// fillable generators working.
//
// ABSOLUTE PRIVACY: nothing the visitor types is ever sent anywhere. This hook
// only reads public reference data and stores the visitor's own country choice in
// their own browser.

const STORAGE_KEY = "safety_country_code";

// Timezone → ISO code, for the no-IP first-visit guess. Covers the common zones;
// anything unmapped falls through to the locale region subtag, then "Other".
const TIMEZONE_TO_COUNTRY = {
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN",
  "America/New_York": "US", "America/Detroit": "US", "America/Chicago": "US",
  "America/Denver": "US", "America/Los_Angeles": "US", "America/Phoenix": "US",
  "America/Anchorage": "US", "Pacific/Honolulu": "US",
  "Europe/London": "GB", "Europe/Belfast": "GB",
  "Europe/Paris": "FR", "Europe/Madrid": "ES", "Europe/Barcelona": "ES",
  "Europe/Berlin": "DE", "Europe/Frankfurt": "DE",
  "Europe/Lisbon": "PT", "Atlantic/Madeira": "PT",
  "America/Sao_Paulo": "US", "America/Bahia": "BR", "America/Manaus": "BR",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/Edmonton": "CA", "America/Halifax": "CA",
  "Asia/Dubai": "AE", "Asia/Riyadh": "SA", "Asia/Qatar": "QA", "Asia/Kuwait": "KW",
  "Africa/Lagos": "NG", "Africa/Cairo": "EG", "Africa/Nairobi": "KE", "Africa/Johannesburg": "ZA",
  "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Australia/Brisbane": "AU",
  "Australia/Perth": "AU", "Australia/Adelaide": "AU",
  "Pacific/Auckland": "NZ",
  "Asia/Shanghai": "CN", "Asia/Hong_Kong": "HK", "Asia/Taipei": "TW",
  "Asia/Singapore": "SG", "Asia/Tokyo": "JP", "Asia/Seoul": "KR",
  "Asia/Karachi": "PK", "Asia/Dhaka": "BD", "Asia/Colombo": "LK", "Asia/Kathmandu": "NP",
  "Asia/Tel_Aviv": "IL", "Asia/Jerusalem": "IL",
  "America/Mexico_City": "MX", "America/Bogota": "CO", "America/Lima": "PE",
  "America/Buenos_Aires": "AR", "America/Santiago": "CL",
  "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE",
  "Europe/Vienna": "AT", "Europe/Zurich": "CH", "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO", "Europe/Copenhagen": "DK", "Europe/Helsinki": "FI",
  "Europe/Warsaw": "PL", "Europe/Athens": "GR", "Europe/Istanbul": "TR",
  "Asia/Bangkok": "TH", "Asia/Jakarta": "ID", "Asia/Manila": "PH",
  "Asia/Kuala_Lumpur": "MY", "Asia/Ho_Chi_Minh": "VN",
};

const FALLBACK_META = {
  IN: { paperSize: "a4", trafficSide: "right", hemisphere: "north", region: "South Asia", defaultLanguage: "English" },
  US: { paperSize: "letter", trafficSide: "right", hemisphere: "north", region: "North America", defaultLanguage: "English" },
  GB: { paperSize: "a4", trafficSide: "left", hemisphere: "north", region: "Europe", defaultLanguage: "English" },
  OTHER: { paperSize: "a4", trafficSide: "right", hemisphere: "north", region: "", defaultLanguage: "English" },
};

function countryNumbers(record) {
  const out = [];
  const push = (key, label, v) => {
    if (v && String(v).trim()) out.push({ key, label, value: String(v).trim() });
  };
  push("emergency_general", "Emergency (general)", record.emergency_general);
  push("emergency_police", "Police", record.emergency_police);
  push("emergency_fire", "Fire", record.emergency_fire);
  push("emergency_ambulance", "Ambulance", record.emergency_ambulance);
  push("child_helpline", "Child helpline", record.child_helpline);
  push("poison_line", "Poison help", record.poison_line);
  return out;
}

function normalizeCountry(record) {
  return {
    code: record.iso_code,
    label: record.name,
    record,
    numbers: countryNumbers(record),
    paperSize: record.paper_size === "Letter" ? "letter" : "a4",
    trafficSide: record.traffic_side || "right",
    hemisphere: record.hemisphere || "north",
    region: record.region || "",
    defaultLanguage: (record.default_languages && record.default_languages[0]) || "English",
  };
}

function normalizeFallback(c) {
  const meta = FALLBACK_META[c.code] || FALLBACK_META.OTHER;
  return { code: c.code, label: c.label, record: null, numbers: c.numbers, ...meta };
}

function detectCode(list) {
  if (typeof window === "undefined") return "OTHER";
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && (stored === "OTHER" || list.some((c) => c.code === stored))) return stored;
  } catch {}
  try {
    const lang = (navigator.language || "").toLowerCase();
    const parts = lang.split("-");
    if (parts[1]) {
      const r = parts[1].toUpperCase();
      if (list.some((c) => c.code === r)) return r;
    }
  } catch {}
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const code = TIMEZONE_TO_COUNTRY[tz];
    if (code && list.some((c) => c.code === code)) return code;
  } catch {}
  return list[0]?.code || "OTHER";
}

export default function useCountryContext() {
  // While an admin previews as a visitor, the previewed country replaces the visitor's own.
  const previewCountry = usePreviewCountry();
  const [records, setRecords] = useState(null);
  const [code, setCodeState] = useState("OTHER");
  // English only: the safety section always reads the English sheets, so no
  // stored preference (or ?lang= link) can switch it.
  const [language] = useState("English");
  // Manual overrides for the "Other" country (not in the seeded table). The
  // visitor types their own numbers and picks paper/traffic side; stored only
  // in this browser.
  const [otherOverrides, setOtherOverridesState] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("safety_other_overrides") || "{}");
    } catch {
      return {};
    }
  });
  const setOtherOverride = (key, value) =>
    setOtherOverridesState((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem("safety_other_overrides", JSON.stringify(next));
      } catch {}
      return next;
    });

  useEffect(() => {
    let cancelled = false;
    // The country table is reference data: fetched once per visit and shared by
    // every safety page, so walking between pages cannot ask for it again.
    loadOnce(CACHE_KEYS.countries, () => base44.entities.Country.filter({}, "name", 200))
      .then((rows) => {
        if (!cancelled) setRecords(rows || []);
      })
      .catch(() => {
        // The built-in IN/US/GB/Other fallback still fills the selector.
        if (!cancelled) setRecords([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const list = useMemo(() => {
    const fallback = COUNTRIES.map(normalizeFallback);
    if (records && records.length) {
      const normalized = records.map(normalizeCountry);
      if (!normalized.some((c) => c.code === "OTHER")) {
        normalized.push(normalizeFallback(COUNTRIES.find((c) => c.code === "OTHER")));
      }
      return normalized;
    }
    return fallback;
  }, [records]);

  useEffect(() => {
    if (list.length) setCodeState(detectCode(list));
  }, [list]);

  const activeCode = previewCountry || code;

  const current = useMemo(() => {
    const base = list.find((c) => c.code === activeCode) || list.find((c) => c.code === "OTHER") || list[0] || null;
    if (!base) return null;
    if (base.code === "OTHER") {
      const nums = [];
      const push = (key, label, val) => {
        if (val && String(val).trim()) nums.push({ key, label, value: String(val).trim() });
      };
      push("emergency_general", "Emergency (general)", otherOverrides.emergency_general);
      push("emergency_police", "Police", otherOverrides.emergency_police);
      push("emergency_fire", "Fire", otherOverrides.emergency_fire);
      push("emergency_ambulance", "Ambulance", otherOverrides.emergency_ambulance);
      push("child_helpline", "Child helpline", otherOverrides.child_helpline);
      push("poison_line", "Poison help", otherOverrides.poison_line);
      return {
        ...base,
        numbers: nums,
        paperSize: otherOverrides.paperSize || base.paperSize,
        trafficSide: otherOverrides.trafficSide || base.trafficSide,
      };
    }
    return base;
  }, [list, activeCode, otherOverrides]);

  const setCode = (c) => {
    setCodeState(c);
    try {
      localStorage.setItem(STORAGE_KEY, c);
    } catch {}
  };
  return {
    loading: records === null,
    countries: list,
    code: activeCode,
    setCode,
    current,
    paperSize: current?.paperSize || "a4",
    trafficSide: current?.trafficSide || "right",
    hemisphere: current?.hemisphere || "north",
    region: current?.region || "",
    defaultLanguage: current?.defaultLanguage || "English",
    emergencyNumbers: current?.numbers || [],
    language,
    otherOverrides,
    setOtherOverride,
  };
}