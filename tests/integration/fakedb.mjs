// Minimal in-memory stand-in for the parts of the MongoDB driver the models use.
const clone = (x) => (x === undefined ? x : structuredClone(x));
let seq = 0; // generated _id values are 24 digits, like a real ObjectId

const get = (o, p) => p.split(".").reduce((a, k) => a?.[k], o);

function setByPath(o, p, val) {
  const parts = p.split(".");
  let cur = o;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (!cur[k] || typeof cur[k] !== "object") cur[k] = {};
    cur = cur[k];
  }
  cur[parts[parts.length - 1]] = clone(val);
}

function deleteByPath(o, p) {
  const parts = p.split(".");
  let cur = o;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") return;
    cur = cur[parts[i]];
  }
  delete cur[parts[parts.length - 1]];
}

function matchValue(doc, key, cond) {
  const v = key.includes(".") ? get(doc, key) : doc[key];
  if (cond && typeof cond === "object" && !(cond instanceof Date) && !Array.isArray(cond)) {
    if ("$in" in cond) {
      return Array.isArray(v)
        ? v.some((item) => cond.$in.some((c) => (c === null ? item == null : item === c)))
        : cond.$in.some((c) => (c === null ? v == null : v === c));
    }
    if ("$nin" in cond) {
      return Array.isArray(v)
        ? !v.some((item) => cond.$nin.includes(item))
        : !cond.$nin.includes(v);
    }
    if ("$ne" in cond) return Array.isArray(v) ? !v.includes(cond.$ne) : v !== cond.$ne;
    if ("$lte" in cond) return v !== undefined && v !== null && v <= cond.$lte;
    if ("$lt" in cond) return v !== undefined && v !== null && v < cond.$lt;
    if ("$gte" in cond) return v !== undefined && v !== null && v >= cond.$gte;
    if ("$gt" in cond) return v !== undefined && v !== null && v > cond.$gt;
    if ("$exists" in cond) return cond.$exists ? v !== undefined : v === undefined;
    if ("$regex" in cond) {
      const rx = cond.$regex instanceof RegExp ? cond.$regex : new RegExp(cond.$regex, cond.$options || "");
      return typeof v === "string" && rx.test(v);
    }
    return JSON.stringify(v) === JSON.stringify(cond);
  }
  if (cond instanceof RegExp) return typeof v === "string" && cond.test(v);
  if (Array.isArray(v) && !Array.isArray(cond)) return v.includes(cond);
  return cond === null ? v == null : v === cond;
}

function matches(doc, f = {}) {
  return Object.entries(f).every(([k, c]) => {
    if (k === "$or") return c.some((sub) => matches(doc, sub));
    if (k === "$and") return c.every((sub) => matches(doc, sub));
    return matchValue(doc, k, c);
  });
}

function applyUpdate(doc, u, isInsert = false) {
  for (const [k, v] of Object.entries(u.$set || {})) setByPath(doc, k, v);
  if (isInsert) {
    for (const [k, v] of Object.entries(u.$setOnInsert || {})) {
      if (get(doc, k) === undefined) setByPath(doc, k, v);
    }
  }
  for (const k of Object.keys(u.$unset || {})) deleteByPath(doc, k);
  for (const [k, v] of Object.entries(u.$inc || {})) {
    const cur = Number(get(doc, k) || 0);
    setByPath(doc, k, cur + Number(v));
  }
  for (const [k, v] of Object.entries(u.$push || {})) {
    const arr = get(doc, k);
    const list = Array.isArray(arr) ? arr : [];
    if (v && typeof v === "object" && "$each" in v) {
      for (const item of v.$each) list.push(clone(item));
    } else {
      list.push(clone(v));
    }
    setByPath(doc, k, list);
  }
  for (const [k, v] of Object.entries(u.$addToSet || {})) {
    const arr = get(doc, k);
    const list = Array.isArray(arr) ? arr : [];
    const items = v && typeof v === "object" && "$each" in v ? v.$each : [v];
    for (const item of items) {
      if (!list.some((x) => JSON.stringify(x) === JSON.stringify(item))) list.push(clone(item));
    }
    setByPath(doc, k, list);
  }
}

function applyProjection(doc, proj) {
  if (!proj || Object.keys(proj).length === 0) return doc;
  const entries = Object.entries(proj);
  const isExclusion = entries.every(([k, v]) => k === "_id" ? v === 0 : v === 0);
  if (isExclusion) {
    const out = clone(doc);
    for (const [k, v] of entries) {
      if (v === 0) deleteByPath(out, k);
    }
    return out;
  }
  const out = {};
  if (proj._id !== 0 && doc._id !== undefined) out._id = clone(doc._id);
  for (const [k, v] of entries) {
    if (k === "_id" || !v) continue;
    const val = get(doc, k);
    if (val !== undefined) setByPath(out, k, val);
  }
  return out;
}

class Col {
  constructor() { this.docs = []; this.uniques = []; }
  async createIndex(keys, opts = {}) { if (opts.unique) this.uniques.push({ keys, opts }); return opts.name || "idx"; }
  checkUnique(doc, ignoreId) {
    for (const { keys, opts } of this.uniques) {
      const pf = opts.partialFilterExpression;
      if (pf && !matches(doc, pf)) continue;
      const fields = Object.keys(keys);
      if (fields.some((f) => get(doc, f) === undefined) && !pf) continue;
      const dup = this.docs.find((d) =>
        d._id !== ignoreId &&
        fields.every((f) => {
          const dv = get(d, f);
          const nv = get(doc, f);
          return dv !== undefined && dv === nv;
        }) &&
        (!pf || matches(d, pf))
      );
      if (dup) {
        const e = new Error(`E11000 duplicate key error collection: t index: ${opts.name || fields.join("_")} dup key`);
        e.code = 11000; e.keyPattern = Object.fromEntries(fields.map((f) => [f, 1]));
        throw e;
      }
    }
  }
  async insertOne(doc) { const d = clone(doc); d._id = d._id ?? String(++seq).padStart(24, "0"); this.checkUnique(d); this.docs.push(d); return { insertedId: d._id }; }
  async findOne(f, o = {}) {
    let r = this.docs.filter((d) => matches(d, f));
    if (o.sort) {
      const sortEntries = Object.entries(o.sort);
      r.sort((a, b) => {
        for (const [k, dir] of sortEntries) {
          const av = get(a, k), bv = get(b, k);
          if (av !== bv) return (av > bv ? 1 : -1) * dir;
        }
        return 0;
      });
    }
    const found = r[0] ? clone(r[0]) : null;
    return found && o.projection ? applyProjection(found, o.projection) : found;
  }
  find(f = {}, o = {}) {
    let r = this.docs.filter((d) => matches(d, f));
    let _sort = null;
    let _skip = 0;
    let _limit = null;
    let _proj = o.projection || null;
    const c = {
      sort: (s) => { _sort = s; return c; },
      skip: (n) => { _skip = Number(n) || 0; return c; },
      limit: (n) => { _limit = Number(n) || 0; return c; },
      project: (p) => { _proj = p; return c; },
      toArray: async () => {
        let out = [...r];
        if (_sort) {
          const sortEntries = Object.entries(_sort);
          out.sort((a, b) => {
            for (const [k, dir] of sortEntries) {
              const av = get(a, k), bv = get(b, k);
              if (av !== bv) return (av > bv ? 1 : -1) * dir;
            }
            return 0;
          });
        }
        if (_skip > 0) out = out.slice(_skip);
        if (_limit && _limit > 0) out = out.slice(0, _limit);
        return out.map((d) => {
          const cloned = clone(d);
          return _proj ? applyProjection(cloned, _proj) : cloned;
        });
      },
    };
    return c;
  }
  async countDocuments(f = {}) { return this.docs.filter((d) => matches(d, f)).length; }
  async replaceOne(f, doc) {
    const d = this.docs.find((x) => matches(x, f)); if (!d) return { matchedCount: 0 };
    const n = clone(doc); this.checkUnique(n, d._id); this.docs[this.docs.indexOf(d)] = n; return { matchedCount: 1 };
  }
  async updateOne(f, u, opts = {}) {
    const d = this.docs.find((x) => matches(x, f));
    if (!d) {
      if (!opts.upsert) return { matchedCount: 0, modifiedCount: 0 };
      const base = {};
      for (const [k, v] of Object.entries(f)) {
        if (!k.startsWith("$") && (typeof v !== "object" || v === null || v instanceof Date)) setByPath(base, k, v);
      }
      base._id = String(++seq).padStart(24, "0");
      applyUpdate(base, u, true);
      this.checkUnique(base);
      this.docs.push(base);
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1, upsertedId: base._id };
    }
    const n = clone(d); applyUpdate(n, u, false); this.checkUnique(n, d._id); Object.assign(d, n); return { matchedCount: 1, modifiedCount: 1 };
  }
  async deleteOne(f) {
    const i = this.docs.findIndex((d) => matches(d, f));
    if (i === -1) return { deletedCount: 0 };
    this.docs.splice(i, 1);
    return { deletedCount: 1 };
  }
  async deleteMany(f) {
    const before = this.docs.length;
    this.docs = this.docs.filter((d) => !matches(d, f));
    return { deletedCount: before - this.docs.length };
  }
  async updateMany(f, u) {
    let matched = 0;
    for (const d of this.docs) if (matches(d, f)) { applyUpdate(d, u, false); matched++; }
    return { matchedCount: matched };
  }
  async findOneAndUpdate(f, u, opts = {}) {
    const d = this.docs.find((x) => matches(x, f));
    if (!d) {
      if (!opts.upsert) return null;
      const base = {};
      for (const [k, v] of Object.entries(f)) {
        if (!k.startsWith("$") && (typeof v !== "object" || v === null || v instanceof Date)) setByPath(base, k, v);
      }
      base._id = String(++seq).padStart(24, "0");
      applyUpdate(base, u, true);
      this.checkUnique(base);
      this.docs.push(base);
      return clone(base);
    }
    const before = clone(d);
    const n = clone(d); applyUpdate(n, u, false); this.checkUnique(n, d._id); Object.assign(d, n);
    return opts.returnDocument === "before" ? before : clone(d);
  }
}
const cols = {};
export const dbStore = cols;
export async function getDb() { return { collection: (n) => (cols[n] ||= new Col()) }; }
