/*! @deepseek-ai/cosmokit
MIT License

Copyright (c) 2021-present Shigma

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
/*! @deepseek-ai/schemastery
MIT License

Copyright (c) 2021-present Shigma

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/

// node_modules/@deepseek-ai/cosmokit/lib/index.js
function isNullable(value) {
  return value === null || value === void 0;
}
function isPlainObject(data) {
  return data && typeof data === "object" && !Array.isArray(data);
}
function filterKeys(object, filter) {
  return Object.fromEntries(Object.entries(object).filter(([key, value]) => filter(key, value)));
}
function mapValues(object, transform) {
  return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, transform(value, key)]));
}
function pick(source, keys, forced) {
  if (!keys) return { ...source };
  const result = {};
  for (const key of keys) if (forced || source[key] !== void 0) result[key] = source[key];
  return result;
}
var write = /* @__PURE__ */ Symbol.for("cosmokit.volatile.write");
function snapshot(value, ancestors = /* @__PURE__ */ new Set()) {
  if (typeof value === "function") throw new TypeError("volatile config cannot contain functions");
  if (value === null || typeof value !== "object") return value;
  if (ancestors.has(value)) throw new TypeError("volatile config cannot contain cycles");
  ancestors.add(value);
  try {
    if (Array.isArray(value)) return Object.freeze(value.map((item) => snapshot(item, ancestors)));
    if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) throw new TypeError("volatile config objects must be plain objects or arrays");
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, snapshot(item, ancestors)])));
  } finally {
    ancestors.delete(value);
  }
}
function createVolatile(value) {
  let current = snapshot(value);
  return Object.freeze({
    get: () => current,
    [write]: (value2) => {
      current = value2;
    }
  });
}
function isVolatile(value) {
  return typeof value === "object" && value !== null && write in value;
}
function is(type, value) {
  if (arguments.length === 1) return (value2) => is(type, value2);
  return type in globalThis && value instanceof globalThis[type] || Object.prototype.toString.call(value).slice(8, -1) === type;
}
function isArrayBufferLike(value) {
  return is("ArrayBuffer", value) || is("SharedArrayBuffer", value);
}
function isArrayBufferSource(value) {
  return isArrayBufferLike(value) || ArrayBuffer.isView(value);
}
var Binary;
(function(Binary2) {
  Binary2.is = isArrayBufferLike;
  Binary2.isSource = isArrayBufferSource;
  function fromSource(source) {
    if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
    else return source;
  }
  Binary2.fromSource = fromSource;
  function toBase64(source) {
    source = fromSource(source);
    if (typeof Buffer !== "undefined") return Buffer.from(source).toString("base64");
    let binary = "";
    const bytes = new Uint8Array(source);
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  Binary2.toBase64 = toBase64;
  function fromBase64(source) {
    if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "base64"));
    return Uint8Array.from(atob(source), (c) => c.charCodeAt(0));
  }
  Binary2.fromBase64 = fromBase64;
  function toHex(source) {
    source = fromSource(source);
    if (typeof Buffer !== "undefined") return Buffer.from(source).toString("hex");
    return Array.from(new Uint8Array(source), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  Binary2.toHex = toHex;
  function fromHex(source) {
    if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "hex"));
    const hex = source.length % 2 === 0 ? source : source.slice(0, source.length - 1);
    const buffer = [];
    for (let i = 0; i < hex.length; i += 2) buffer.push(parseInt(`${hex[i]}${hex[i + 1]}`, 16));
    return Uint8Array.from(buffer).buffer;
  }
  Binary2.fromHex = fromHex;
})(Binary || (Binary = {}));
var base64ToArrayBuffer = Binary.fromBase64;
var arrayBufferToBase64 = Binary.toBase64;
var hexToArrayBuffer = Binary.fromHex;
var arrayBufferToHex = Binary.toHex;
function clone(source, refs = /* @__PURE__ */ new Map()) {
  if (!source || typeof source !== "object") return source;
  if (is("Date", source)) return new Date(source.valueOf());
  if (is("RegExp", source)) return new RegExp(source.source, source.flags);
  if (isArrayBufferLike(source)) return source.slice(0);
  if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
  const cached = refs.get(source);
  if (cached) return cached;
  if (Array.isArray(source)) {
    const result2 = [];
    refs.set(source, result2);
    source.forEach((value, index2) => {
      result2[index2] = Reflect.apply(clone, null, [value, refs]);
    });
    return result2;
  }
  const result = Object.create(Object.getPrototypeOf(source));
  refs.set(source, result);
  for (const key of Reflect.ownKeys(source)) {
    const descriptor = { ...Reflect.getOwnPropertyDescriptor(source, key) };
    if ("value" in descriptor) descriptor.value = Reflect.apply(clone, null, [descriptor.value, refs]);
    Reflect.defineProperty(result, key, descriptor);
  }
  return result;
}
function deepEqual(a, b, strict) {
  const ancestors = /* @__PURE__ */ new Set();
  function compare(a2, b2) {
    if (a2 === b2) return true;
    if (isVolatile(a2) || isVolatile(b2)) return isVolatile(a2) && isVolatile(b2);
    if (!strict && isNullable(a2) && isNullable(b2)) return true;
    if (typeof a2 !== typeof b2 || typeof a2 !== "object" || !a2 || !b2) return false;
    if (ancestors.has(a2)) return false;
    function check(test, then) {
      return test(a2) ? test(b2) ? then(a2, b2) : false : test(b2) ? false : void 0;
    }
    ancestors.add(a2);
    try {
      return check(Array.isArray, (a3, b3) => {
        if (a3.length !== b3.length) return false;
        for (let index2 = 0; index2 < a3.length; index2++) if (!compare(a3[index2], b3[index2])) return false;
        return true;
      }) ?? check(is("Date"), (a3, b3) => a3.valueOf() === b3.valueOf()) ?? check(is("URL"), (a3, b3) => a3.href === b3.href) ?? check(is("RegExp"), (a3, b3) => a3.source === b3.source && a3.flags === b3.flags) ?? check(isArrayBufferLike, (a3, b3) => {
        if (a3.byteLength !== b3.byteLength) return false;
        const viewA = new Uint8Array(a3);
        const viewB = new Uint8Array(b3);
        for (let i = 0; i < viewA.length; i++) if (viewA[i] !== viewB[i]) return false;
        return true;
      }) ?? ((!strict || [a2, b2].every((value) => Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) && Object.keys({
        ...a2,
        ...b2
      }).every((key) => compare(a2[key], b2[key])));
    } finally {
      ancestors.delete(a2);
    }
  }
  return compare(a, b);
}
var Time;
(function(Time2) {
  Time2.millisecond = 1;
  Time2.second = 1e3;
  Time2.minute = Time2.second * 60;
  Time2.hour = Time2.minute * 60;
  Time2.day = Time2.hour * 24;
  Time2.week = Time2.day * 7;
  let timezoneOffset = (/* @__PURE__ */ new Date()).getTimezoneOffset();
  function setTimezoneOffset(offset2) {
    timezoneOffset = offset2;
  }
  Time2.setTimezoneOffset = setTimezoneOffset;
  function getTimezoneOffset() {
    return timezoneOffset;
  }
  Time2.getTimezoneOffset = getTimezoneOffset;
  function getDateNumber(date2 = /* @__PURE__ */ new Date(), offset2) {
    if (typeof date2 === "number") date2 = new Date(date2);
    if (offset2 === void 0) offset2 = timezoneOffset;
    return Math.floor((date2.valueOf() / Time2.minute - offset2) / 1440);
  }
  Time2.getDateNumber = getDateNumber;
  function fromDateNumber(value, offset2) {
    const date2 = new Date(value * Time2.day);
    if (offset2 === void 0) offset2 = timezoneOffset;
    return new Date(+date2 + offset2 * Time2.minute);
  }
  Time2.fromDateNumber = fromDateNumber;
  const numeric = /\d+(?:\.\d+)?/.source;
  const timeRegExp = new RegExp(`^${[
    "w(?:eek(?:s)?)?",
    "d(?:ay(?:s)?)?",
    "h(?:our(?:s)?)?",
    "m(?:in(?:ute)?(?:s)?)?",
    "s(?:ec(?:ond)?(?:s)?)?"
  ].map((unit) => `(${numeric}${unit})?`).join("")}$`);
  function parseTime(source) {
    const capture = timeRegExp.exec(source);
    if (!capture) return 0;
    return (parseFloat(capture[1]) * Time2.week || 0) + (parseFloat(capture[2]) * Time2.day || 0) + (parseFloat(capture[3]) * Time2.hour || 0) + (parseFloat(capture[4]) * Time2.minute || 0) + (parseFloat(capture[5]) * Time2.second || 0);
  }
  Time2.parseTime = parseTime;
  function parseDate(date2) {
    const parsed = parseTime(date2);
    if (parsed) date2 = Date.now() + parsed;
    else if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(date2)) date2 = `${(/* @__PURE__ */ new Date()).toLocaleDateString()}-${date2}`;
    else if (/^\d{1,2}-\d{1,2}-\d{1,2}(:\d{1,2}){1,2}$/.test(date2)) date2 = `${(/* @__PURE__ */ new Date()).getFullYear()}-${date2}`;
    return date2 ? new Date(date2) : /* @__PURE__ */ new Date();
  }
  Time2.parseDate = parseDate;
  function format(ms) {
    const abs = Math.abs(ms);
    if (abs >= Time2.day - Time2.hour / 2) return Math.round(ms / Time2.day) + "d";
    else if (abs >= Time2.hour - Time2.minute / 2) return Math.round(ms / Time2.hour) + "h";
    else if (abs >= Time2.minute - Time2.second / 2) return Math.round(ms / Time2.minute) + "m";
    else if (abs >= Time2.second) return Math.round(ms / Time2.second) + "s";
    return ms + "ms";
  }
  Time2.format = format;
  function toDigits(source, length = 2) {
    return source.toString().padStart(length, "0");
  }
  Time2.toDigits = toDigits;
  function template(template2, time = /* @__PURE__ */ new Date()) {
    return template2.replace("yyyy", time.getFullYear().toString()).replace("yy", time.getFullYear().toString().slice(2)).replace("MM", toDigits(time.getMonth() + 1)).replace("dd", toDigits(time.getDate())).replace("hh", toDigits(time.getHours())).replace("mm", toDigits(time.getMinutes())).replace("ss", toDigits(time.getSeconds())).replace("SSS", toDigits(time.getMilliseconds(), 3));
  }
  Time2.template = template;
})(Time || (Time = {}));

// node_modules/@deepseek-ai/schemastery/lib/index.mjs
var kSchema = /* @__PURE__ */ Symbol.for("schemastery");
var kValidationError = /* @__PURE__ */ Symbol.for("ValidationError");
globalThis.__schemastery_index__ ??= 0;
globalThis.__schemastery_refs__ = void 0;
var ValidationError = class extends TypeError {
  options;
  name = "ValidationError";
  constructor(message, options) {
    let prefix = "$";
    for (const segment of options.path || []) if (typeof segment === "string") prefix += "." + segment;
    else if (typeof segment === "number") prefix += "[" + segment + "]";
    else if (typeof segment === "symbol") prefix += `[Symbol(${segment.toString()})]`;
    if (prefix.startsWith(".")) prefix = prefix.slice(1);
    super((prefix === "$" ? "" : `${prefix} `) + message);
    this.options = options;
  }
  static is(error) {
    return !!error?.[kValidationError];
  }
};
Object.defineProperty(ValidationError.prototype, kValidationError, { value: true });
var Schema = function(options) {
  const schema = function(data, options2 = {}) {
    return Schema.resolve(data, schema, options2)[0];
  };
  if (options.refs) {
    const refs = mapValues(options.refs, (options2) => new Schema(options2));
    const getRef = (uid) => refs[uid];
    for (const key in refs) {
      const options2 = refs[key];
      options2.sKey = getRef(options2.sKey);
      options2.inner = getRef(options2.inner);
      options2.list = options2.list && options2.list.map(getRef);
      options2.dict = options2.dict && mapValues(options2.dict, getRef);
    }
    return refs[options.uid];
  }
  Object.assign(schema, options);
  if (typeof schema.callback === "string") try {
    schema.callback = new Function("return " + schema.callback)();
  } catch {
  }
  Object.defineProperty(schema, "uid", { value: globalThis.__schemastery_index__++ });
  Object.setPrototypeOf(schema, Schema.prototype);
  schema.meta ||= {};
  schema.toString = schema.toString.bind(schema);
  return schema;
};
Schema.prototype = Object.create(Function.prototype);
Schema.prototype[kSchema] = true;
Object.defineProperty(Schema.prototype, "~standard", { get() {
  return {
    version: 1,
    vendor: "schemastery",
    validate: (value) => {
      try {
        return { value: Schema.resolve(value, this, {})[0] };
      } catch (error) {
        if (ValidationError.is(error)) return { issues: [{
          message: error.message,
          path: error.options.path
        }] };
        throw error;
      }
    }
  };
} });
Schema.ValidationError = ValidationError;
Schema.prototype.toJSON = function toJSON() {
  if (globalThis.__schemastery_refs__) {
    globalThis.__schemastery_refs__[this.uid] ??= JSON.parse(JSON.stringify({ ...this }));
    return this.uid;
  }
  globalThis.__schemastery_refs__ = { [this.uid]: { ...this } };
  globalThis.__schemastery_refs__[this.uid] = JSON.parse(JSON.stringify({ ...this }));
  const result = {
    uid: this.uid,
    refs: globalThis.__schemastery_refs__
  };
  globalThis.__schemastery_refs__ = void 0;
  return result;
};
Schema.prototype.set = function set(key, value) {
  this.dict[key] = value;
  return this;
};
Schema.prototype.push = function push(value) {
  this.list.push(value);
  return this;
};
function mergeDesc(original, messages) {
  const result = typeof original === "string" ? { "": original } : { ...original };
  for (const locale in messages) {
    const value = messages[locale];
    if (value?.$description || value?.$desc) result[locale] = value.$description || value.$desc;
    else if (typeof value === "string") result[locale] = value;
  }
  return result;
}
function getInner(value) {
  return value?.$value ?? value?.$inner;
}
function extractKeys(data) {
  return filterKeys(data ?? {}, (key) => !key.startsWith("$"));
}
Schema.prototype.i18n = function i18n(messages) {
  const schema = Schema(this);
  const desc = mergeDesc(schema.meta.description, messages);
  if (Object.keys(desc).length) schema.meta.description = desc;
  if (schema.dict) schema.dict = mapValues(schema.dict, (inner, key) => {
    return inner.i18n(mapValues(messages, (data) => getInner(data)?.[key] ?? data?.[key]));
  });
  if (schema.list) schema.list = schema.list.map((inner, index2) => {
    return inner.i18n(mapValues(messages, (data = {}) => {
      if (Array.isArray(getInner(data))) return getInner(data)[index2];
      if (Array.isArray(data)) return data[index2];
      return extractKeys(data);
    }));
  });
  if (schema.inner) schema.inner = schema.inner.i18n(mapValues(messages, (data) => {
    if (getInner(data)) return getInner(data);
    return extractKeys(data);
  }));
  if (schema.sKey) schema.sKey = schema.sKey.i18n(mapValues(messages, (data) => data?.$key));
  return schema;
};
Schema.prototype.extra = function extra(key, value) {
  const schema = Schema(this);
  schema.meta = {
    ...schema.meta,
    [key]: value
  };
  return schema;
};
for (const key of [
  "required",
  "disabled",
  "collapse",
  "hidden",
  "loose"
]) Object.assign(Schema.prototype, { [key](value = true) {
  const schema = Schema(this);
  schema.meta = {
    ...schema.meta,
    [key]: value
  };
  return schema;
} });
Schema.prototype.deprecated = function deprecated() {
  const schema = Schema(this);
  schema.meta.badges ||= [];
  schema.meta.badges.push({
    text: "deprecated",
    type: "danger"
  });
  return schema;
};
Schema.prototype.experimental = function experimental() {
  const schema = Schema(this);
  schema.meta.badges ||= [];
  schema.meta.badges.push({
    text: "experimental",
    type: "warning"
  });
  return schema;
};
Schema.prototype.pattern = function pattern(regexp) {
  const schema = Schema(this);
  const pattern2 = pick(regexp, ["source", "flags"]);
  schema.meta = {
    ...schema.meta,
    pattern: pattern2
  };
  return schema;
};
Schema.prototype.simplify = function simplify(value) {
  if (isVolatile(value)) value = value.get();
  if (deepEqual(value, this.meta.default, this.type === "dict")) return null;
  if (isNullable(value)) return value;
  if (this.type === "object" || this.type === "dict") {
    const result = {};
    for (const key in value) {
      const item = (this.type === "object" ? this.dict[key] : this.inner)?.simplify(value[key]);
      if (this.type === "dict" || !isNullable(item)) result[key] = item;
    }
    if (deepEqual(result, this.meta.default, this.type === "dict")) return null;
    return result;
  } else if (this.type === "array" || this.type === "tuple") {
    const result = [];
    value.forEach((value2, index2) => {
      const schema = this.type === "array" ? this.inner : this.list[index2];
      const item = schema ? schema.simplify(value2) : value2;
      result.push(item);
    });
    return result;
  } else if (this.type === "intersect") {
    const result = {};
    for (const item of this.list) Object.assign(result, item.simplify(value));
    return result;
  } else if (this.type === "union") for (const schema of this.list) try {
    Schema.resolve(value, schema, {});
    return schema.simplify(value);
  } catch {
  }
  return value;
};
Schema.prototype.toString = function toString(inline) {
  return formatters[this.type]?.(this, inline) ?? `Schema<${this.type}>`;
};
Schema.prototype.role = function role(role, extra2) {
  const schema = Schema(this);
  schema.meta = {
    ...schema.meta,
    role,
    extra: extra2
  };
  return schema;
};
for (const key of [
  "default",
  "link",
  "comment",
  "description",
  "max",
  "min",
  "step"
]) Object.assign(Schema.prototype, { [key](value) {
  const schema = Schema(this);
  schema.meta = {
    ...schema.meta,
    [key]: value
  };
  return schema;
} });
Schema.prototype.volatile = function volatile() {
  if (this.meta.volatile) throw new TypeError("volatile schema is already wrapped");
  return this.extra("volatile", true);
};
var resolvers = {};
var checkedVolatile = /* @__PURE__ */ Symbol("checked-volatile-schema");
function validateVolatileSchema(schema, path = [], blocked = false, seen = /* @__PURE__ */ new Map()) {
  const states = seen.get(schema) ?? /* @__PURE__ */ new Set();
  if (states.has(blocked)) return;
  states.add(blocked);
  seen.set(schema, states);
  if (schema.meta?.volatile && blocked) throw new ValidationError("volatile fields require a fixed object path without an enclosing volatile field", { path });
  const nested = blocked || !!schema.meta?.volatile;
  if (schema.dict) for (const [key, child] of Object.entries(schema.dict)) validateVolatileSchema(child, [...path, key], nested, seen);
  if (schema.sKey) validateVolatileSchema(schema.sKey, [...path, "<key>"], true, seen);
  if (schema.inner && (schema.type !== "lazy" || schema.inner[kSchema])) validateVolatileSchema(schema.inner, [...path, "*"], true, seen);
  if (schema.list) for (let index2 = 0; index2 < schema.list.length; index2++) validateVolatileSchema(schema.list[index2], [...path, String(index2)], true, seen);
}
Schema.extend = function extend(type, resolve2) {
  resolvers[type] = resolve2;
};
Schema.resolve = function resolve(data, schema, options = {}, strict = false) {
  if (!schema) return [data];
  if (!options[checkedVolatile]) {
    validateVolatileSchema(schema, options.path);
    options = {
      ...options,
      [checkedVolatile]: true
    };
  }
  if (schema.meta?.volatile) {
    const inner = Schema(schema);
    inner.meta = {
      ...schema.meta,
      volatile: false
    };
    const [value, adapted] = Schema.resolve(data, inner, options, strict);
    try {
      return [createVolatile(value), adapted];
    } catch (error) {
      throw new ValidationError(error instanceof Error ? error.message : String(error), options);
    }
  }
  if (options.ignore?.(data, schema)) return [data];
  if (isNullable(data) && schema.type !== "lazy") {
    if (schema.meta.required) throw new ValidationError(`missing required value`, options);
    let current = schema;
    let fallback = schema.meta.default;
    while (current?.type === "intersect" && isNullable(fallback)) {
      current = current.list[0];
      fallback = current?.meta.default;
    }
    if (isNullable(fallback)) return [data];
    data = clone(fallback);
  }
  const callback = resolvers[schema.type];
  if (!callback) throw new ValidationError(`unsupported type "${schema.type}"`, options);
  try {
    return callback(data, schema, options, strict);
  } catch (error) {
    if (!schema.meta.loose) throw error;
    return [schema.meta.default];
  }
};
Schema.from = function from(source) {
  if (isNullable(source)) return Schema.any();
  else if ([
    "string",
    "number",
    "boolean"
  ].includes(typeof source)) return Schema.const(source).required();
  else if (source[kSchema]) return source;
  else if (typeof source === "function") switch (source) {
    case String:
      return Schema.string().required();
    case Number:
      return Schema.number().required();
    case Boolean:
      return Schema.boolean().required();
    case Function:
      return Schema.function().required();
    default:
      return Schema.is(source).required();
  }
  else throw new TypeError(`cannot infer schema from ${source}`);
};
Schema.lazy = function lazy(builder) {
  const toJSON2 = () => {
    if (!schema.inner[kSchema]) {
      schema.inner = schema.builder();
      schema.inner.meta = {
        ...schema.meta,
        ...schema.inner.meta
      };
    }
    return schema.inner.toJSON();
  };
  const schema = new Schema({
    type: "lazy",
    builder,
    inner: { toJSON: toJSON2 }
  });
  return schema;
};
Schema.natural = function natural() {
  return Schema.number().step(1).min(0);
};
Schema.percent = function percent() {
  return Schema.number().step(0.01).min(0).max(1).role("slider");
};
Schema.date = function date() {
  return Schema.union([Schema.is(Date), Schema.transform(Schema.string().role("datetime"), (value, options) => {
    const date2 = new Date(value);
    if (isNaN(+date2)) throw new ValidationError(`invalid date "${value}"`, options);
    return date2;
  }, true)]);
};
Schema.regExp = function regExp(flag = "") {
  return Schema.union([Schema.is(RegExp), Schema.transform(Schema.string().role("regexp", { flag }), (value, options) => {
    try {
      return new RegExp(value, flag);
    } catch (e) {
      throw new ValidationError(e.message, options);
    }
  }, true)]);
};
Schema.arrayBuffer = function arrayBuffer(encoding) {
  return Schema.union([
    Schema.is(ArrayBuffer),
    Schema.is(SharedArrayBuffer),
    Schema.transform(Schema.any(), (value, options) => {
      if (Binary.isSource(value)) return Binary.fromSource(value);
      throw new ValidationError(`expected ArrayBufferSource but got ${value}`, options);
    }, true),
    ...encoding ? [Schema.transform(Schema.string(), (value, options) => {
      try {
        return encoding === "base64" ? Binary.fromBase64(value) : Binary.fromHex(value);
      } catch (e) {
        throw new ValidationError(e.message, options);
      }
    }, true)] : []
  ]);
};
Schema.extend("lazy", (data, schema, options, strict) => {
  if (!schema.inner[kSchema]) {
    schema.inner = schema.builder();
    schema.inner.meta = {
      ...schema.meta,
      ...schema.inner.meta
    };
    validateVolatileSchema(schema.inner, options.path, true);
  }
  return Schema.resolve(data, schema.inner, options, strict);
});
Schema.extend("any", (data) => {
  return [data];
});
Schema.extend("never", (data, _, options) => {
  throw new ValidationError(`expected nullable but got ${data}`, options);
});
Schema.extend("const", (data, { value }, options) => {
  if (deepEqual(data, value)) return [value];
  throw new ValidationError(`expected ${value} but got ${data}`, options);
});
function checkWithinRange(data, meta, description, options, skipMin = false) {
  const { max = Infinity, min = -Infinity } = meta;
  if (data > max) throw new ValidationError(`expected ${description} <= ${max} but got ${data}`, options);
  if (data < min && !skipMin) throw new ValidationError(`expected ${description} >= ${min} but got ${data}`, options);
}
Schema.extend("string", (data, { meta }, options) => {
  if (typeof data !== "string") throw new ValidationError(`expected string but got ${data}`, options);
  if (meta.pattern) {
    const regexp = new RegExp(meta.pattern.source, meta.pattern.flags);
    if (!regexp.test(data)) throw new ValidationError(`expect string to match regexp ${regexp}`, options);
  }
  checkWithinRange(data.length, meta, "string length", options);
  return [data];
});
function decimalShift(data, digits) {
  const str = data.toString();
  if (str.includes("e")) return data * Math.pow(10, digits);
  const index2 = str.indexOf(".");
  if (index2 === -1) return data * Math.pow(10, digits);
  const frac = str.slice(index2 + 1);
  const integer = str.slice(0, index2);
  if (frac.length <= digits) return +(integer + frac.padEnd(digits, "0"));
  return +(integer + frac.slice(0, digits) + "." + frac.slice(digits));
}
function isMultipleOf(data, min, step) {
  step = Math.abs(step);
  if (!/^\d+\.\d+$/.test(step.toString())) return (data - min) % step === 0;
  const index2 = step.toString().indexOf(".");
  const digits = step.toString().slice(index2 + 1).length;
  return Math.abs(decimalShift(data, digits) - decimalShift(min, digits)) % decimalShift(step, digits) === 0;
}
Schema.extend("number", (data, { meta }, options) => {
  if (typeof data !== "number") throw new ValidationError(`expected number but got ${data}`, options);
  checkWithinRange(data, meta, "number", options);
  const { step } = meta;
  if (step && !isMultipleOf(data, meta.min ?? 0, step)) throw new ValidationError(`expected number multiple of ${step} but got ${data}`, options);
  return [data];
});
Schema.extend("boolean", (data, _, options) => {
  if (typeof data === "boolean") return [data];
  throw new ValidationError(`expected boolean but got ${data}`, options);
});
Schema.extend("bitset", (data, { bits, meta }, options) => {
  let value = 0, keys = [];
  if (typeof data === "number") {
    value = data;
    for (const key in bits) if (data & bits[key]) keys.push(key);
  } else if (Array.isArray(data)) {
    keys = data;
    for (const key of keys) {
      if (typeof key !== "string") throw new ValidationError(`expected string but got ${key}`, options);
      if (key in bits) value |= bits[key];
    }
  } else throw new ValidationError(`expected number or array but got ${data}`, options);
  if (value === meta.default) return [value];
  return [value, keys];
});
Schema.extend("function", (data, _, options) => {
  if (typeof data === "function") return [data];
  throw new ValidationError(`expected function but got ${data}`, options);
});
Schema.extend("is", (data, { constructor }, options) => {
  if (typeof constructor === "function") {
    if (data instanceof constructor) return [data];
    throw new ValidationError(`expected ${constructor.name} but got ${data}`, options);
  } else {
    if (isNullable(data)) throw new ValidationError(`expected ${constructor} but got ${data}`, options);
    let prototype = Object.getPrototypeOf(data);
    while (prototype) {
      if (prototype.constructor?.name === constructor) return [data];
      prototype = Object.getPrototypeOf(prototype);
    }
    throw new ValidationError(`expected ${constructor} but got ${data}`, options);
  }
});
function property(data, key, schema, options) {
  try {
    const [value, adapted] = Schema.resolve(data[key], schema, {
      ...options,
      path: [...options.path || [], key]
    });
    if (adapted !== void 0) data[key] = adapted;
    return value;
  } catch (e) {
    if (!options?.autofix) throw e;
    delete data[key];
    return schema.meta.volatile ? createVolatile(schema.meta.default) : schema.meta.default;
  }
}
Schema.extend("array", (data, { inner, meta }, options) => {
  if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
  checkWithinRange(data.length, meta, "array length", options, !isNullable(inner.meta.default));
  return [data.map((_, index2) => property(data, index2, inner, options))];
});
Schema.extend("dict", (data, { inner, sKey }, options, strict) => {
  if (!isPlainObject(data)) throw new ValidationError(`expected object but got ${data}`, options);
  const result = {};
  for (const key in data) {
    let rKey;
    try {
      rKey = Schema.resolve(key, sKey, options)[0];
    } catch (error) {
      if (strict) continue;
      throw error;
    }
    result[rKey] = property(data, key, inner, options);
    data[rKey] = data[key];
    if (key !== rKey) delete data[key];
  }
  return [result];
});
Schema.extend("tuple", (data, { list }, options, strict) => {
  if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
  const result = list.map((inner, index2) => property(data, index2, inner, options));
  if (strict) return [result];
  result.push(...data.slice(list.length));
  return [result];
});
function merge(result, data) {
  for (const key in data) {
    if (key in result) continue;
    result[key] = data[key];
  }
}
Schema.extend("object", (data, { dict }, options, strict) => {
  if (!isPlainObject(data)) throw new ValidationError(`expected object but got ${data}`, options);
  const result = {};
  for (const key in dict) {
    const value = property(data, key, dict[key], options);
    if (!isNullable(value) || key in data) result[key] = value;
  }
  if (!strict) merge(result, data);
  return [result];
});
Schema.extend("union", (data, { list, toString: toString2 }, options, strict) => {
  const messages = [];
  for (const inner of list) try {
    return Schema.resolve(data, inner, options, strict);
  } catch (error) {
    messages.push(error);
  }
  throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
});
Schema.extend("intersect", (data, { list, toString: toString2 }, options, strict) => {
  if (!list.length) return [data];
  let result;
  for (const inner of list) {
    const value = Schema.resolve(data, inner, options, true)[0];
    if (isNullable(value)) continue;
    if (isNullable(result)) result = value;
    else if (typeof result !== typeof value) throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
    else if (typeof value === "object") merge(result ??= {}, value);
    else if (result !== value) throw new ValidationError(`expected ${toString2()} but got ${JSON.stringify(data)}`, options);
  }
  if (!strict && isPlainObject(data)) merge(result, data);
  return [result];
});
Schema.extend("transform", (data, { inner, callback, preserve }, options) => {
  const [result, adapted = data] = Schema.resolve(data, inner, options, true);
  if (preserve) return [callback(result)];
  else return [callback(result), callback(adapted)];
});
var formatters = {};
function defineMethod(name, keys, format) {
  formatters[name] = format;
  Object.assign(Schema, { [name](...args) {
    const schema = new Schema({ type: name });
    keys.forEach((key, index2) => {
      switch (key) {
        case "sKey":
          schema.sKey = args[index2] ?? Schema.string();
          break;
        case "inner":
          schema.inner = Schema.from(args[index2]);
          break;
        case "list":
          schema.list = args[index2].map(Schema.from);
          break;
        case "dict":
          schema.dict = mapValues(args[index2], Schema.from);
          break;
        case "bits":
          schema.bits = {};
          for (const key2 in args[index2]) {
            if (typeof args[index2][key2] !== "number") continue;
            schema.bits[key2] = args[index2][key2];
          }
          break;
        case "callback": {
          const callback = schema.callback = args[index2];
          callback["toJSON"] ||= () => callback.toString();
          break;
        }
        case "constructor": {
          const constructor = schema.constructor = args[index2];
          if (typeof constructor === "function") constructor["toJSON"] ||= () => constructor["name"];
          break;
        }
        default:
          schema[key] = args[index2];
      }
    });
    if (name === "object" || name === "dict") schema.meta.default = {};
    else if (name === "array" || name === "tuple") schema.meta.default = [];
    else if (name === "bitset") schema.meta.default = 0;
    return schema;
  } });
}
defineMethod("is", ["constructor"], ({ constructor }) => {
  if (typeof constructor === "function") return constructor.name;
  else return constructor;
});
defineMethod("any", [], () => "any");
defineMethod("never", [], () => "never");
defineMethod("const", ["value"], ({ value }) => typeof value === "string" ? JSON.stringify(value) : value);
defineMethod("string", [], () => "string");
defineMethod("number", [], () => "number");
defineMethod("boolean", [], () => "boolean");
defineMethod("bitset", ["bits"], () => "bitset");
defineMethod("function", [], () => "function");
defineMethod("array", ["inner"], ({ inner }) => `${inner.toString(true)}[]`);
defineMethod("dict", ["inner", "sKey"], ({ inner, sKey }) => `{ [key: ${sKey.toString()}]: ${inner.toString()} }`);
defineMethod("tuple", ["list"], ({ list }) => `[${list.map((inner) => inner.toString()).join(", ")}]`);
defineMethod("object", ["dict"], ({ dict }) => {
  if (Object.keys(dict).length === 0) return "{}";
  return `{ ${Object.entries(dict).map(([key, inner]) => {
    return `${key}${inner.meta.required ? "" : "?"}: ${inner.toString()}`;
  }).join(", ")} }`;
});
defineMethod("union", ["list"], ({ list }, inline) => {
  const result = list.map(({ toString: format }) => format()).join(" | ");
  return inline ? `(${result})` : result;
});
defineMethod("intersect", ["list"], ({ list }) => {
  return `${list.map((inner) => inner.toString(true)).join(" & ")}`;
});
defineMethod("transform", [
  "inner",
  "callback",
  "preserve"
], ({ inner }, isInner) => inner.toString(isInner));

// locale/en.json
var en_default = {
  ui: {
    estimate: "Estimated expiry · {time}",
    rates: "Rates",
    reminders: "Reminders",
    access: "Approvals & limit",
    plan: "Planner",
    price: "Current rate",
    next: "Next change",
    use: "Use this start",
    adjust: "Adjust start time",
    session: "Session",
    on: "Protection on",
    off: "Protection off",
    withProvider: "Plan with this provider"
  },
  planner: {
    title: "Plan a task",
    provider: "Provider",
    start: "Local start",
    duration: "Duration (minutes)",
    invalid: "Enter a valid local time and 1–{max} whole minutes.",
    preview: "Check schedule",
    finish: "Estimated finish",
    first: "First peak overlap",
    overlap: "Peak minutes",
    candidate: "Earliest off-peak start",
    none: "None",
    noFit: "No confirmed fit within {days} days",
    peak: "Peak",
    offPeak: "Off-peak",
    unspecified: "Peak Guard checks new calls at dispatch. Overlap measures time only. Actual billing may differ.",
    completion: "Alibaba Cloud uses response completion time. A finish at the start of a peak counts as peak, even with zero overlap.",
    reference: "DeepSeek schedule for reference only. This provider’s peak rates are unverified."
  },
  diagnosis: {
    title: "Session protection",
    close: "Close",
    profile: "Host profile",
    address: "This Harness address",
    pending: "Selecting a model…",
    unroutable: "Model route unavailable.",
    reference: "Schedule reference only. Peak Guard will not block calls.",
    unmatched: "This provider and model are outside Peak Guard coverage.",
    unconfirmed: "Host decision unconfirmed.",
    unreported: "The host did not report a decision for this route.",
    bypass: "The host bypasses protection on this route.",
    observe: "Peak · 2×. The host is in observe mode and allows calls.",
    offPeak: "Off-peak · 1×. The host allows calls.",
    referenceOn: "Reference reminders on",
    external: "Another control is locking the composer.",
    preview: "Local schedule preview"
  },
  noLead: "Off",
  protect: "Block peak model calls",
  commandCodeSchedule: "Flash 1214 follows Monday–Friday hours, including Chinese holidays on weekdays.",
  referenceTitle: "Optional reminders · DeepSeek V4.1 Flash",
  referenceHint: "Use DeepSeek’s official schedule as a reference. These providers have no verified common surcharge. Reminders never lock input or block calls.",
  referenceBadge: "Rate unverified",
  alibabaSchedule: "Eligible Flash responses are priced at completion. In-flight calls may incur peak rates. Weekends and Chinese public holidays are excluded, as for DeepSeek.",
  protectionScope: "Block new calls to official DeepSeek, Command Code Flash 1214 and eligible Alibaba Cloud Flash models, including subtasks and automation. Active calls continue. Resume tasks manually.",
  unavailable: "Model protection is unavailable in this profile.",
  readOnly: "This profile is read-only.",
  saveError: "Policy changed or could not be saved. Check the current policy before retrying.",
  coverage: "Chinese holiday calendars · {years}",
  missing: "The {year} calendar is missing. Update before January to keep warnings and input protection active.",
  expired: "Calendar unavailable for this year. Warnings and locking are disabled.",
  mode: "Composer protection",
  block: "Lock on denial",
  scope: "Lock input only on a host denial. This setting alone cannot block calls.",
  locked: "API rates are 2×. Input unlocks at {time}.",
  lockBadge: "Locked · 2×",
  unsupported: "Only warnings are available in this environment.",
  warn: "Warn",
  off: "Mute reminders",
  lead: "Advance notice",
  before: "{n} min before",
  soon: "Peak soon",
  advance: "API rates double at {time}.",
  advanceSchedule: "DeepSeek peak hours start at {time}. Pricing for this connection is unverified.",
  local: "Saved locally for this Harness address.",
  temporary: "Storage unavailable. Changes apply to this window only.",
  meta: {
    title: "Peak Guard",
    description: "Compare current rates and the next change in local time."
  },
  peak: "Peak · 2×",
  offPeak: "Off-peak · 1×",
  unknown: "Holiday calendar unavailable",
  start: "Peak starts",
  end: "Peak ends",
  expiry: "Calendar coverage ends",
  holiday: "Chinese public holiday",
  official: "API rates are 2× until {time}.",
  schedule: "DeepSeek peak hours end at {time}. Pricing for this connection is unverified.",
  minutes: "{n} min left",
  short: "Peak",
  weekend: "Weekend",
  checking: "Checking policy",
  denied: "The host blocks model calls until {time}.",
  deniedBadge: "Calls blocked",
  exception: "Allow this session",
  revoke: "Revoke",
  consent: "Allow multiple calls to this model in this session only. Peak rates may apply (2×).\nChild sessions stay blocked.\nEnds by {time}.",
  duration: "Duration",
  period: "{n} min",
  untilEnd: "Until peak ends ({time})",
  cancel: "Cancel",
  confirm: "Allow multiple calls",
  changeConflict: "Settings or approvals changed. Review the latest state.",
  changePermission: "Check profile owner and write permissions.",
  changeSession: "Check the active session and selected model.",
  changeWindow: "Peak window changed. Check the schedule.",
  changeLimit: "Limit reached. Check the remaining calls.",
  changeChecking: "Checking the host…",
  changeUnknown: "Outcome unknown. Review the current state before trying again.",
  changeMatched: "Last check matched the requested state.",
  changeError: "Change unconfirmed. Check status again.",
  allowed: "Calls allowed in this session until {time}. Peak rates may apply (2×).",
  allowedBadge: "Allowed · 2×",
  onceOption: "Next model call only",
  onceConsent: "Allow the next eligible call to this model in this session. Peak rates may apply (2×).\nAn automatic call may use it first.\nOne message may need several calls.\nA failed dispatch still uses the approval.\nExpires at {time}.",
  onceConfirm: "Allow one call",
  onceAllowed: "Next model call only. Expires at {time}. Peak rates may apply (2×).",
  onceBadge: "1 call · 2×",
  quota: "Shared call limit from next peak",
  quotaHint: "0 means unlimited. Sessions share a separate allowance for each Beijing morning and afternoon peak.\nOnly exception calls count. Tokens and charges have no limit here.",
  unlimited: "Unlimited this peak",
  saveQuota: "Save shared limit",
  balance: "{n} of {max} shared calls left",
  quotaError: "Exceptions paused. Check the profile quota record and host clock.",
  paused: "Exceptions paused",
  empty: "Limit reached",
  approvals: "Session approvals",
  noApprovals: "No current approvals.",
  timed: "Timed access",
  expiresAt: "Expires at {time}",
  revokeHint: "Revocation applies across all windows in this profile.\nIn-flight calls continue and spent quota stays spent.",
  revokeAll: "Revoke all",
  confirmAll: "Revoke all {n} approvals?",
  language: "Language",
  auto: "Auto",
  dispatch: "Peak Guard stopped this model request before dispatch. Retry manually after {time} or turn off model protection in Settings → Peak Guard.",
  todayPeak: "Peak hours today"
};

// locale/ko.json
var ko_default = {
  ui: {
    estimate: "예상 만료 · {time}",
    rates: "요금 비교",
    reminders: "알림 설정",
    access: "예외와 한도",
    plan: "작업 계획",
    price: "현재 요금",
    next: "다음 전환",
    use: "이 시각으로 변경",
    adjust: "시작 시각 이동",
    session: "세션",
    on: "호출 보호 켜짐",
    off: "호출 보호 꺼짐",
    withProvider: "이 공급자로 작업 시간 확인"
  },
  planner: {
    title: "작업 시간 미리보기",
    provider: "공급자",
    start: "시작 시각(현지)",
    duration: "예상 소요 시간(분)",
    invalid: "유효한 현지 시각과 1~{max}분 사이의 정수를 입력하세요.",
    preview: "시간표 확인",
    finish: "예상 종료",
    first: "첫 피크 겹침",
    overlap: "피크와 겹치는 시간(분)",
    candidate: "가장 이른 비피크 시작 후보",
    none: "없음",
    noFit: "{days}일 내 가능한 구간을 확인할 수 없습니다",
    peak: "피크",
    offPeak: "비피크",
    unspecified: "피크 가드는 새 호출을 전송할 때 차단 여부를 판단합니다. 겹치는 시간만으로 실제 청구액을 알 수 없습니다.",
    completion: "Alibaba Cloud는 응답 종료 시각을 기준으로 과금합니다. 겹친 시간이 0분이어도 피크 시작 정각에 끝나면 피크 요금이 적용됩니다.",
    reference: "DeepSeek 공식 시간표를 참고용으로 표시합니다. 이 공급자의 피크 요금은 확인되지 않았습니다."
  },
  diagnosis: {
    title: "세션 보호 상태",
    close: "닫기",
    profile: "호스트 프로필 전체",
    address: "현재 하네스 주소",
    pending: "모델 선택 중입니다.",
    unroutable: "모델 연결 경로를 사용할 수 없습니다.",
    reference: "일정 참고용입니다. 피크 가드는 호출을 차단하지 않습니다.",
    unmatched: "이 공급자와 모델 조합은 보호 대상이 아닙니다.",
    unconfirmed: "호스트 판정을 확인하지 못했습니다.",
    unreported: "호스트가 이 경로의 판정을 제공하지 않았습니다.",
    bypass: "호스트가 이 경로를 차단 대상에서 제외했습니다.",
    observe: "피크 시간 · 2배 요금입니다. 호스트가 관찰 모드라 호출을 허용합니다.",
    offPeak: "비피크 시간 · 기본 요금입니다. 호스트가 호출을 허용합니다.",
    referenceOn: "참고 알림 켜짐",
    external: "다른 기능이 입력창을 잠그고 있습니다.",
    preview: "로컬 시간표 미리보기"
  },
  noLead: "끔",
  protect: "피크 시간 모델 호출 차단",
  commandCodeSchedule: "Flash 1214는 월~금에 적용됩니다. 중국 공휴일도 평일이면 포함합니다.",
  referenceTitle: "선택 알림 · DeepSeek V4.1 Flash",
  referenceHint: "아래 공급자는 공통 할증 시간표가 확인되지 않았습니다. 선택하면 DeepSeek 공식 시간표를 참고용으로만 표시합니다. 입력과 호출은 차단하지 않습니다.",
  referenceBadge: "요금 미확인",
  alibabaSchedule: "지원되는 Flash 모델은 응답이 끝날 때 요금이 정해집니다. 진행 중에도 할증될 수 있습니다. DeepSeek과 같이 중국 공휴일과 주말은 제외합니다.",
  protectionScope: "DeepSeek 공식 경로, Command Code Flash 1214, Alibaba Cloud 지원 Flash 모델의 새 호출을 막습니다. 하위 작업과 자동화도 포함합니다. 진행 중인 호출은 계속되며 작업은 직접 재개해야 합니다.",
  unavailable: "이 프로필에서는 모델 호출 보호 설정을 사용할 수 없습니다.",
  readOnly: "이 프로필은 읽기 전용입니다.",
  saveError: "정책이 변경됐거나 저장에 실패했습니다. 현재 설정을 확인한 뒤 다시 시도하세요.",
  coverage: "중국 공휴일 달력 · {years}년",
  missing: "{year}년 달력이 없습니다. 내년에도 경고와 입력 보호를 사용하려면 연말 전에 업데이트하세요.",
  expired: "올해 달력이 없어 경고와 입력 잠금을 적용하지 않습니다.",
  mode: "입력창 보호",
  block: "차단 시 입력 잠금",
  scope: "호스트가 호출을 거부할 때만 입력을 잠급니다. 이 설정만으로 호출을 막을 수는 없습니다.",
  locked: "API 요금이 2배인 시간입니다. {time}부터 다시 입력할 수 있습니다.",
  lockBadge: "잠금 · 2×",
  unsupported: "이 환경에서는 경고만 표시됩니다.",
  warn: "경고",
  off: "선택 알림 끔",
  lead: "사전 알림",
  before: "{n}분 전",
  soon: "피크 임박",
  advance: "{time}부터 API 요금이 2배가 됩니다.",
  advanceSchedule: "DeepSeek 피크 시간이 {time}에 시작됩니다. 현재 연결의 요금은 확인되지 않았습니다.",
  local: "이 Harness 주소에만 저장됩니다.",
  temporary: "저장할 수 없어 현재 창에서만 적용됩니다.",
  meta: {
    title: "피크 가드",
    description: "현재 요금과 다음 전환 시각을 현지 시간으로 비교합니다."
  },
  peak: "피크 시간 · 2배",
  offPeak: "일반 시간 · 1배",
  unknown: "공휴일 달력 없음",
  start: "피크 시작",
  end: "피크 종료",
  expiry: "달력 적용 종료",
  holiday: "중국 공휴일",
  official: "지금은 API 요금이 2배입니다. {time}에 종료됩니다.",
  schedule: "DeepSeek 피크 시간은 {time}까지입니다. 현재 연결의 요금은 확인되지 않았습니다.",
  minutes: "{n}분 남음",
  short: "피크",
  weekend: "주말",
  checking: "정책 확인 중",
  denied: "호스트가 {time}까지 모델 호출을 차단합니다.",
  deniedBadge: "호출 차단",
  exception: "이 세션만 허용",
  revoke: "허용 철회",
  consent: "이 세션에서 위 모델을 여러 번 호출하도록 허용합니다. 피크 요금(2배)이 적용될 수 있습니다.\n하위 세션은 제외되며 늦어도 {time}에 종료됩니다.",
  duration: "허용 시간",
  period: "{n}분",
  untilEnd: "피크 종료까지 ({time})",
  cancel: "취소",
  confirm: "여러 호출 허용",
  changeConflict: "설정이나 승인이 변경됐습니다. 최신 상태를 확인하세요.",
  changePermission: "프로필 소유자와 쓰기 권한을 확인하세요.",
  changeSession: "활성 세션과 선택한 모델을 확인하세요.",
  changeWindow: "피크 구간이 바뀌었습니다. 시간표를 확인하세요.",
  changeLimit: "한도를 소진했습니다. 남은 호출 수를 확인하세요.",
  changeChecking: "호스트에서 적용 여부 확인 중…",
  changeUnknown: "결과를 확인할 수 없습니다. 다시 시도하기 전에 현재 상태를 확인하세요.",
  changeMatched: "조회 시점에 요청한 상태와 일치했습니다.",
  changeError: "변경을 확인하지 못했습니다. 상태를 다시 확인하세요.",
  allowed: "{time}까지 이 세션의 모델 호출을 허용합니다. 피크 요금(2배)이 적용될 수 있습니다.",
  allowedBadge: "허용 중 · 2×",
  onceOption: "다음 모델 호출 1건",
  onceConsent: "이 세션에서 위 모델의 다음 호출 1건을 허용합니다. 피크 요금(2배)이 적용될 수 있습니다.\n자동 호출이 먼저 사용할 수 있으며, 메시지 하나에 여러 호출이 필요할 수 있습니다.\n호출을 넘긴 뒤 실패해도 다시 허용되지 않습니다.\n미사용 시 {time}에 만료됩니다.",
  onceConfirm: "1건만 허용",
  onceAllowed: "{time}까지 다음 모델 호출 1건만 허용합니다. 피크 요금(2배)이 적용될 수 있습니다.",
  onceBadge: "1건 대기 · 2×",
  quota: "다음 피크부터 적용할 공동 호출 한도",
  quotaHint: "0은 무제한입니다. 베이징 오전·오후 피크마다 프로필 세션이 한도를 공유합니다.\n예외 호출 횟수만 세며 토큰·금액은 제한하지 않습니다.",
  unlimited: "이번 피크는 무제한",
  saveQuota: "공동 한도 저장",
  balance: "공동 {max}건 중 {n}건 남음",
  quotaError: "공동 한도 기록을 확인할 수 없어 예외 허용을 중지했습니다. 프로필 저장소와 호스트 시계를 확인하세요.",
  paused: "예외 중지",
  empty: "공동 한도 소진",
  approvals: "세션별 예외",
  noApprovals: "현재 등록된 예외가 없습니다.",
  timed: "시간제 허용",
  expiresAt: "{time} 만료",
  revokeHint: "이 프로필의 모든 창에 적용됩니다.\n진행 중 호출은 계속되며 사용한 한도는 복구되지 않습니다.",
  revokeAll: "전체 철회",
  confirmAll: "예외 {n}건을 모두 철회할까요?",
  language: "언어",
  auto: "자동",
  dispatch: "피크 가드가 모델 요청을 전송하기 전에 차단했습니다. {time} 이후 직접 재시도하거나 설정 → 피크 가드에서 모델 호출 차단을 해제하세요.",
  todayPeak: "오늘 피크"
};

// locale/zh.json
var zh_default = {
  ui: {
    estimate: "预计到期 · {time}",
    rates: "费率对比",
    reminders: "提醒设置",
    access: "例外与限额",
    plan: "任务规划",
    price: "当前费率",
    next: "下次变化",
    use: "使用此开始时间",
    adjust: "调整开始时间",
    session: "会话",
    on: "保护已开启",
    off: "保护已关闭",
    withProvider: "使用此供应商规划任务"
  },
  planner: {
    title: "任务时间预览",
    provider: "服务商",
    start: "本地开始时间",
    duration: "预计时长（分钟）",
    invalid: "请输入有效的本地时间和 1 至 {max} 之间的整数分钟。",
    preview: "查看时段",
    finish: "预计结束",
    first: "首次与高峰重叠",
    overlap: "重叠分钟数",
    candidate: "最早可用的非高峰开始时间",
    none: "无",
    noFit: "未来 {days} 天内未找到可确认的时段",
    peak: "高峰",
    offPeak: "非高峰",
    unspecified: "插件在发出新请求时判断是否拦截。重叠时长不能用来确定实际费用。",
    completion: "阿里云按响应结束时间计费。即使重叠为零分钟，在高峰开始时结束也按高峰计费。",
    reference: "仅供参考，使用 DeepSeek 官方时间表。此服务商的高峰费率尚未确认。"
  },
  diagnosis: {
    title: "会话保护状态",
    close: "关闭",
    profile: "整个主机配置",
    address: "当前 Harness 地址",
    pending: "正在选择模型…",
    unroutable: "模型路由不可用。",
    reference: "仅供参考，插件不会拦截调用。",
    unmatched: "该服务商和模型组合不在保护范围内。",
    unconfirmed: "无法确认主机判定。",
    unreported: "主机未提供此路由的判定。",
    bypass: "主机对此路由不执行拦截。",
    observe: "高峰时段 · 双倍费率。主机处于观察模式，允许调用。",
    offPeak: "非高峰时段 · 正常费率。主机允许调用。",
    referenceOn: "参考提醒已开启",
    external: "其他功能锁定了输入框。",
    preview: "本地时间表预览"
  },
  noLead: "关闭",
  protect: "高峰时段阻止模型调用",
  commandCodeSchedule: "Flash 1214 适用周一至周五的时段，包括工作日的中国法定节假日。",
  referenceTitle: "可选提醒 · DeepSeek V4.1 Flash",
  referenceHint: "以下服务商未确认统一的高峰加价时段。仅参考 DeepSeek 官方时间表提醒，不锁定输入或拦截调用。",
  referenceBadge: "费率未确认",
  alibabaSchedule: "支持的 Flash 模型按响应结束时间计费，进行中的调用也可能加价。与 DeepSeek 一样，周末及中国法定节假日除外。",
  protectionScope: "拦截 DeepSeek 官方、Command Code Flash 1214 和阿里云适用 Flash 模型的新调用，包括子任务和自动化。已发出的调用继续执行，任务需手动恢复。",
  unavailable: "当前配置不支持模型调用保护。",
  readOnly: "当前配置为只读。",
  saveError: "策略已更改或保存失败，请确认当前设置后重试。",
  coverage: "中国节假日日历 · {years}",
  missing: "尚无 {year} 年日历。请在年底前更新以继续使用提醒和输入保护。",
  expired: "缺少今年的日历，已暂停提醒和输入保护。",
  mode: "输入框保护",
  block: "拦截时锁定输入",
  scope: "仅在主机拒绝调用时锁定输入。此设置本身无法拦截调用。",
  locked: "当前 API 价格为 2 倍，{time} 恢复输入。",
  lockBadge: "已锁定 · 2×",
  unsupported: "当前环境仅支持提醒。",
  warn: "提醒",
  off: "关闭可选提醒",
  lead: "提前提醒",
  before: "提前 {n} 分钟",
  soon: "即将进入高峰",
  advance: "{time} 起 API 价格将翻倍。",
  advanceSchedule: "DeepSeek 高峰时段将于 {time} 开始。当前连接的价格尚未确认。",
  local: "设置仅保存在此 Harness 地址。",
  temporary: "无法保存，更改仅在当前窗口生效。",
  meta: {
    title: "高峰守卫",
    description: "按本地时间比较当前费率和下次切换时间。"
  },
  peak: "高峰时段 · 2 倍",
  offPeak: "空闲时段 · 1 倍",
  unknown: "缺少节假日数据",
  start: "高峰开始",
  end: "高峰结束",
  expiry: "日历截止",
  holiday: "中国法定节假日",
  official: "当前 API 价格为 2 倍，{time} 结束。",
  schedule: "DeepSeek 高峰时段于 {time} 结束。当前连接的价格尚未确认。",
  minutes: "剩余 {n} 分钟",
  short: "高峰",
  weekend: "周末",
  checking: "正在确认策略",
  denied: "主机已阻止模型调用，{time} 解除。",
  deniedBadge: "已阻止调用",
  exception: "仅允许此会话",
  revoke: "撤销",
  consent: "仅允许此会话中的上述模型多次调用，可能适用高峰费率（双倍）。\n子会话仍受保护，最迟于 {time} 结束。",
  duration: "允许时长",
  period: "{n} 分钟",
  untilEnd: "至高峰结束（{time}）",
  cancel: "取消",
  confirm: "允许多次调用",
  changeConflict: "设置或授权已更改，请查看最新状态。",
  changePermission: "请检查配置所有者及写入权限。",
  changeSession: "请检查当前会话和所选模型。",
  changeWindow: "高峰时段已变化，请查看时间表。",
  changeLimit: "额度已用完，请检查剩余调用次数。",
  changeChecking: "正在向主机核实…",
  changeUnknown: "结果未知，请先检查当前状态再重试。",
  changeMatched: "上次查询的状态与请求一致。",
  changeError: "无法确认更改，请重新检查状态。",
  allowed: "此会话允许调用至 {time}，可能适用高峰费率（双倍）。",
  allowedBadge: "已允许 · 2×",
  onceOption: "仅下一次模型调用",
  onceConsent: "仅允许此会话中上述模型的下一次符合条件的调用，可能适用高峰费率（双倍）。\n自动调用可能先使用许可，一条消息可能需要多次调用。\n发出后即使失败也消耗许可。\n未使用时于 {time} 到期。",
  onceConfirm: "仅允许一次",
  onceAllowed: "仅允许下一次模型调用，许可于 {time} 到期。可能适用高峰费率（双倍）。",
  onceBadge: "剩余一次 · 2×",
  quota: "下次高峰起的共享调用上限",
  quotaHint: "0 表示不限次数。此配置下的会话共享上限，北京时间上午和下午的高峰分别计数。\n仅统计例外放行的调用次数，不限制令牌数或费用。",
  unlimited: "本次高峰不限次数",
  saveQuota: "保存共享上限",
  balance: "共享剩余 {n}/{max} 次",
  quotaError: "例外许可已暂停，请检查配置存储和主机时间。",
  paused: "例外已暂停",
  empty: "共享额度已用完",
  approvals: "会话许可",
  noApprovals: "当前没有许可。",
  timed: "限时许可",
  expiresAt: "{time} 到期",
  revokeHint: "撤销对本配置的所有窗口生效。\n进行中的调用会继续，已用额度不会返还。",
  revokeAll: "全部撤销",
  confirmAll: "撤销全部 {n} 项许可？",
  language: "语言",
  auto: "自动",
  dispatch: "高峰守卫已在发送前阻止此模型请求。请在 {time} 后手动重试，或在设置 → 高峰守卫中关闭模型调用保护。",
  todayPeak: "今日高峰"
};

// locale/hi.json
var hi_default = {
  ui: {
    estimate: "अनुमानित समाप्ति · {time}",
    rates: "दरें",
    reminders: "सूचनाएँ",
    access: "अनुमति और सीमा",
    plan: "योजना",
    price: "मौजूदा दर",
    next: "अगला बदलाव",
    use: "इस समय से शुरू करें",
    adjust: "शुरू होने का समय बदलें",
    session: "सत्र",
    on: "सुरक्षा चालू",
    off: "सुरक्षा बंद",
    withProvider: "इस प्रदाता के साथ योजना बनाएँ"
  },
  planner: {
    title: "कार्य की योजना",
    provider: "प्रदाता",
    start: "स्थानीय आरंभ समय",
    duration: "अवधि (मिनट)",
    invalid: "सही स्थानीय समय और 1 से {max} तक पूरे मिनट दर्ज करें।",
    preview: "समय सारणी जाँचें",
    finish: "अनुमानित समाप्ति",
    first: "पीक से पहला टकराव",
    overlap: "पीक में मिनट",
    candidate: "पीक से बाहर सबसे जल्दी शुरुआत",
    none: "कोई नहीं",
    noFit: "{days} दिनों में उपयुक्त समय की पुष्टि नहीं हुई",
    peak: "पीक",
    offPeak: "पीक से बाहर",
    unspecified: "Peak Guard नई कॉल भेजते समय जाँच करता है। पीक में बिताए समय से वास्तविक शुल्क तय नहीं होता।",
    completion: "Alibaba Cloud जवाब समाप्त होने के समय के अनुसार शुल्क लेता है। पीक शुरू होते ही जवाब समाप्त हो तो शून्य मिनट के बावजूद पीक दर लागू होती है।",
    reference: "केवल संदर्भ के लिए DeepSeek की समय सारणी। इस प्रदाता की पीक दरों की पुष्टि नहीं हुई है।"
  },
  diagnosis: {
    title: "सत्र की सुरक्षा",
    close: "बंद करें",
    profile: "पूरी होस्ट प्रोफ़ाइल",
    address: "इस Harness पते पर",
    pending: "मॉडल चुना जा रहा है…",
    unroutable: "मॉडल का रूट उपलब्ध नहीं है।",
    reference: "समय केवल संदर्भ के लिए है। पीक गार्ड कॉल नहीं रोकेगा।",
    unmatched: "यह प्रदाता और मॉडल सुरक्षा के दायरे से बाहर हैं।",
    unconfirmed: "होस्ट के निर्णय की पुष्टि नहीं हुई।",
    unreported: "होस्ट ने इस रूट का निर्णय नहीं दिया।",
    bypass: "होस्ट इस रूट पर रोक नहीं लगाता।",
    observe: "पीक समय · दोगुनी दर। होस्ट निगरानी मोड में कॉल की अनुमति देता है।",
    offPeak: "गैर-पीक समय · सामान्य दर। होस्ट कॉल की अनुमति देता है।",
    referenceOn: "संदर्भ सूचनाएँ चालू हैं",
    external: "किसी अन्य सुविधा ने इनपुट लॉक किया है।",
    preview: "स्थानीय समय-सारिणी का पूर्वावलोकन"
  },
  noLead: "बंद",
  protect: "पीक समय में मॉडल कॉल रोकें",
  commandCodeSchedule: "Flash 1214 पर सोमवार से शुक्रवार के समय लागू हैं, भले ही उस दिन चीन में छुट्टी हो।",
  referenceTitle: "वैकल्पिक सूचनाएँ · DeepSeek V4.1 Flash",
  referenceHint: "इन प्रदाताओं के लिए एक समान अतिरिक्त शुल्क की पुष्टि नहीं हुई है। केवल DeepSeek के आधिकारिक समय की सूचना मिलेगी। इनपुट और कॉल नहीं रुकेंगे।",
  referenceBadge: "दर अपुष्ट",
  alibabaSchedule: "समर्थित Flash मॉडल का शुल्क जवाब समाप्त होने पर तय होता है। जारी कॉल पर भी पीक दर लग सकती है। DeepSeek की तरह सप्ताहांत और चीनी सार्वजनिक छुट्टियाँ शामिल नहीं हैं।",
  protectionScope: "आधिकारिक DeepSeek, Command Code Flash 1214 और Alibaba Cloud के समर्थित Flash मॉडल की नई कॉल रोकें। उपकार्य और स्वचालन भी शामिल हैं। जारी कॉल चलती रहेंगी। कार्य स्वयं फिर शुरू करें।",
  unavailable: "इस प्रोफ़ाइल में मॉडल कॉल की सुरक्षा उपलब्ध नहीं है।",
  readOnly: "इस प्रोफ़ाइल में बदलाव नहीं किए जा सकते।",
  saveError: "नीति बदल गई है या सहेजी नहीं जा सकी। दोबारा कोशिश करने से पहले मौजूदा नीति जाँचें।",
  coverage: "चीन की छुट्टियों के कैलेंडर · {years}",
  missing: "{year} का कैलेंडर उपलब्ध नहीं है। चेतावनियाँ और इनपुट लॉक चालू रखने के लिए जनवरी से पहले अपडेट करें।",
  expired: "इस साल का कैलेंडर उपलब्ध नहीं है। चेतावनियाँ और इनपुट लॉक बंद हैं।",
  mode: "चैट इनपुट की सुरक्षा",
  block: "कॉल रोके जाने पर इनपुट लॉक करें",
  scope: "होस्ट के कॉल रोकने पर ही इनपुट लॉक होता है। अकेले यह सेटिंग कॉल नहीं रोकती।",
  locked: "API की दर दोगुनी है। इनपुट {time} बजे खुलेगा।",
  lockBadge: "लॉक · 2×",
  unsupported: "यहाँ केवल चेतावनियाँ उपलब्ध हैं।",
  warn: "चेतावनी दें",
  off: "रिमाइंडर बंद करें",
  lead: "पहले से सूचना दें",
  before: "{n} मिनट पहले",
  soon: "पीक समय जल्द शुरू होगा",
  advance: "API की दर {time} बजे दोगुनी हो जाएगी।",
  advanceSchedule: "DeepSeek का पीक समय {time} बजे शुरू होगा। इस कनेक्शन की दर की पुष्टि नहीं हुई है।",
  local: "इस Harness पते के लिए स्थानीय रूप से सहेजा गया।",
  temporary: "स्टोरेज उपलब्ध नहीं है। बदलाव सिर्फ़ इस विंडो में लागू होंगे।",
  meta: {
    title: "पीक गार्ड",
    description: "स्थानीय समय में मौजूदा दर और अगले बदलाव की तुलना करें।"
  },
  peak: "पीक समय · 2×",
  offPeak: "सामान्य समय · 1×",
  unknown: "छुट्टियों का कैलेंडर उपलब्ध नहीं है",
  start: "पीक समय शुरू",
  end: "पीक समय समाप्त",
  expiry: "कैलेंडर की वैधता समाप्त",
  holiday: "चीन में सार्वजनिक अवकाश",
  official: "{time} बजे तक API की दर दोगुनी है।",
  schedule: "DeepSeek का पीक समय {time} बजे समाप्त होगा। इस कनेक्शन की दर की पुष्टि नहीं हुई है।",
  minutes: "{n} मिनट शेष",
  short: "पीक समय",
  weekend: "सप्ताहांत",
  checking: "नीति जाँची जा रही है",
  denied: "होस्ट ने {time} बजे तक मॉडल कॉल रोक दी हैं।",
  deniedBadge: "कॉल बंद",
  exception: "इस सत्र को अनुमति दें",
  revoke: "अनुमति वापस लें",
  consent: "केवल इस सत्र में इस मॉडल को कई कॉल की अनुमति दें। पीक दर (2×) लग सकती है।\nउप-सत्रों में कॉल बंद रहेंगी।\nअनुमति अधिकतम {time} बजे तक रहेगी।",
  duration: "अवधि",
  period: "{n} मिनट",
  untilEnd: "पीक समय समाप्त होने तक ({time})",
  cancel: "रद्द करें",
  confirm: "कई कॉल की अनुमति दें",
  changeConflict: "सेटिंग या अनुमति बदली है। नई स्थिति जाँचें।",
  changePermission: "प्रोफ़ाइल का स्वामित्व और लिखने की अनुमति जाँचें।",
  changeSession: "सक्रिय सत्र और चुना गया मॉडल जाँचें।",
  changeWindow: "पीक अवधि बदल गई है। समय सारणी देखें।",
  changeLimit: "सीमा पूरी हुई। बची हुई कॉल देखें।",
  changeChecking: "होस्ट से पुष्टि हो रही है…",
  changeUnknown: "परिणाम अज्ञात है। फिर कोशिश करने से पहले स्थिति जाँचें।",
  changeMatched: "पिछली जाँच में स्थिति अनुरोध से मेल खाती थी।",
  changeError: "बदलाव की पुष्टि नहीं हुई। स्थिति फिर से जाँचें।",
  allowed: "इस सत्र में {time} बजे तक कॉल की अनुमति है। पीक दर (2×) लग सकती है।",
  allowedBadge: "अनुमति है · 2×",
  onceOption: "केवल अगली मॉडल कॉल",
  onceConsent: "इस सत्र में इस मॉडल की अगली पात्र कॉल को अनुमति दें। पीक दर (2×) लग सकती है।\nकोई स्वचालित कॉल पहले इस अनुमति का उपयोग कर सकती है।\nएक संदेश के लिए कई कॉल लग सकती हैं।\nअनुरोध भेजने के बाद कॉल विफल होने पर भी अनुमति खर्च हो जाती है।\nअनुमति {time} बजे समाप्त होगी।",
  onceConfirm: "एक कॉल की अनुमति दें",
  onceAllowed: "केवल अगली मॉडल कॉल की अनुमति है। अनुमति {time} बजे समाप्त होगी। पीक दर (2×) लग सकती है।",
  onceBadge: "1 कॉल · 2×",
  quota: "अगले पीक समय से साझा कॉल सीमा",
  quotaHint: "0 का अर्थ है कोई सीमा नहीं। प्रोफ़ाइल के सभी सत्र सीमा साझा करते हैं। बीजिंग की सुबह और दोपहर की पीक अलग गिनी जाती हैं।\nकेवल अनुमति से हुई कॉल गिनी जाती हैं। टोकन या शुल्क पर कोई सीमा नहीं लगती।",
  unlimited: "इस पीक समय में कोई सीमा नहीं है",
  saveQuota: "साझा सीमा सहेजें",
  balance: "साझा सीमा · {max} में से {n} कॉल शेष",
  quotaError: "विशेष अनुमतियाँ रोकी गई हैं। प्रोफ़ाइल का कोटा रिकॉर्ड और होस्ट की घड़ी जाँचें।",
  paused: "अनुमतियाँ रुकी हैं",
  empty: "सीमा पूरी हुई",
  approvals: "सत्र की अनुमतियाँ",
  noApprovals: "अभी कोई अनुमति नहीं है।",
  timed: "सीमित समय की अनुमति",
  expiresAt: "{time} बजे समाप्त",
  revokeHint: "अनुमति वापस लेने का असर इस प्रोफ़ाइल की सभी विंडो पर होगा।\nजारी कॉल चलती रहेंगी और इस्तेमाल किया गया कोटा वापस नहीं मिलेगा।",
  revokeAll: "सभी वापस लें",
  confirmAll: "क्या सभी {n} अनुमतियाँ वापस लें?",
  language: "भाषा",
  auto: "स्वचालित",
  dispatch: "पीक गार्ड ने अनुरोध भेजने से पहले ही रोक दिया। {time} के बाद खुद दोबारा कोशिश करें या सेटिंग्स → पीक गार्ड में मॉडल कॉल की सुरक्षा बंद करें।",
  todayPeak: "आज का पीक समय"
};

// locale/es.json
var es_default = {
  ui: {
    estimate: "Caducidad prevista · {time}",
    rates: "Tarifas",
    reminders: "Avisos",
    access: "Permisos y límite",
    plan: "Planificar",
    price: "Tarifa actual",
    next: "Próximo cambio",
    use: "Usar este inicio",
    adjust: "Ajustar inicio",
    session: "Sesión",
    on: "Protección activa",
    off: "Protección inactiva",
    withProvider: "Planificar con este proveedor"
  },
  planner: {
    title: "Planificar una tarea",
    provider: "Proveedor",
    start: "Inicio local",
    duration: "Duración (minutos)",
    invalid: "Introduce una hora local válida y entre 1 y {max} minutos enteros.",
    preview: "Consultar horario",
    finish: "Fin estimado",
    first: "Primera coincidencia con hora punta",
    overlap: "Minutos en hora punta",
    candidate: "Primer inicio posible fuera de hora punta",
    none: "Ninguna",
    noFit: "Sin intervalo confirmado en {days} días",
    peak: "Hora punta",
    offPeak: "Fuera de hora punta",
    unspecified: "Peak Guard comprueba cada llamada al enviarla. El tiempo en hora punta no determina la factura real.",
    completion: "Alibaba Cloud cobra según el fin de la respuesta. Terminar al inicio de la hora punta cuenta como hora punta aunque coincidan cero minutos.",
    reference: "Horario de DeepSeek solo como referencia. Las tarifas punta de este proveedor no están verificadas."
  },
  diagnosis: {
    title: "Protección de la sesión",
    close: "Cerrar",
    profile: "Todo el perfil del servidor",
    address: "Esta dirección de Harness",
    pending: "Seleccionando modelo…",
    unroutable: "Ruta del modelo no disponible.",
    reference: "Horario orientativo. Peak Guard no bloquea llamadas.",
    unmatched: "Este proveedor y modelo quedan fuera de la protección.",
    unconfirmed: "No se pudo confirmar la decisión del servidor.",
    unreported: "El servidor no informó de la decisión para esta ruta.",
    bypass: "El servidor excluye esta ruta de la protección.",
    observe: "Hora punta · 2×. El servidor está en modo de observación y permite las llamadas.",
    offPeak: "Hora valle · 1×. El servidor permite las llamadas.",
    referenceOn: "Avisos orientativos activados",
    external: "Otra función bloquea la escritura.",
    preview: "Vista previa del horario local"
  },
  noLead: "Desactivado",
  protect: "Bloquear llamadas al modelo en horas punta",
  commandCodeSchedule: "Flash 1214 aplica el horario de lunes a viernes, incluidos los festivos chinos entre semana.",
  referenceTitle: "Avisos opcionales · DeepSeek V4.1 Flash",
  referenceHint: "No se ha confirmado un recargo común para estos proveedores. Se muestra el horario oficial de DeepSeek como referencia, sin bloquear la escritura ni las llamadas.",
  referenceBadge: "Tarifa sin verificar",
  alibabaSchedule: "Los modelos Flash compatibles se facturan al finalizar la respuesta. Una llamada en curso puede tener recargo. Se excluyen fines de semana y festivos chinos, igual que en DeepSeek.",
  protectionScope: "Bloquea nuevas llamadas a DeepSeek oficial, Command Code Flash 1214 y modelos Flash compatibles de Alibaba Cloud, incluidas subtareas y automatizaciones. Las llamadas en curso continúan. Reanuda las tareas manualmente.",
  unavailable: "La protección de llamadas no está disponible en este perfil.",
  readOnly: "Este perfil es de solo lectura.",
  saveError: "La política cambió o no se pudo guardar. Revísala antes de volver a intentarlo.",
  coverage: "Calendarios de festivos de China · {years}",
  missing: "Falta el calendario de {year}. Actualiza antes de enero para mantener los avisos y el bloqueo de escritura.",
  expired: "No hay calendario para este año. Los avisos y el bloqueo están desactivados.",
  mode: "Protección del chat",
  block: "Bloquear si se deniega",
  scope: "La entrada se bloquea solo si el servidor rechaza la llamada. Este ajuste por sí solo no bloquea llamadas.",
  locked: "La tarifa de la API se ha duplicado. Podrás escribir a las {time}.",
  lockBadge: "Bloqueado · 2×",
  unsupported: "En este entorno solo se admiten avisos.",
  warn: "Avisar",
  off: "Silenciar recordatorios",
  lead: "Aviso previo",
  before: "{n} min antes",
  soon: "Pronto, hora punta",
  advance: "La tarifa de la API se duplica a las {time}.",
  advanceSchedule: "La hora punta de DeepSeek comienza a las {time}. No se ha verificado la tarifa de esta conexión.",
  local: "Guardado localmente para esta dirección de Harness.",
  temporary: "Almacenamiento no disponible. Los cambios solo se aplican a esta ventana.",
  meta: {
    title: "Peak Guard",
    description: "Compara las tarifas actuales y el próximo cambio en hora local."
  },
  peak: "Hora punta · 2×",
  offPeak: "Hora valle · 1×",
  unknown: "Calendario de festivos no disponible",
  start: "Inicio de la hora punta",
  end: "Fin de la hora punta",
  expiry: "Fin de la cobertura del calendario",
  holiday: "Festivo en China",
  official: "La tarifa de la API será el doble de la habitual hasta las {time}.",
  schedule: "La hora punta de DeepSeek termina a las {time}. No se ha verificado la tarifa de esta conexión.",
  minutes: "{n} min restantes",
  short: "Punta",
  weekend: "Fin de semana",
  checking: "Comprobando la política",
  denied: "El servidor bloquea las llamadas al modelo hasta las {time}.",
  deniedBadge: "Llamadas bloqueadas",
  exception: "Permitir esta sesión",
  revoke: "Revocar",
  consent: "Permite varias llamadas a este modelo solo en esta sesión. Puede aplicarse la tarifa punta (2×).\nLas sesiones secundarias siguen bloqueadas.\nEl permiso vence como máximo a las {time}.",
  duration: "Duración",
  period: "{n} min",
  untilEnd: "Hasta el fin de la hora punta ({time})",
  cancel: "Cancelar",
  confirm: "Permitir varias llamadas",
  changeConflict: "Los ajustes o permisos cambiaron. Revisa el estado actual.",
  changePermission: "Comprueba quién es el propietario del perfil y los permisos de escritura.",
  changeSession: "Comprueba la sesión activa y el modelo seleccionado.",
  changeWindow: "Cambió la franja punta. Consulta el horario.",
  changeLimit: "Límite alcanzado. Revisa las llamadas restantes.",
  changeChecking: "Consultando al servidor…",
  changeUnknown: "Resultado desconocido. Comprueba el estado antes de reintentar.",
  changeMatched: "La última consulta coincidió con el estado solicitado.",
  changeError: "No se pudo confirmar el cambio. Comprueba el estado.",
  allowed: "Se permiten llamadas en esta sesión hasta las {time}. Puede aplicarse la tarifa punta (2×).",
  allowedBadge: "Permitido · 2×",
  onceOption: "Solo la próxima llamada al modelo",
  onceConsent: "Permite la siguiente llamada válida a este modelo en esta sesión. Puede aplicarse la tarifa punta (2×).\nUna llamada automática podría usar el permiso primero.\nUn mensaje puede requerir varias llamadas.\nEl permiso se consume al enviar la solicitud, aunque falle.\nVence a las {time}.",
  onceConfirm: "Permitir una llamada",
  onceAllowed: "Solo se permite la próxima llamada hasta las {time}. Puede aplicarse la tarifa punta (2×).",
  onceBadge: "1 llamada · 2×",
  quota: "Límite compartido desde la próxima hora punta",
  quotaHint: "0 significa sin límite. Las sesiones del perfil comparten un cupo por franja punta de la mañana y la tarde de Pekín.\nSolo se cuentan las llamadas autorizadas por excepción. No se limitan los tokens ni el gasto.",
  unlimited: "Sin límite en esta hora punta",
  saveQuota: "Guardar límite compartido",
  balance: "Cupo compartido · {n} de {max} disponibles",
  quotaError: "Excepciones en pausa. Revisa el registro de cupos del perfil y el reloj del servidor.",
  paused: "Excepciones en pausa",
  empty: "Límite alcanzado",
  approvals: "Permisos por sesión",
  noApprovals: "No hay permisos vigentes.",
  timed: "Acceso temporal",
  expiresAt: "Vence a las {time}",
  revokeHint: "La revocación afecta a todas las ventanas del perfil.\nLas llamadas en curso continúan y no se devuelve el cupo consumido.",
  revokeAll: "Revocar todos",
  confirmAll: "¿Revocar los {n} permisos?",
  language: "Idioma",
  auto: "Automático",
  dispatch: "Peak Guard bloqueó esta solicitud antes de enviarla. Vuelve a intentarlo manualmente después de las {time} o desactiva la protección en Ajustes → Peak Guard.",
  todayPeak: "Horas punta de hoy"
};

// locale/fr.json
var fr_default = {
  ui: {
    estimate: "Expiration estimée · {time}",
    rates: "Tarifs",
    reminders: "Alertes",
    access: "Accès et plafond",
    plan: "Planifier",
    price: "Tarif actuel",
    next: "Prochain changement",
    use: "Choisir ce début",
    adjust: "Ajuster le début",
    session: "Session",
    on: "Protection activée",
    off: "Protection désactivée",
    withProvider: "Planifier avec ce fournisseur"
  },
  planner: {
    title: "Planifier une tâche",
    provider: "Fournisseur",
    start: "Début en heure locale",
    duration: "Durée (minutes)",
    invalid: "Saisissez une heure locale valide et entre 1 et {max} minutes entières.",
    preview: "Vérifier les horaires",
    finish: "Fin prévue",
    first: "Premier chevauchement avec la pointe",
    overlap: "Minutes en pointe",
    candidate: "Premier départ possible en heures creuses",
    none: "Aucun",
    noFit: "Aucun créneau confirmé sur {days} jours",
    peak: "Heure de pointe",
    offPeak: "Heure creuse",
    unspecified: "Peak Guard vérifie les appels au moment de l’envoi. Le temps en pointe ne détermine pas la facture réelle.",
    completion: "Alibaba Cloud facture selon l’heure de fin de la réponse. Une fin au début de la pointe est facturée en pointe, même avec zéro minute de chevauchement.",
    reference: "Horaires de DeepSeek à titre indicatif. Les tarifs de pointe de ce fournisseur ne sont pas confirmés."
  },
  diagnosis: {
    title: "Protection de la session",
    close: "Fermer",
    profile: "Tout le profil de l’hôte",
    address: "Cette adresse Harness",
    pending: "Sélection du modèle…",
    unroutable: "Route du modèle indisponible.",
    reference: "Horaires indicatifs. Peak Guard ne bloque pas les appels.",
    unmatched: "Cette combinaison de fournisseur et de modèle est hors du périmètre de protection.",
    unconfirmed: "Impossible de confirmer la décision de l’hôte.",
    unreported: "L’hôte ne fournit aucune décision pour cette route.",
    bypass: "L’hôte exclut cette route de la protection.",
    observe: "Heures pleines · 2×. En mode observation, l’hôte autorise les appels.",
    offPeak: "Heures creuses · 1×. L’hôte autorise les appels.",
    referenceOn: "Rappels indicatifs activés",
    external: "Une autre fonction verrouille la saisie.",
    preview: "Aperçu des horaires locaux"
  },
  noLead: "Désactivé",
  protect: "Bloquer les appels au modèle en heures pleines",
  commandCodeSchedule: "Flash 1214 suit les horaires du lundi au vendredi, jours fériés chinois en semaine compris.",
  referenceTitle: "Rappels facultatifs · DeepSeek V4.1 Flash",
  referenceHint: "Aucune majoration commune confirmée pour ces fournisseurs. Les horaires officiels de DeepSeek servent de repère, sans blocage de la saisie ni des appels.",
  referenceBadge: "Tarif non vérifié",
  alibabaSchedule: "Les modèles Flash concernés sont facturés en fin de réponse. Un appel en cours peut être majoré. Comme chez DeepSeek, les week-ends et jours fériés chinois sont exclus.",
  protectionScope: "Bloque les nouveaux appels à DeepSeek officiel, Command Code Flash 1214 et aux modèles Flash concernés d’Alibaba Cloud, y compris les sous-tâches et automatisations. Les appels en cours continuent. Reprenez les tâches manuellement.",
  unavailable: "La protection des appels est indisponible pour ce profil.",
  readOnly: "Ce profil est en lecture seule.",
  saveError: "La règle a changé ou n’a pas pu être enregistrée. Vérifiez-la avant de réessayer.",
  coverage: "Calendriers des jours fériés chinois · {years}",
  missing: "Le calendrier de {year} manque. Effectuez une mise à jour avant janvier pour conserver les alertes et le verrouillage de la saisie.",
  expired: "Calendrier indisponible pour cette année. Les alertes et le verrouillage sont désactivés.",
  mode: "Protection de la saisie",
  block: "Verrouiller en cas de refus",
  scope: "La saisie se verrouille uniquement si l’hôte refuse un appel. Ce réglage seul ne bloque aucun appel.",
  locked: "Le tarif de l’API est doublé. La saisie sera déverrouillée à {time}.",
  lockBadge: "Verrouillé · 2×",
  unsupported: "Seules les alertes sont disponibles dans cet environnement.",
  warn: "Avertir",
  off: "Désactiver les rappels",
  lead: "Alerte préalable",
  before: "{n} min avant",
  soon: "Heures pleines imminentes",
  advance: "Le tarif de l’API double à {time}.",
  advanceSchedule: "Les heures pleines de DeepSeek commencent à {time}. Le tarif de cette connexion n’a pas été vérifié.",
  local: "Enregistré localement pour cette adresse Harness.",
  temporary: "Stockage indisponible. Les modifications ne s’appliquent qu’à cette fenêtre.",
  meta: {
    title: "Peak Guard",
    description: "Comparez les tarifs actuels et le prochain changement en heure locale."
  },
  peak: "Heures pleines · 2×",
  offPeak: "Heures creuses · 1×",
  unknown: "Calendrier des jours fériés indisponible",
  start: "Début des heures pleines",
  end: "Fin des heures pleines",
  expiry: "Fin de validité du calendrier",
  holiday: "Jour férié en Chine",
  official: "Le tarif de l’API est doublé jusqu’à {time}.",
  schedule: "Les heures pleines de DeepSeek se terminent à {time}. Le tarif de cette connexion n’a pas été vérifié.",
  minutes: "Encore {n} min",
  short: "Heures pleines",
  weekend: "Week-end",
  checking: "Vérification de la règle",
  denied: "Le serveur bloque les appels au modèle jusqu’à {time}.",
  deniedBadge: "Appels bloqués",
  exception: "Autoriser cette session",
  revoke: "Révoquer",
  consent: "Autorisez plusieurs appels à ce modèle pour cette session uniquement. Le tarif de pointe (2×) peut s’appliquer.\nLes sessions enfants restent bloquées.\nL’autorisation expire au plus tard à {time}.",
  duration: "Durée",
  period: "{n} min",
  untilEnd: "Jusqu’à la fin des heures pleines ({time})",
  cancel: "Annuler",
  confirm: "Autoriser plusieurs appels",
  changeConflict: "Les réglages ou autorisations ont changé. Vérifiez leur état.",
  changePermission: "Vérifiez le propriétaire du profil et les droits en écriture.",
  changeSession: "Vérifiez la session active et le modèle choisi.",
  changeWindow: "La période de pointe a changé. Consultez les horaires.",
  changeLimit: "Limite atteinte. Vérifiez les appels restants.",
  changeChecking: "Vérification auprès de l’hôte…",
  changeUnknown: "Résultat inconnu. Vérifiez l’état avant de réessayer.",
  changeMatched: "Lors de la dernière vérification, l’état correspondait à la demande.",
  changeError: "Modification non confirmée. Vérifiez à nouveau l’état.",
  allowed: "Appels autorisés dans cette session jusqu’à {time}. Le tarif de pointe (2×) peut s’appliquer.",
  allowedBadge: "Autorisé · 2×",
  onceOption: "Prochain appel au modèle uniquement",
  onceConsent: "Autorisez le prochain appel admissible à ce modèle dans cette session. Le tarif de pointe (2×) peut s’appliquer.\nUn appel automatique peut utiliser l’autorisation en premier.\nUn message peut nécessiter plusieurs appels.\nL’autorisation est consommée dès l’envoi, même en cas d’échec.\nElle expire à {time}.",
  onceConfirm: "Autoriser un appel",
  onceAllowed: "Seul le prochain appel est autorisé jusqu’à {time}. Le tarif de pointe (2×) peut s’appliquer.",
  onceBadge: "1 appel · 2×",
  quota: "Plafond partagé dès la prochaine période de pointe",
  quotaHint: "0 signifie illimité. Les sessions du profil partagent un plafond par période de pointe, matin et après-midi à Pékin.\nSeuls les appels dérogatoires sont comptés. Aucun plafond ne s’applique aux jetons ou aux frais.",
  unlimited: "Aucun plafond pour cette période",
  saveQuota: "Enregistrer le plafond",
  balance: "Quota partagé restant · {n} sur {max}",
  quotaError: "Dérogations suspendues. Vérifiez le registre du quota du profil et l’horloge du serveur.",
  paused: "Dérogations suspendues",
  empty: "Plafond atteint",
  approvals: "Autorisations par session",
  noApprovals: "Aucune autorisation en cours.",
  timed: "Accès temporaire",
  expiresAt: "Expire à {time}",
  revokeHint: "La révocation s’applique à toutes les fenêtres de ce profil.\nLes appels en cours continuent et le quota utilisé reste consommé.",
  revokeAll: "Tout révoquer",
  confirmAll: "Révoquer les {n} autorisations ?",
  language: "Langue",
  auto: "Auto",
  dispatch: "Peak Guard a bloqué cette requête avant son envoi. Réessayez manuellement après {time} ou désactivez la protection dans Paramètres → Peak Guard.",
  todayPeak: "Pointe du jour"
};

// src/shared/language.ts
var languages = { ko: "한국어", en: "EN", zh: "简体中文", hi: "हिन्दी", es: "Español", fr: "Français" };
var translations = { ko: ko_default, en: en_default, zh: zh_default, hi: hi_default, es: es_default, fr: fr_default };
function isLanguage(value) {
  return typeof value === "string" && Object.hasOwn(languages, value);
}
function supportedLanguage(tag) {
  const base = tag.trim().toLowerCase().split(/[-_.@]/)[0];
  return isLanguage(base) ? base : void 0;
}
function resolveLanguage(tag) {
  return supportedLanguage(tag) ?? "en";
}

// src/shared/catalog.ts
var flash = "deepseek-v4.1-flash";
var dated = flash + "-1214";
var routed = ["deepseek/" + flash, "deepseek/" + dated];
var reviewed = "2026-12-26";
var official = {
  tier: "protected",
  calendar: "china",
  timing: "unspecified",
  models: null,
  source: "https://api-docs.deepseek.com/quick_start/pricing/",
  reviewed
};
var alibaba = {
  tier: "protected",
  auth: null,
  calendar: "china",
  timing: "completion",
  models: [flash, dated, flash + "-1017"],
  reviewed
};
var metered = {
  "deepseek-official": { ...official, auth: "api-key" },
  "deepseek-account": { ...official, auth: "account" },
  commandcode: {
    tier: "protected",
    auth: null,
    calendar: "weekdays",
    timing: "unspecified",
    models: ["deepseek/" + flash],
    source: "https://commandcode.ai/models/deepseek-v4-1-flash-1214",
    reviewed
  },
  alibaba: { ...alibaba, source: "https://www.alibabacloud.com/help/en/model-studio/model-pricing" },
  "alibaba-cn": { ...alibaba, source: "https://help.aliyun.com/zh/model-studio/model-pricing" }
};
var reference = {
  tier: "reference",
  auth: null,
  calendar: "china",
  timing: "unspecified",
  reviewed
};
var references = [
  { ...reference, id: "opencode", source: "https://opencode.ai/console/models", name: "OpenCode Zen", models: [flash, flash + "-fast", flash + "-ultra-fast"] },
  { ...reference, id: "opencode-go", source: "https://opencode.ai/docs/console/go/", name: "OpenCode Go", models: [flash, flash + "-fast"] },
  { ...reference, id: "openrouter", source: "https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214", name: "OpenRouter", models: routed },
  { ...reference, id: "vercel", source: "https://vercel.com/ai-gateway/models/deepseek/deepseek-v4.1-flash-1214", name: "Vercel AI Gateway", models: routed },
  { ...reference, id: "deepinfra", source: "https://deepinfra.com/deepseek-ai/DeepSeek-V4.1-Flash-1214", name: "DeepInfra", models: ["deepseek-ai/DeepSeek-V4.1-Flash", "deepseek-ai/DeepSeek-V4.1-Flash-1214"] }
];

// data/holidays/2026.json
var __default = {
  year: 2026,
  source: "https://www.beijing.gov.cn/zhengce/zhengcefagui/202511/t20251104_4258873.html",
  reviewed: "2026-12-19",
  ranges: [
    "01-01/01-03",
    "02-15/02-23",
    "04-04/04-06",
    "05-01/05-05",
    "06-19/06-21",
    "09-25/09-27",
    "10-01/10-07"
  ]
};

// data/holidays/2027.json
var __default2 = {
  year: 2027,
  source: "https://www.gov.cn/zhengce/content/202611/content_7085101.htm",
  reviewed: "2026-12-19",
  ranges: [
    "01-01/01-03",
    "02-05/02-13",
    "04-03/04-05",
    "05-01/05-05",
    "06-09/06-09",
    "09-15/09-15",
    "10-01/10-07"
  ]
};

// src/shared/pricing.ts
var hour = 36e5;
var offset = 8 * hour;
var day = 24 * hour;
var windows = [[9, 12], [14, 18]];
var holidays = /* @__PURE__ */ new Set();
var years = /* @__PURE__ */ new Set();
for (const { year, ranges } of [__default, __default2]) {
  years.add(year);
  for (const range of ranges) {
    const [start, end] = range.split("/").map((md) => Date.parse(`${year}-${md}T00:00:00Z`));
    for (let date2 = start; date2 <= end; date2 += day) holidays.add(date2);
  }
}
var calendarYears = Object.freeze([...years]);
function evaluatePeak(now) {
  return schedule(now, true);
}
function weekdayPeak(now) {
  return schedule(now, false);
}
function windowAtOrAfter(date2, now) {
  for (const [from2, to] of windows) {
    const start = date2 - offset + from2 * hour;
    const end = date2 - offset + to * hour;
    if (now < end) return { start, end };
  }
}
function quotaWindow(now) {
  const local = new Date(now + offset);
  if (!Number.isFinite(local.getTime()) || [0, 6].includes(local.getUTCDay())) return null;
  const slot = windowAtOrAfter(local.setUTCHours(0, 0, 0, 0), now);
  return slot && now >= slot.start ? slot : null;
}
function schedule(now, useCalendar) {
  const local = new Date(now + offset);
  if (!Number.isFinite(local.getTime())) throw new RangeError("Invalid timestamp");
  const midnight = local.setUTCHours(0, 0, 0, 0);
  let reason = "outside";
  for (let date2 = midnight; ; date2 += day) {
    const wall = new Date(date2);
    if (!Number.isFinite(wall.getTime()) || useCalendar && !years.has(wall.getUTCFullYear())) {
      return date2 === midnight ? { state: "unknown", reason: "calendar", nextChange: null } : { state: "offPeak", reason, nextChange: date2 - offset };
    }
    const holiday = useCalendar && holidays.has(date2);
    if (holiday || [0, 6].includes(wall.getUTCDay())) {
      if (date2 === midnight) reason = holiday ? "holiday" : "weekend";
      continue;
    }
    const slot = windowAtOrAfter(date2, now);
    if (!slot) continue;
    if (now < slot.start) return { state: "offPeak", reason, nextChange: slot.start };
    return { state: "peak", reason: "window", nextChange: slot.end };
  }
}

// src/shared/billing.ts
var meteredIds = Object.keys(metered);
var builtins = meteredIds.filter((id) => metered[id].auth !== null);
function scheduledAction(mode, state) {
  if (state === "unknown") return "unknown";
  return mode === "enforce" && state === "peak" ? "deny" : "allow";
}
function supported(provider, model) {
  if (typeof model !== "string" || !model || !Object.hasOwn(metered, provider)) return false;
  const models = metered[provider].models;
  return models === null || models.some((id) => id === model);
}
function weekdaysOnly(id) {
  return id !== "reference" && metered[id].calendar === "weekdays";
}
function evaluateFor(id, now) {
  return weekdaysOnly(id) ? weekdayPeak(now) : evaluatePeak(now);
}
function scheduleFor(data, id) {
  return weekdaysOnly(id) ? data.commandcode : data;
}

// src/host/guard.ts
var code = "PEAK_GUARD_BLOCKED";
var origin = "https://api.deepseek.com";
function decide(routes, provider, mode, state) {
  const kind = metered[provider].auth;
  const action = scheduledAction(mode, state);
  if (!kind || action === "unknown") return action;
  try {
    if (routes.routeKind(provider) !== kind) return "unknown";
    const [candidate] = routes.candidates({
      consumer: "peak-guard",
      accepts: [kind],
      billing: kind,
      destination: { url: origin + "/anthropic" }
    });
    if (!candidate) return "bypass";
    if (candidate.kind !== kind || candidate.endpoint !== origin + "/anthropic") return "unknown";
    return action;
  } catch {
    return "unknown";
  }
}
function installGuard(ctx, policy, permits) {
  const labels = translations[resolveLanguage(Intl.DateTimeFormat().resolvedOptions().locale)];
  const singleFailures = /* @__PURE__ */ new WeakSet();
  ctx.on("agent/request-error", async ({ failure, signal }, next) => failure.code === code || signal && singleFailures.delete(signal) ? void 0 : next(), { prepend: true });
  ctx.on("llm/stream", async function* (request, next) {
    if (supported(request.provider, request.model)) {
      const price = evaluateFor(request.provider, Date.now());
      if (price.state === "peak" && price.nextChange !== null && decide(ctx.deepseekAuth, request.provider, policy().mode, price.state) === "deny") {
        request.signal?.throwIfAborted();
        const permit = permits(request);
        if (permit) {
          if (permit !== "once") {
            yield* next();
            return;
          }
          for await (const chunk of next()) {
            const event = chunk;
            if (event?.type === "finish" && event.reason?.failure && request.signal) singleFailures.add(request.signal);
            yield chunk;
          }
          return;
        }
        const end = new Date(price.nextChange).toISOString().slice(11, 16);
        yield {
          type: "finish",
          reason: { kind: "error", failure: {
            code,
            message: labels.dispatch.replace("{time}", end + " UTC")
          } }
        };
        return;
      }
    }
    yield* next();
  }, { prepend: true });
}

// src/shared/target.ts
var timedMinutes = [5, 15, 30];
var approvalDurations = ["once", ...timedMinutes, "peak"];
function isChangeMinutes(value) {
  return value === 0 || approvalDurations.some((duration) => duration === value);
}
function grantExpiry(minutes, now, peakEnd) {
  return typeof minutes === "number" ? Math.min(peakEnd, now + minutes * 6e4) : peakEnd;
}
function decisionDeadline(issuedAt, schedules) {
  return Math.min(issuedAt + 6e4, schedules.nextChange ?? Infinity, schedules.commandcode?.nextChange ?? Infinity);
}

// src/host/exceptions.ts
function match(agents, target) {
  try {
    const agent = agents.get(target.sessionId);
    const session = agent?.session;
    if (!session || session.id !== target.sessionId || session.header.id !== session.id || session.header.origin !== void 0) return;
    const current = agent.model.current();
    if (current?.provider === target.provider && current.model === target.model) return session;
  } catch {
  }
}
function createExceptions() {
  let serial = 0;
  const entries = /* @__PURE__ */ new Map();
  function invalidate(id) {
    if (id === void 0) {
      for (const entry of entries.values()) clearTimeout(entry.timer);
      entries.clear();
    } else {
      const entry = entries.get(id);
      if (!entry) return;
      clearTimeout(entry.timer);
      entries.delete(id);
    }
    serial++;
  }
  function current(id, agents, revision, now) {
    const entry = entries.get(id);
    if (!entry) return;
    if (agents && revision === entry.revision && now >= entry.start && now < entry.grant.until && match(agents, entry.grant) === entry.session) return entry.grant;
    invalidate(id);
  }
  function permits(request, agents, revision, consume) {
    const id = request.sessionId;
    if (!id || request.purpose !== void 0 || !entries.has(id)) return false;
    const rev = revision();
    const now = Date.now();
    const grant = current(id, agents, rev, now);
    if (!grant || request.provider !== grant.provider || request.model !== grant.model || request.signal?.aborted) return false;
    if (!consume(now)) return false;
    if (!entries.get(id)?.once) return true;
    invalidate(id);
    return "once";
  }
  function project(agents, revision, now) {
    const grants = [];
    const once = [];
    for (const id of entries.keys()) {
      const grant = current(id, agents, revision, now);
      if (grant) (entries.get(id)?.once ? once : grants).push(grant);
    }
    return { version: 1, serial, grants, once };
  }
  function change(input, agents, generation, revision, now, end) {
    const { sessionId, provider, model, minutes } = input;
    if (typeof sessionId !== "string" || !sessionId.trim() || typeof model !== "string" || !model.trim() || !supported(provider, model) || !isChangeMinutes(minutes)) return 400;
    if (generation !== input.generation || revision !== input.revision || serial !== input.serial || end === null || input.peakEnd !== end) return 409;
    const existing = current(sessionId, agents, revision, now);
    if (minutes === 0) {
      if (!existing || existing.provider !== provider || existing.model !== model) return 409;
      invalidate(sessionId);
    } else {
      const session = match(agents, input);
      if (!session) return "session";
      if (existing || serial !== input.serial) return 409;
      const once = minutes === "once";
      const until = grantExpiry(minutes, now, end);
      const timer = setTimeout(() => invalidate(sessionId), until - now);
      timer.unref();
      entries.set(sessionId, { session, timer, once, start: now, revision, grant: Object.freeze({ sessionId, provider, model, until }) });
      serial++;
    }
    return 204;
  }
  return { invalidate, permits, project, change };
}

// src/shared/updates.ts
function cursor(data) {
  if (data?.sequence !== void 0 && data.exceptions?.once) return data.generation + ":" + data.sequence;
}
function merge2(base, patch) {
  const old = base.exceptions;
  if (patch.delta !== 1 || !old?.once || base.sequence === void 0 || patch.base !== cursor(base) || patch.sequence !== base.sequence && patch.sequence !== base.sequence + 1 || !Number.isSafeInteger(patch.serial) || patch.serial < old.serial || !!patch.quota !== !!base.quota || (patch.quota?.serial ?? 0) < (base.quota?.serial ?? 0) || !Array.isArray(patch.drop) || !Array.isArray(patch.grants) || !Array.isArray(patch.once)) {
    throw Error("Out of sequence");
  }
  const changed = patch.drop.length + patch.grants.length + patch.once.length;
  if (changed && patch.serial === old.serial || patch.sequence === base.sequence && (patch.serial !== old.serial || JSON.stringify(base.quota) !== JSON.stringify(patch.quota))) {
    throw Error("Inconsistent serial");
  }
  const drop = new Set(patch.drop);
  const keep = (g) => !drop.has(g.sessionId);
  function restore(source, additions) {
    const list = source.filter(keep);
    let previous = -1;
    for (const [at, grant] of additions) {
      if (!Number.isSafeInteger(at) || at <= previous || at > list.length) throw Error("Invalid position");
      list.splice(at, 0, grant);
      previous = at;
    }
    return list;
  }
  const grants = restore(old.grants, patch.grants);
  const once = restore(old.once, patch.once);
  const size = grants.length + once.length;
  if (patch.count !== size || new Set([...grants, ...once].map((g) => g.sessionId)).size !== size || old.grants.length + old.once.length + patch.grants.length + patch.once.length - size !== patch.drop.length) {
    throw Error("Incomplete grant update");
  }
  return {
    ...base,
    sequence: patch.sequence,
    issuedAt: patch.issuedAt,
    validUntil: patch.validUntil,
    quota: patch.quota,
    exceptions: { version: 1, serial: patch.serial, grants, once }
  };
}

// src/host/updates.ts
function signature(data) {
  return JSON.stringify([
    data.generation,
    data.revision,
    data.mode,
    data.state,
    data.reason,
    data.nextChange,
    data.commandcode,
    data.actions,
    !!data.quota,
    data.revokeAll
  ]);
}
function index(frame) {
  if (frame.index) return frame.index;
  const map = /* @__PURE__ */ new Map();
  const extra2 = frame.data.exceptions;
  for (const g of extra2.grants) map.set(g.sessionId, g);
  for (const g of extra2.once) map.set(g.sessionId, g);
  return frame.index = map;
}
function difference(base, current) {
  const data = current.data;
  const extra2 = data.exceptions;
  const patch = {
    delta: 1,
    base: cursor(base.data),
    sequence: data.sequence,
    issuedAt: data.issuedAt,
    validUntil: data.validUntil,
    quota: data.quota,
    serial: extra2.serial,
    count: extra2.grants.length + extra2.once.length,
    drop: [],
    grants: [],
    once: []
  };
  if (base.data.exceptions?.serial === extra2.serial) return patch;
  const old = index(base);
  const next = index(current);
  for (const [id, grant] of old) if (grant !== next.get(id)) patch.drop.push(id);
  function additions(list, added) {
    for (let i = 0; i < list.length; i++) {
      const grant = list[i];
      if (old.get(grant.sessionId) !== grant) added.push([i, grant]);
    }
  }
  additions(extra2.grants, patch.grants);
  additions(extra2.once, patch.once);
  return patch;
}
function equivalent(merged, data) {
  function same(a2, b2) {
    return a2.length === b2.length && a2.every((g, i) => g === b2[i]);
  }
  function metadata(s) {
    return JSON.stringify({ ...s, exceptions: { ...s.exceptions, grants: [], once: [] } });
  }
  const a = merged.exceptions, b = data.exceptions;
  return same(a.grants, b.grants) && same(a.once, b.once) && metadata(merged) === metadata(data);
}
function createUpdates() {
  let latest;
  let prior;
  let sequence = 0;
  let disabled = false;
  return (data, token) => {
    if (disabled || !data.exceptions?.once) return JSON.stringify(data);
    const previous = latest;
    const key = signature(data);
    const compatible = previous?.signature === key;
    if (!compatible) {
      prior = void 0;
      sequence++;
    } else if (data.exceptions.serial !== previous.data.exceptions?.serial || JSON.stringify(data.quota) !== JSON.stringify(previous.data.quota)) {
      prior = latest;
      sequence++;
    }
    data.sequence = sequence;
    latest = { data, signature: key };
    const full = JSON.stringify(data);
    if (!token) return full;
    const base = compatible && token === cursor(previous.data) ? previous : token === cursor(prior?.data) ? prior : void 0;
    if (!base) return full;
    try {
      const patch = difference(base, latest);
      const merged = merge2(base.data, patch);
      if (patch.count > 20 ? equivalent(merged, data) : JSON.stringify(merged) === full) {
        const compact = JSON.stringify(patch);
        return compact.length < full.length ? compact : full;
      }
    } catch {
    }
    disabled = true;
    delete data.sequence;
    return JSON.stringify(data);
  };
}

// src/host/quota.ts
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmdirSync, lstatSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
var natural2 = (n) => Number.isSafeInteger(n) && n >= 0;
var encode = (record) => JSON.stringify({
  record,
  checksum: createHash("sha256").update(JSON.stringify(record)).digest("hex")
});
function createQuota(profile) {
  const dir = join(profile.dir, "peak-guard");
  const path = join(dir, "quota.json");
  const policy = "peak-guard/v1/" + profile.name;
  let state = { policy, end: 0, limit: 0, used: 0, next: 0, serial: 0 };
  let saved;
  let failed = false;
  function disk() {
    const directory = lstatSync(dir, { throwIfNoEntry: false });
    if (!directory) return;
    if (!directory.isDirectory()) throw Error("Invalid quota directory");
    const ledger = lstatSync(path);
    if (!ledger.isFile() || ledger.size > 4096) throw Error("Invalid quota file");
    return readFileSync(path, "utf8");
  }
  try {
    saved = disk();
    if (saved !== void 0) {
      const row = JSON.parse(saved).record;
      const end = row.end === 0 ? 0 : quotaWindow(row.end - 1)?.end;
      if (row.policy !== policy || encode(row) !== saved || ![row.end, row.limit, row.used, row.next, row.serial].every(natural2) || row.used > row.limit || row.end === 0 && row.limit !== 0 || end !== row.end) throw Error("Invalid quota");
      state = row;
    }
  } catch {
    failed = true;
  }
  function commit(update) {
    const next = { ...state, ...update, serial: state.serial + 1 };
    const data = encode(next);
    const staging = saved === void 0 ? dir + "-" + randomUUID() + ".tmp" : void 0;
    const temp = staging ? join(staging, "quota.json") : join(dir, randomUUID() + ".tmp");
    if (staging) mkdirSync(staging, { mode: 448 });
    try {
      writeFileSync(temp, data, { flag: "wx", mode: 384, flush: true });
      if (staging) {
        if (lstatSync(dir, { throwIfNoEntry: false })) throw Error("Quota directory appeared during setup");
        renameSync(staging, dir);
      } else renameSync(temp, path);
    } catch (error) {
      try {
        unlinkSync(temp);
      } catch {
      }
      if (staging) {
        try {
          rmdirSync(staging);
        } catch {
        }
      }
      throw error;
    }
    saved = data;
    state = next;
  }
  function inspect(now) {
    const end = quotaWindow(now)?.end ?? null;
    const unavailable = () => ({ serial: state.serial, next: state.next, limit: 0, remaining: 0, unavailable: true });
    if (failed || state.end > now && state.end !== end) return unavailable();
    try {
      if (saved !== disk()) throw Error("Ledger changed");
      if (saved && end && end > state.end && (state.next || state.limit)) {
        commit({ end, limit: state.next, used: 0 });
      }
      const limit = end === state.end ? state.limit : 0;
      return { serial: state.serial, next: state.next, limit, remaining: limit ? limit - state.used : null };
    } catch {
      failed = true;
      return unavailable();
    }
  }
  function configure(now, serial, next) {
    if (!natural2(next)) return 400;
    const status = inspect(now);
    if (status.unavailable) return 503;
    if (serial !== state.serial) return 409;
    if (state.next === next) return 204;
    try {
      const end = quotaWindow(now)?.end ?? state.end;
      commit(end > state.end ? { end, used: 0, limit: 0, next } : { next });
      return 204;
    } catch {
      failed = true;
      return 503;
    }
  }
  function consume(now) {
    const status = inspect(now);
    if (status.remaining === 0) return false;
    if (status.remaining === null) return true;
    try {
      commit({ used: state.used + 1 });
      return true;
    } catch {
      failed = true;
      return false;
    }
  }
  return { inspect, configure, consume };
}

// src/host/policy.ts
function requireBuiltins(actions) {
  if (!builtins.every((id) => Object.hasOwn(actions, id))) throw Error("Missing built-in decision");
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isMutation(value) {
  if (!isRecord(value)) return false;
  const exact = (...fields) => Object.keys(value).length === fields.length && fields.every((field) => Object.hasOwn(value, field));
  const text = (v) => typeof v === "string" && v.trim().length > 0;
  const natural3 = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
  if (!text(value.generation) || !Number.isSafeInteger(value.revision)) return false;
  if (exact("generation", "revision", "quotaSerial", "nextLimit")) {
    return natural3(value.quotaSerial) && natural3(value.nextLimit);
  }
  if (!natural3(value.serial) || !natural3(value.peakEnd)) return false;
  const version = ["generation", "revision", "serial", "peakEnd"];
  if (exact(...version, "revokeAll")) return value.revokeAll === true;
  const { provider, minutes } = value;
  return exact(...version, "sessionId", "provider", "model", "minutes") && text(value.sessionId) && typeof value.model === "string" && text(value.model) && typeof provider === "string" && supported(provider, value.model) && isChangeMinutes(minutes);
}
async function parse(req) {
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 4096) return;
      chunks.push(chunk);
    }
    const value = JSON.parse(Buffer.concat(chunks).toString());
    if (isMutation(value)) return value;
  } catch {
  }
}
function registerPolicy(ctx, read, bind) {
  const profile = ctx.get?.("profileContext");
  const quota = profile && createQuota(profile);
  const generation = crypto.randomUUID();
  const exceptions = createExceptions();
  const encode2 = createUpdates();
  const revisionOf = () => ctx.settings.describe({ redactSecrets: true }).find((entry) => entry.ns === "peak-guard")?.revision;
  const agents = () => ctx.settings.writable ? ctx.get("agents") : void 0;
  ctx.on("session/disposed", (session) => exceptions.invalidate(session.id));
  ctx.on("session/event", (session, event) => {
    if (event.type === "model/selection") exceptions.invalidate(session.id);
  });
  ctx.on("settings/document-updated", (ns) => {
    if (["peak-guard", ...meteredIds, "llm-deepseek", "llm-deepseek-account"].includes(ns)) exceptions.invalidate();
  });
  let active = true;
  ctx.effect(() => {
    bind((request) => {
      try {
        return active && exceptions.permits(request, agents(), revisionOf, (now) => quota?.consume(now) ?? true);
      } catch {
        return false;
      }
    });
    return () => {
      active = false;
      exceptions.invalidate();
      bind();
    };
  });
  ctx.effect(() => ctx.webServer.register({
    path: "/peak-guard/decision",
    kind: "exact",
    auth: "required",
    async handler(req, res, peer) {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      const owner = () => active && peer?.principal.kind === "owner" && !peer.signal?.aborted;
      function finish(status, reason) {
        if (owner() && reason) res.setHeader("X-Peak-Guard-Reason", reason);
        res.writeHead(status).end();
      }
      let change;
      if (req.method === "POST") {
        const site = req.headers["sec-fetch-site"];
        if (!owner() || site && site !== "same-origin" || req.headers["x-peak-guard"] !== "1" || req.headers["content-type"] !== "application/json") {
          res.writeHead(403).end();
          return;
        }
        change = await parse(req);
        if (!change) {
          res.writeHead(400).end();
          return;
        }
      } else if (req.method !== "GET") {
        res.writeHead(405).end();
        return;
      }
      const live = owner() ? agents() : void 0;
      const revision = revisionOf();
      if (revision === void 0) {
        res.writeHead(503).end();
        return;
      }
      const { mode } = read();
      const issuedAt = Date.now();
      const price = evaluatePeak(issuedAt);
      const slot = quotaWindow(issuedAt);
      const commandcode = weekdayPeak(issuedAt);
      const schedules = { ...price, commandcode };
      const actions = Object.fromEntries(meteredIds.map((id) => {
        const schedule2 = scheduleFor(schedules, id);
        return [id, decide(ctx.deepseekAuth, id, mode, schedule2.state)];
      }));
      requireBuiltins(actions);
      const data = {
        protocol: 1,
        generation,
        revision,
        mode,
        issuedAt,
        scope: "profile",
        ...schedules,
        validUntil: decisionDeadline(issuedAt, schedules),
        actions
      };
      if (change) {
        if (!live) return finish(403, "permission");
        const stale = change.generation !== generation || change.revision !== revision;
        if ("nextLimit" in change) {
          if (!quota) return finish(403, "permission");
          if (stale) return finish(409, "conflict");
          const status2 = quota.configure(issuedAt, change.quotaSerial, change.nextLimit);
          return finish(status2, status2 === 503 ? "storage" : status2 === 409 ? "conflict" : void 0);
        }
        if (stale || mode !== "enforce") return finish(409, "conflict");
        if (!slot || change.peakEnd !== slot.end) return finish(409, "window");
        if ("revokeAll" in change) {
          if (exceptions.project(live, revision, issuedAt).serial !== change.serial) return finish(409, "conflict");
          exceptions.invalidate();
          return finish(204);
        }
        const balance = quota?.inspect(issuedAt);
        if (change.minutes !== 0) {
          if (data.actions[change.provider] !== "deny") return finish(409, "conflict");
          if (balance?.remaining === 0) return finish(409, balance.unavailable ? "storage" : "limit");
        }
        const status = exceptions.change(change, live, generation, revision, issuedAt, slot.end);
        if (status === "session") return finish(409, "session");
        return finish(status, status === 409 ? "conflict" : void 0);
      }
      if (live && quota) data.quota = quota.inspect(issuedAt);
      if (live && mode === "enforce" && slot) {
        data.revokeAll = true;
        data.exceptions = exceptions.project(live, revision, issuedAt);
        for (const grant of data.exceptions.grants) data.validUntil = Math.min(data.validUntil, grant.until);
      }
      res.end(encode2(data, req.headers?.["x-peak-guard-since"]));
    }
  }));
}

// src/index.ts
var inject = ["deepseekAuth"];
var Config = Schema.object({
  protectCalls: Schema.never(),
  policy: Schema.object({
    schema: Schema.const(1).required(),
    mode: Schema.union(["observe", "enforce"]).required()
  }).default({ schema: 1, mode: "observe" }).volatile()
});
function apply(ctx, config) {
  const read = () => config.policy.get();
  let permit;
  installGuard(ctx, read, (request) => permit?.(request) ?? false);
  ctx.inject(["webServer", "settings", "deepseekAuth"], (scope) => registerPolicy(scope, read, (check) => {
    permit = check;
  }));
}
export {
  Config,
  apply,
  inject
};
