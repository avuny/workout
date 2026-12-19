// The shape that reached dev with 584 green tests: Node has Intl.PluralRules,
// Hermes does not, and the render threw.
export function plural(locale: string): Intl.PluralRules {
  return new Intl.PluralRules(locale);
}

export const count = new Intl.NumberFormat('ar').format(3);
