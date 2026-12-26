// An in-memory stand-in for MongoDB, for places where a real database cannot be reached. Mongoose's own MongoDB
// client is redirected here and queries are answered by mingo. It covers what this app and its tests use. It is
// NOT MongoDB: indexes are only checked for uniqueness, TTL indexes never delete, and there are no transactions
// or real concurrency. A pass with it is not proof of behaviour against a real database.
import { createRequire } from 'node:module';
import { aggregate, find, Query } from 'mingo';

const require = createRequire(import.meta.url);
const mongodb = createRequire(require.resolve('mongoose'))('mongodb'); // the same copy Mongoose uses
const { ObjectId, MongoClient, MongoServerError } = mongodb;

// ObjectIds are kept as tagged strings, so mingo can compare them.
const ID = '\u0000id:';
function encode(value) {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (value._bsontype === 'ObjectId') return ID + value.toHexString();
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp || Buffer.isBuffer(value)) return value;
  if (typeof value.toBSON === 'function') return encode(value.toBSON()); // Mongoose documents and arrays
  if (Array.isArray(value)) return value.map((item) => encode(item));
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encode(v)]));
}
function decode(value) {
  if (typeof value === 'string') return value.startsWith(ID) ? new ObjectId(value.slice(ID.length)) : value;
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp || Buffer.isBuffer(value)) return value;
  if (Array.isArray(value)) return value.map(decode);
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decode(v)]));
}
const copy = encode; // encoding always makes a new, plain copy

const getPath = (doc, path) => path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), doc);
function setPath(doc, path, value) {
  const keys = path.split('.');
  let target = doc;
  for (const key of keys.slice(0, -1)) {
    if (target[key] === null || typeof target[key] !== 'object') target[key] = {};
    target = target[key];
  }
  target[keys.at(-1)] = value;
}
function unsetPath(doc, path) {
  const keys = path.split('.');
  const target = keys.length > 1 ? getPath(doc, keys.slice(0, -1).join('.')) : doc;
  if (target) delete target[keys.at(-1)];
}

/** Mongo's "$": the first array element that the query matched. */
function positionalIndex(doc, arrayPath, filter) {
  const conditions = {};
  for (const [key, condition] of Object.entries(filter)) {
    if (key.startsWith(`${arrayPath}.`)) conditions[key.slice(arrayPath.length + 1)] = condition;
    if (key === arrayPath && condition?.$elemMatch) Object.assign(conditions, condition.$elemMatch);
  }
  const index = (getPath(doc, arrayPath) || []).findIndex((item) => new Query(conditions).test(item));
  if (index < 0) throw new Error(`emulated db: no element matched ${arrayPath}.$`);
  return index;
}

const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function pullMatches(item, condition) {
  if (condition === null || typeof condition !== 'object' || condition instanceof Date) return sameValue(item, condition);
  if (item !== null && typeof item === 'object') return new Query(condition).test(item);
  return new Query({ value: condition }).test({ value: item });
}

function applyUpdate(doc, rawUpdate, filter, { inserting = false } = {}) {
  const update = encode(rawUpdate);
  if (Array.isArray(update)) return aggregate([doc], update)[0]; // an update pipeline
  for (const [operator, fields] of Object.entries(update)) {
    if (!operator.startsWith('$')) throw new Error(`emulated db: replacement documents need replaceOne (${operator})`);
    if (operator === '$setOnInsert' && !inserting) continue;
    for (let [path, value] of Object.entries(fields)) {
      const at = path.indexOf('.$');
      if (at >= 0 && (path[at + 2] === '.' || path.length === at + 2)) {
        const arrayPath = path.slice(0, at);
        path = `${arrayPath}.${positionalIndex(doc, arrayPath, filter)}${path.slice(at + 2)}`;
      }
      const current = getPath(doc, path);
      if (operator === '$set' || operator === '$setOnInsert') setPath(doc, path, copy(value));
      else if (operator === '$unset') unsetPath(doc, path);
      else if (operator === '$inc') setPath(doc, path, (current ?? 0) + value);
      else if (operator === '$push' || operator === '$addToSet') {
        const each = value !== null && typeof value === 'object' && '$each' in value;
        let list = [...(current || [])];
        for (const item of each ? value.$each : [value]) {
          if (operator === '$push' || !list.some((existing) => sameValue(existing, item))) list.push(copy(item));
        }
        if (each && value.$slice !== undefined) list = value.$slice < 0 ? list.slice(value.$slice) : list.slice(0, value.$slice);
        setPath(doc, path, list);
      } else if (operator === '$pull') {
        if (Array.isArray(current)) setPath(doc, path, current.filter((item) => !pullMatches(item, value)));
      } else throw new Error(`emulated db: unsupported update operator ${operator}`);
    }
  }
  return doc;
}

/** The document an upsert starts from: the plain equality conditions of the query. */
function fromFilter(filter, doc = {}) {
  for (const [key, condition] of Object.entries(filter)) {
    if (key === '$and') condition.forEach((part) => fromFilter(part, doc));
    if (key.startsWith('$')) continue;
    const operators = condition !== null && typeof condition === 'object' && !(condition instanceof Date) && !Array.isArray(condition) && Object.keys(condition).some((k) => k.startsWith('$'));
    if (!operators) setPath(doc, key, copy(condition));
    else if ('$eq' in condition) setPath(doc, key, copy(condition.$eq));
  }
  return doc;
}

class Cursor {
  constructor(load) {
    this.load = load;
    this.position = 0;
  }
  async toArray() {
    return this.load();
  }
  async next() {
    this.items ||= this.load();
    return this.items[this.position++] ?? null;
  }
  async close() {}
  async *[Symbol.asyncIterator]() {
    yield* this.load();
  }
}

class Collection {
  constructor(db, name) {
    Object.assign(this, { db, collectionName: name, docs: [], specs: [{ name: '_id_', key: { _id: 1 }, unique: true }] });
  }

  matching(filter) {
    const query = new Query(encode(filter || {}));
    return this.docs.filter((doc) => query.test(doc));
  }

  select(filter, { sort, skip, limit, projection } = {}) {
    const docs = this.matching(filter);
    if (!sort && !projection && !skip && !limit) return docs;
    let cursor = find(docs, {}, projection && Object.keys(projection).length ? encode(projection) : undefined);
    if (sort && Object.keys(sort).length) cursor = cursor.sort(sort instanceof Map ? Object.fromEntries(sort) : sort);
    if (skip) cursor = cursor.skip(skip);
    if (limit) cursor = cursor.limit(Math.abs(limit));
    return cursor.all();
  }

  checkUnique(candidate, replacing) {
    for (const index of this.specs.filter((spec) => spec.unique)) {
      const keyOf = (doc) => {
        if (index.partialFilterExpression && !new Query(encode(index.partialFilterExpression)).test(doc)) return undefined;
        const values = Object.keys(index.key).map((k) => getPath(doc, k) ?? null);
        return index.sparse && values.every((v) => v === null) ? undefined : JSON.stringify(values);
      };
      const key = keyOf(candidate);
      if (key !== undefined && this.docs.some((doc) => doc !== replacing && keyOf(doc) === key)) {
        const keyValue = Object.fromEntries(Object.keys(index.key).map((k) => [k, decode(getPath(candidate, k) ?? null)]));
        throw new MongoServerError({ message: `E11000 duplicate key error collection: ${this.collectionName} index: ${index.name}`, code: 11000, keyPattern: index.key, keyValue });
      }
    }
  }

  add(doc) {
    this.checkUnique(doc);
    this.docs.push(doc);
    return decode(doc._id);
  }

  replace(old, next) {
    this.checkUnique(next, old);
    this.docs[this.docs.indexOf(old)] = next;
  }

  modify(filter, update, { upsert, sort, multi }) {
    const found = sort ? this.select(filter, { sort }) : this.matching(filter);
    const targets = multi ? found : found.slice(0, 1);
    let modified = 0;
    const results = targets.map((old) => {
      const next = applyUpdate(copy(old), update, encode(filter || {}));
      if (!sameValue(old, next)) {
        this.replace(old, next);
        modified += 1;
      }
      return { before: old, after: next };
    });
    let upserted;
    if (!targets.length && upsert) {
      const start = fromFilter(encode(filter || {}));
      const doc = applyUpdate(start, update, encode(filter || {}), { inserting: true });
      doc._id ??= encode(new ObjectId());
      upserted = this.add(doc);
      results.push({ before: null, after: doc });
    }
    return { matched: targets.length, modified, upserted, results };
  }

  async insertOne(doc) {
    doc._id ??= new ObjectId();
    this.add(encode(doc));
    return { acknowledged: true, insertedId: doc._id };
  }

  async insertMany(docs, { ordered = true } = {}) {
    const insertedIds = {};
    const writeErrors = [];
    for (const [i, doc] of docs.entries()) {
      try {
        insertedIds[i] = (await this.insertOne(doc)).insertedId;
      } catch (error) {
        writeErrors.push(error);
        if (ordered) break;
      }
    }
    if (writeErrors.length) throw Object.assign(writeErrors[0], { writeErrors, insertedCount: Object.keys(insertedIds).length });
    return { acknowledged: true, insertedCount: docs.length, insertedIds };
  }

  async updateOne(filter, update, options = {}) {
    const { matched, modified, upserted } = this.modify(filter, update, options);
    return { acknowledged: true, matchedCount: matched, modifiedCount: modified, upsertedCount: upserted ? 1 : 0, upsertedId: upserted ?? null };
  }

  async updateMany(filter, update, options = {}) {
    return this.updateOne(filter, update, { ...options, multi: true });
  }

  async replaceOne(filter, replacement, { upsert } = {}) {
    const [old] = this.matching(filter);
    if (old) {
      const next = { ...encode(replacement), _id: old._id };
      const modified = sameValue(old, next) ? 0 : 1;
      this.replace(old, next);
      return { acknowledged: true, matchedCount: 1, modifiedCount: modified, upsertedCount: 0, upsertedId: null };
    }
    if (!upsert) return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 0, upsertedId: null };
    const doc = { ...fromFilter(encode(filter)), ...encode(replacement) };
    doc._id ??= encode(new ObjectId());
    return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 1, upsertedId: this.add(doc) };
  }

  async findOneAndUpdate(filter, update, options = {}) {
    const { results, upserted } = this.modify(filter, update, options);
    const [result] = results;
    const chosen = result && (options.returnDocument === 'after' ? result.after : result.before);
    const value = chosen ? decode(this.project(chosen, options.projection)) : null;
    if (!options.includeResultMetadata) return value;
    return { value, ok: 1, lastErrorObject: { updatedExisting: Boolean(result?.before), upserted } };
  }

  project(doc, projection) {
    if (!projection || !Object.keys(projection).length) return doc;
    return find([doc], {}, encode(projection)).all()[0];
  }

  async findOneAndReplace(filter, replacement, options = {}) {
    const [old] = this.matching(filter);
    await this.replaceOne(filter, replacement, options);
    const chosen = options.returnDocument === 'after' ? this.matching(old ? { _id: decode(old._id) } : filter)[0] : old;
    return chosen ? decode(chosen) : null;
  }

  async findOneAndDelete(filter, options = {}) {
    const [doc] = this.select(filter, { sort: options.sort });
    if (doc) this.docs.splice(this.docs.indexOf(doc), 1);
    return doc ? decode(this.project(doc, options.projection)) : null;
  }

  async deleteOne(filter) {
    const [doc] = this.matching(filter);
    if (doc) this.docs.splice(this.docs.indexOf(doc), 1);
    return { acknowledged: true, deletedCount: doc ? 1 : 0 };
  }

  async deleteMany(filter) {
    const gone = new Set(this.matching(filter));
    this.docs = this.docs.filter((doc) => !gone.has(doc));
    return { acknowledged: true, deletedCount: gone.size };
  }

  find(filter, options = {}) {
    return new Cursor(() => decode(this.select(filter, options)));
  }

  async findOne(filter, options = {}) {
    const [doc] = this.select(filter, { ...options, limit: 1 });
    return doc ? decode(doc) : null;
  }

  async countDocuments(filter, { skip = 0, limit } = {}) {
    const count = Math.max(0, this.matching(filter).length - skip);
    return limit ? Math.min(count, limit) : count;
  }

  async estimatedDocumentCount() {
    return this.docs.length;
  }

  async distinct(field, filter) {
    const values = this.matching(filter).flatMap((doc) => getPath(doc, field) ?? []);
    return decode([...new Map(values.map((v) => [JSON.stringify(v), v])).values()]);
  }

  aggregate(pipeline) {
    const resolve = (name) => this.db.collection(name).docs;
    return new Cursor(() => decode(aggregate(this.docs, encode(pipeline), { collectionResolver: resolve })));
  }

  async createIndex(key, options = {}) {
    const name = options.name || Object.entries(key).map(([k, v]) => `${k}_${v}`).join('_');
    if (this.specs.some((spec) => spec.name === name)) return name;
    const spec = { ...options, name, key };
    this.specs.push(spec);
    if (spec.unique) {
      try {
        for (const doc of this.docs) this.checkUnique(doc, doc);
      } catch (error) {
        this.specs.pop();
        throw error;
      }
    }
    return name;
  }

  listIndexes() {
    return new Cursor(() => this.specs.map((spec) => ({ v: 2, ...spec })));
  }

  async indexes() {
    return this.listIndexes().toArray();
  }

  async dropIndex(name) {
    this.specs = this.specs.filter((spec) => spec.name !== name);
  }

  async drop() {
    this.db.named.delete(this.collectionName);
    return true;
  }
}

class Db {
  constructor(name) {
    this.databaseName = name;
    this.named = new Map();
  }
  collection(name) {
    if (!this.named.has(name)) this.named.set(name, new Collection(this, name));
    return this.named.get(name);
  }
  async createCollection(name) {
    return this.collection(name);
  }
  listCollections() {
    return new Cursor(() => [...this.named.keys()].map((name) => ({ name, type: 'collection' })));
  }
  async collections() {
    return [...this.named.values()];
  }
  admin() {
    return { ping: async () => ({ ok: 1 }), command: async () => ({ ok: 1 }) };
  }
  async command() {
    return { ok: 1 };
  }
  async dropDatabase() {
    this.named.clear();
    return true;
  }
}

const databases = new Map();
let installed = false;

export function installEmulatedMongo() {
  if (installed) return;
  installed = true;
  MongoClient.prototype.connect = async function connect() {
    return this;
  };
  MongoClient.prototype.db = function db(name) {
    const chosen = name || this.options.dbName || 'test';
    if (!databases.has(chosen)) databases.set(chosen, new Db(chosen));
    return databases.get(chosen);
  };
  MongoClient.prototype.close = async function close() {};
}
