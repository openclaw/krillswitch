import type { RuleOperator, SegmentBody } from "./api";

/** Comparison and date operators read a single threshold value. */
export const SINGLE_VALUE_OPERATORS: ReadonlySet<RuleOperator> = new Set([
  "gt",
  "gte",
  "lt",
  "lte",
  "semver_gt",
  "semver_lt",
  "before",
  "after",
]);

export function splitList(raw: string): string[] {
  return raw
    .split(/[,\n]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

/** "true"/"false" and numerics compare as their typed values in rules. */
function coerceValue(entry: string): string | number | boolean {
  if (entry === "true") return true;
  if (entry === "false") return false;
  const numeric = Number(entry);
  if (Number.isFinite(numeric)) return numeric;
  return entry;
}

export type AttributeDraft = {
  attribute: string;
  operator: RuleOperator;
  valuesRaw: string;
};

export function parseAttributeRule(
  rule: AttributeDraft,
): SegmentBody["rules"][number] | { error: string } {
  const attribute = rule.attribute.trim();
  if (!attribute) return { error: "a rule is missing its attribute name" };
  const values = splitList(rule.valuesRaw).map(coerceValue);
  if (!values.length) return { error: "a rule has no values to match" };
  if (SINGLE_VALUE_OPERATORS.has(rule.operator) && values.length !== 1) {
    return { error: "a comparison rule needs exactly one value" };
  }
  return { attribute, operator: rule.operator, values };
}
