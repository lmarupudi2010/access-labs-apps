// One redemption consumes one slot. Parallel requests that read the same
// times_used cannot both keep a slot: each slot is its own row, and only the
// earliest row for that slot is kept.

export function rowsOf(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  return [];
}

export function winnerId(rows) {
  const ordered = (rows || []).slice().sort((a, b) => {
    const at = String(a.created_date || a.startedAt || "");
    const bt = String(b.created_date || b.startedAt || "");
    if (at !== bt) return at < bt ? -1 : 1;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
  return ordered[0]?.id || null;
}

export function nextOpenSlot(timesUsed, maxUses) {
  const used = Number(timesUsed) || 0;
  const max = Number(maxUses) || 0;
  if (max > 0 && used >= max) return null;
  return used + 1;
}

export async function claimCodeUse(db, record) {
  const maxUses = Number(record?.max_uses || 0);
  const used = Number(record?.times_used || 0);
  const now = new Date().toISOString();
  if (maxUses > 0 && used >= maxUses) return { ok: false, reason: "code_exhausted" };

  if (!(maxUses > 0)) {
    await db.entities.AccessCode.update(record.id, {
      times_used: used + 1,
      last_redeemed_at: now,
    });
    return { ok: true };
  }

  const start = nextOpenSlot(used, maxUses);
  for (let slot = start; slot <= maxUses; slot += 1) {
    const claimKey = `${record.id}:${slot}`;
    let created;
    try {
      created = await db.entities.AccessCodeClaim.create({
        codeId: String(record.id),
        slot,
        claimKey,
      });
    } catch {
      continue;
    }
    const createdId = created?.id || null;
    const found = rowsOf(await db.entities.AccessCodeClaim.filter({ claimKey }, "created_date", 10));
    const winner = winnerId(found.length ? found : created ? [created] : []);
    if (!createdId || (winner && winner !== createdId)) {
      if (createdId) await db.entities.AccessCodeClaim.delete(createdId).catch(() => null);
      continue;
    }
    await db.entities.AccessCode.update(record.id, {
      times_used: slot,
      last_redeemed_at: now,
    });
    return { ok: true, slot };
  }
  return { ok: false, reason: "code_exhausted" };
}
