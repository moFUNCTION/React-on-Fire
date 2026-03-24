type FirestorePrimitive = string | number | boolean | null;
type FirestoreValue =
  | FirestorePrimitive
  | FirestoreValue[]
  | { [key: string]: FirestoreValue };

export function isFirestoreValue(
  value: unknown,
  depth = 0,
): value is FirestoreValue {
  // Firestore max nesting depth
  if (depth > 20) return false;

  // null is allowed
  if (value === null) return true;

  // undefined is NOT allowed
  if (value === undefined) return false;

  const type = typeof value;

  // Primitive types
  if (type === "string" || type === "boolean") return true;

  // Numbers (no NaN / Infinity)
  if (type === "number") {
    return Number.isFinite(value);
  }

  // Disallowed types
  if (type === "function" || type === "symbol" || type === "bigint") {
    return false;
  }

  // Arrays (no nested arrays)
  if (Array.isArray(value)) {
    return value.every(
      (item) => !Array.isArray(item) && isFirestoreValue(item, depth + 1),
    );
  }

  // Objects (maps)
  if (type === "object") {
    // Reject class instances (Date, Map, Set, custom classes)
    if (value instanceof Date || value instanceof Map || value instanceof Set) {
      return false;
    }

    // Must be a plain object
    if (Object.getPrototypeOf(value) !== Object.prototype) {
      return false;
    }

    for (const [key, val] of Object.entries(value)) {
      if (typeof key !== "string") return false;
      if (!isFirestoreValue(val, depth + 1)) return false;
    }
    return true;
  }

  return false;
}
