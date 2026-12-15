// Deep equality with the semantics of each Firestore type. Used by the backup rehearsal to compare the database
// before and after restoring, independently of the backup codec.

/** Returns the first difference found, as "path: description", or null when both values are equal. */
export function findFirstDifference(left: unknown, right: unknown, path = ''): string | null {
  if (typeof left === 'number' && typeof right === 'number') {
    return Object.is(left, right) || left === right ? null : `${path}: ${left} ≠ ${right}`;
  }
  if (typeof left !== typeof right) return `${path}: tipos distintos (${typeof left} y ${typeof right})`;
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object') {
    return left === right ? null : `${path}: ${String(left)} ≠ ${String(right)}`;
  }
  const classOf = (value: object) => Object.getPrototypeOf(value)?.constructor;
  const bothBytes = left instanceof Uint8Array && right instanceof Uint8Array;
  if (classOf(left) !== classOf(right) && !bothBytes) {
    return `${path}: clases distintas (${classOf(left)?.name} y ${classOf(right)?.name})`;
  }
  if (left instanceof Uint8Array && right instanceof Uint8Array)
    return Buffer.from(left).equals(Buffer.from(right)) ? null : `${path}: bytes distintos`;
  if ('isEqual' in left && typeof left.isEqual === 'function')
    return left.isEqual(right) ? null : `${path}: valores distintos`;
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) return `${path}: largos distintos`;
    for (let index = 0; index < left.length; index++) {
      const difference = findFirstDifference(left[index], right[index], `${path}[${index}]`);
      if (difference) return difference;
    }
    return null;
  }
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  if (leftKeys.join('\0') !== rightKeys.join('\0'))
    return `${path}: campos distintos (${leftKeys.join(',')} y ${rightKeys.join(',')})`;
  for (const key of leftKeys) {
    const difference = findFirstDifference(
      (left as Record<string, unknown>)[key],
      (right as Record<string, unknown>)[key],
      `${path}.${key}`,
    );
    if (difference) return difference;
  }
  return null;
}
