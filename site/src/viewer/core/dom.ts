// DOM lookups used by every viewer module.

/** Returns the element or throws: the page markup is fixed, so a missing element is a bug. */
export function requireElement<ElementType extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): ElementType {
  const element = root.querySelector<ElementType>(selector);
  if (!element) throw new Error(`Falta el elemento ${selector}`);
  return element;
}

/** Like requireElement, but the element may be missing (a list that is not drawn yet). */
export const findElement = <ElementType extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): ElementType | null => root.querySelector<ElementType>(selector);
