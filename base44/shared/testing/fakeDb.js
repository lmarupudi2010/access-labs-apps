// An in-memory stand-in for the service-role Base44 client, for tests only. It supports the
// calls the membership code makes: filter (equality and $in), get, list, create and update.
export function fakeDb(seed = {}) {
  let seq = 0;
  const tables = {};
  const table = (name) => (tables[name] ||= []);
  for (const [name, rows] of Object.entries(seed)) {
    for (const row of rows) table(name).push({ id: row.id || `${name}-${++seq}`, created_date: "2026-12-12T00:00:00.000Z", ...row });
  }
  const matches = (row, query) =>
    Object.entries(query || {}).every(([key, want]) => {
      if (want && typeof want === "object" && Array.isArray(want.$in)) return want.$in.includes(row[key]);
      return row[key] === want;
    });
  const entity = (name) => ({
    async filter(query) {
      return table(name).filter((row) => matches(row, query)).map((row) => ({ ...row }));
    },
    async list() {
      return table(name).map((row) => ({ ...row }));
    },
    async get(id) {
      const row = table(name).find((r) => r.id === id);
      if (!row) throw Object.assign(new Error("not found"), { status: 404 });
      return { ...row };
    },
    async create(data) {
      const row = { id: `${name}-${++seq}`, created_date: new Date().toISOString(), ...data };
      table(name).push(row);
      return { ...row };
    },
    async update(id, patch) {
      const row = table(name).find((r) => r.id === id);
      if (!row) throw new Error("not found");
      Object.assign(row, patch);
      return { ...row };
    },
    async delete() {
      throw new Error("tests must never delete records");
    },
  });
  return {
    entities: new Proxy({}, { get: (_t, name) => entity(String(name)) }),
    rows: (name) => table(name).map((row) => ({ ...row })),
  };
}
