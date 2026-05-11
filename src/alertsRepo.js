export function listAlerts(db, query) {
  const {
    page = "1",
    limit = "25",
    sort = "timestamp",
    order = "desc",
    severity,
    status,
    category,
    source,
    from,
    to,
    q,
  } = query;

  const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 25));
  const offset = (pageNum - 1) * limitNum;

  const where = [];
  const params = [];

  if (severity) {
    where.push("severity = ?");
    params.push(severity);
  }
  if (status) {
    where.push("status = ?");
    params.push(status);
  }
  if (category) {
    where.push("category = ?");
    params.push(category);
  }
  if (source) {
    where.push("source = ?");
    params.push(source);
  }
  if (from) {
    where.push("timestamp >= ?");
    params.push(from);
  }
  if (to) {
    where.push("timestamp <= ?");
    params.push(to);
  }
  if (q) {
    where.push("(title LIKE ? OR description LIKE ? OR affected_asset LIKE ? OR id LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const totalRow = db.prepare(`SELECT COUNT(*) AS c FROM alerts ${whereSql}`).get(...params);
  const total = totalRow.c;

  let orderSql = "timestamp DESC";
  const ord = order === "asc" ? "ASC" : "DESC";
  if (sort === "severity") {
    const sevDir = order === "desc" ? "ASC" : "DESC";
    orderSql = `CASE severity
      WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 WHEN 'info' THEN 4 ELSE 5 END ${sevDir}, timestamp DESC`;
  } else {
    orderSql = `timestamp ${ord}`;
  }

  const rows = db
    .prepare(
      `SELECT id, timestamp, title, severity, status, category, source, affected_asset, assignee, description, raw_event
       FROM alerts ${whereSql}
       ORDER BY ${orderSql}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limitNum, offset)
    .map(mapRow);

  return {
    data: rows,
    meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
  };
}

export function getAlertById(db, id) {
  const row = db
    .prepare(
      `SELECT id, timestamp, title, severity, status, category, source, affected_asset, assignee, description, raw_event
       FROM alerts WHERE id = ?`
    )
    .get(id);
  return row ? mapRow(row) : null;
}

export function patchAlert(db, id, body) {
  const existing = getAlertById(db, id);
  if (!existing) return null;

  const allowed = ["status", "severity", "assignee"];
  const updates = {};
  for (const k of allowed) {
    if (body[k] !== undefined) updates[k] = body[k];
  }
  if (Object.keys(updates).length === 0) return existing;

  const sets = [];
  const vals = [];
  for (const [k, v] of Object.entries(updates)) {
    sets.push(`${k} = ?`);
    vals.push(v === null ? null : v);
  }
  vals.push(id);
  db.prepare(`UPDATE alerts SET ${sets.join(", ")} WHERE id = ?`).run(...vals);
  return getAlertById(db, id);
}

export function statsAlerts(db) {
  const bySeverity = rowsToMap(
    db.prepare("SELECT severity AS key, COUNT(*) AS n FROM alerts GROUP BY severity").all()
  );
  const byCategory = rowsToMap(
    db.prepare("SELECT category AS key, COUNT(*) AS n FROM alerts GROUP BY category").all()
  );
  const byStatus = rowsToMap(
    db.prepare("SELECT status AS key, COUNT(*) AS n FROM alerts GROUP BY status").all()
  );
  const byDay = rowsToMap(
    db
      .prepare(
        "SELECT date(timestamp) AS key, COUNT(*) AS n FROM alerts GROUP BY date(timestamp) ORDER BY date(timestamp)"
      )
      .all()
  );
  const total = db.prepare("SELECT COUNT(*) AS c FROM alerts").get().c;
  return { total, bySeverity, byCategory, byStatus, byDay };
}

function rowsToMap(rows) {
  const o = {};
  for (const { key, n } of rows) o[key] = n;
  return o;
}

function mapRow(row) {
  let raw = row.raw_event;
  try {
    raw = JSON.parse(row.raw_event);
  } catch {
    /* keep string */
  }
  return { ...row, raw_event: raw };
}
