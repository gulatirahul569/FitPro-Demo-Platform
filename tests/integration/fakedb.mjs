// Minimal in-memory stand-in for the parts of the MongoDB driver the models use.
const clone = (x) => (x === undefined ? x : structuredClone(x));
let seq = 0; // generated _id values are 24 digits, like a real ObjectId

function matchValue(doc, key, cond) {
  const v = doc[key];
  if (cond && typeof cond === "object" && !(cond instanceof Date) && !Array.isArray(cond)) {
    if ("$in" in cond) return cond.$in.some((c) => (c === null ? v == null : v === c));
    if ("$ne" in cond) return Array.isArray(v) ? !v.includes(cond.$ne) : v !== cond.$ne;
    if ("$lte" in cond) return v <= cond.$lte;
    if ("$gte" in cond) return v >= cond.$gte;
    return JSON.stringify(v) === JSON.stringify(cond);
  }
  return cond === null ? v == null : v === cond;
}
function matches(doc, f = {}) {
  return Object.entries(f).every(([k, c]) => {
    if (k === "$or") return c.some((sub) => matches(doc, sub));
    return matchValue(doc, k, c);
  });
}
const get = (o, p) => p.split(".").reduce((a, k) => a?.[k], o);

function applyUpdate(doc, u) {
  for (const [k, v] of Object.entries(u.$set || {})) doc[k] = clone(v);
  for (const k of Object.keys(u.$unset || {})) delete doc[k];
  for (const [k, v] of Object.entries(u.$push || {})) (doc[k] ||= []).push(clone(v));
  for (const [k, v] of Object.entries(u.$addToSet || {})) {
    const list = (doc[k] ||= []);
    if (!list.includes(v)) list.push(clone(v));
  }
}

class Col {
  constructor() { this.docs = []; this.uniques = []; }
  async createIndex(keys, opts = {}) { if (opts.unique) this.uniques.push({ keys, opts }); return opts.name || "idx"; }
  checkUnique(doc, ignoreId) {
    for (const { keys, opts } of this.uniques) {
      const pf = opts.partialFilterExpression;
      if (pf && !matches(doc, pf)) continue;
      const fields = Object.keys(keys);
      if (fields.some((f) => doc[f] === undefined) && !pf) continue;
      const dup = this.docs.find((d) => d._id !== ignoreId && fields.every((f) => d[f] === doc[f]) && (!pf || matches(d, pf)));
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
    if (o.sort) { const [[k, dir]] = Object.entries(o.sort); r.sort((a, b) => (a[k] > b[k] ? 1 : -1) * dir); }
    return clone(r[0]) ?? null;
  }
  find(f = {}) { let r = this.docs.filter((d) => matches(d, f)); const c = { sort: () => c, limit: () => c, toArray: async () => clone(r) }; return c; }
  async countDocuments(f) { return this.docs.filter((d) => matches(d, f)).length; }
  async replaceOne(f, doc) {
    const d = this.docs.find((x) => matches(x, f)); if (!d) return { matchedCount: 0 };
    const n = clone(doc); this.checkUnique(n, d._id); this.docs[this.docs.indexOf(d)] = n; return { matchedCount: 1 };
  }
  async updateOne(f, u) { const d = this.docs.find((x) => matches(x, f)); if (!d) return { matchedCount: 0 }; const n = clone(d); applyUpdate(n, u); this.checkUnique(n, d._id); Object.assign(d, n); return { matchedCount: 1 }; }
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
    for (const d of this.docs) if (matches(d, f)) { applyUpdate(d, u); matched++; }
    return { matchedCount: matched };
  }
  async findOneAndUpdate(f, u) { const d = this.docs.find((x) => matches(x, f)); if (!d) return null; const n = clone(d); applyUpdate(n, u); this.checkUnique(n, d._id); Object.assign(d, n); return clone(d); }
}
const cols = {};
export const dbStore = cols;
export async function getDb() { return { collection: (n) => (cols[n] ||= new Col()) }; }
