#!/usr/bin/env node
// Creates the Premium and Unlimited Plans records, and (with --link-existing)
// gives Reader and Family Plus their monthly book caps and upgrade targets.
//
// Dry run by default: prints what it would write and changes nothing.
//
//   BASE44_API_KEY=... node scripts/plan-tiers.mjs --app <app id>            # dry run
//   BASE44_API_KEY=... node scripts/plan-tiers.mjs --app <app id> --apply    # create Premium + Unlimited
//   BASE44_API_KEY=... node scripts/plan-tiers.mjs --app <app id> --apply --link-existing
//
// New records are created with is_active false, so no price list, card or
// checkout shows or sells them until someone switches them on in Base44. The
// script never changes is_active, and never changes a price on a record that
// already exists. Re-running it fills in any cap field an existing Premium or
// Unlimited record is missing (Base44 drops fields its published schema does not
// have yet, so run it again after the Plans schema with the cap fields is live).
//
// --link-existing writes Reader (100 a month, per member, upgrades to Premium)
// and Family Plus (200 a month shared by the family, upgrades to Unlimited,
// offers the one-time top-up). That switches the caps on for real members, so
// it runs only after the code is merged and published, with Rao's OK.

const API = "https://app.base44.com/api/apps";

// Unlimited's yearly price is an assumption: Rao gave only $14.99 a month. It
// follows the other tiers' yearly rule (about 17% off twelve months).
const UNLIMITED_YEARLY_USD = 149.99;

const NEW_TIERS = [
  {
    name: "Premium",
    monthly_usd: 9.99,
    yearly_usd: 99.99,
    monthly_book_limit: 200,
    cap_scope: "user",
    upgradeTo: "Unlimited",
    sortAfter: "Reader",
  },
  {
    name: "Unlimited",
    monthly_usd: 14.99,
    yearly_usd: UNLIMITED_YEARLY_USD,
    monthly_book_limit: null,
    month_topup_usd: 14.99,
    sortAfter: "Family Plus",
  },
];

const EXISTING_CAPS = [
  { name: "Reader", monthly_book_limit: 100, cap_scope: "user", upgradeTo: "Premium" },
  {
    name: "Family Plus",
    monthly_book_limit: 200,
    cap_scope: "family",
    upgradeTo: "Unlimited",
    offers_month_topup: true,
  },
];

// Copied from Reader onto each new tier, so they read like Reader's card.
const READER_FIELDS = ["features", "child_profiles", "printables_access", "trial_days"];
const CAP_FIELDS = ["monthly_book_limit", "cap_scope", "upgrade_to_plan", "offers_month_topup", "month_topup_usd"];

function args(argv) {
  const out = { apply: false, linkExisting: false, app: process.env.BASE44_APP_ID || "" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--apply") out.apply = true;
    else if (argv[i] === "--link-existing") out.linkExisting = true;
    else if (argv[i] === "--app") out.app = argv[++i] || "";
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  return out;
}

function client(app, token) {
  const call = async (method, path, body) => {
    const res = await fetch(`${API}/${app}/entities/Plans${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} Plans${path}: ${res.status} ${text.slice(0, 200)}`);
    return text ? JSON.parse(text) : null;
  };
  return {
    list: async () => {
      const r = await call("GET", "?limit=100");
      return Array.isArray(r) ? r : r?.items || [];
    },
    get: (id) => call("GET", `/${id}`),
    create: (data) => call("POST", "", data),
    update: (id, data) => call("PUT", `/${id}`, data),
  };
}

const byName = (plans, name) =>
  plans.find((p) => String(p.name || "").trim().toLowerCase() === name.toLowerCase()) || null;

const same = (a, b) => (a ?? null) === (b ?? null);

// The fields that differ between a record and what it should hold.
function changes(record, wanted) {
  const out = {};
  for (const [k, v] of Object.entries(wanted)) if (!same(record?.[k], v)) out[k] = v;
  return out;
}

function sortOrderAfter(plans, name) {
  const anchor = byName(plans, name);
  const base = Number(anchor?.sort_order) || 2;
  const next = plans
    .map((p) => Number(p.sort_order))
    .filter((n) => Number.isFinite(n) && n > base)
    .sort((a, b) => a - b)[0];
  return next ? Math.round(((base + next) / 2) * 100) / 100 : base + 0.5;
}

async function main() {
  const opts = args(process.argv.slice(2));
  const token = process.env.BASE44_API_KEY;
  if (!opts.app) throw new Error("pass --app <app id> or set BASE44_APP_ID");
  if (!token) throw new Error("set BASE44_API_KEY");
  const api = client(opts.app, token);
  const mode = opts.apply ? "APPLY" : "DRY RUN";
  console.log(`${mode}: app ${opts.app}`);

  let plans = await api.list();
  const reader = byName(plans, "Reader");
  if (!reader) throw new Error("no Reader plan record to copy from");
  const ids = Object.fromEntries(plans.map((p) => [String(p.name || "").trim(), p.id]));
  const results = [];

  // Pass 1 creates what is missing (Unlimited first, so Premium can point at it);
  // pass 2 sets the links and cap fields once every id is known.
  for (const tier of [...NEW_TIERS].reverse()) {
    if (byName(plans, tier.name)) continue;
    const record = {
      name: tier.name,
      monthly_usd: tier.monthly_usd,
      yearly_usd: tier.yearly_usd,
      ...Object.fromEntries(READER_FIELDS.map((f) => [f, reader[f] ?? null])),
      monthly_book_limit: tier.monthly_book_limit,
      cap_scope: tier.cap_scope ?? null,
      month_topup_usd: tier.month_topup_usd ?? null,
      offers_month_topup: false,
      badge: "",
      sort_order: sortOrderAfter(plans, tier.sortAfter),
      is_active: false,
    };
    if (opts.apply) {
      const made = await api.create(record);
      ids[tier.name] = made.id;
      plans.push(made);
      results.push({ action: "created", name: tier.name, id: made.id });
    } else {
      ids[tier.name] = `<new ${tier.name} id>`;
      plans.push({ ...record, id: ids[tier.name] });
      results.push({ action: "would create", name: tier.name, record });
    }
  }

  const targets = [
    ...NEW_TIERS.map((t) => ({ ...t, isNew: true })),
    ...(opts.linkExisting ? EXISTING_CAPS : []),
  ];
  for (const t of targets) {
    const record = byName(plans, t.name);
    if (!record) {
      results.push({ action: "missing", name: t.name });
      continue;
    }
    const wanted = {
      monthly_book_limit: t.monthly_book_limit ?? null,
      cap_scope: t.cap_scope ?? null,
      upgrade_to_plan: t.upgradeTo ? ids[t.upgradeTo] || null : null,
      offers_month_topup: t.offers_month_topup === true,
      ...(t.month_topup_usd !== undefined ? { month_topup_usd: t.month_topup_usd } : {}),
    };
    const diff = changes(record, wanted);
    if (!Object.keys(diff).length) {
      results.push({ action: "unchanged", name: t.name, id: record.id });
      continue;
    }
    if (opts.apply && !String(record.id).startsWith("<")) {
      await api.update(record.id, diff);
      results.push({ action: "updated", name: t.name, id: record.id, set: diff });
    } else {
      results.push({ action: "would update", name: t.name, id: record.id, set: diff });
    }
  }

  if (opts.apply) {
    // Read back what Base44 actually kept: fields its live schema lacks are dropped.
    for (const t of targets) {
      const id = ids[t.name];
      if (!id) continue;
      const saved = await api.get(id);
      const kept = Object.fromEntries(CAP_FIELDS.map((f) => [f, f in saved ? saved[f] : "(dropped)"]));
      results.push({
        action: "read back",
        name: t.name,
        id,
        is_active: saved.is_active,
        monthly_usd: saved.monthly_usd,
        yearly_usd: saved.yearly_usd,
        ...kept,
      });
    }
  }
  console.log(JSON.stringify(results, null, 2));
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
