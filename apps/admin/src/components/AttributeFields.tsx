import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { RuleOperator } from "../api";

import { type AttributeDraft, SINGLE_VALUE_OPERATORS } from "../rules";

// Keep the select options in this order.
const OPERATOR_LABELS: Record<RuleOperator, string> = {
  in: "is one of",
  not_in: "is not one of",
  contains: "contains",
  starts_with: "starts with",
  ends_with: "ends with",
  gt: ">",
  gte: "≥",
  lt: "<",
  lte: "≤",
  semver_gt: "semver >",
  semver_lt: "semver <",
  before: "before",
  after: "after",
};

export function AttributeFields({
  rule,
  label,
  disabled,
  onChange,
}: {
  rule: AttributeDraft;
  label: string;
  disabled: boolean;
  onChange: (patch: Partial<AttributeDraft>) => void;
}) {
  return (
    <>
      <input
        className="oc-input input-mono targeting-attribute"
        aria-label={`${label} attribute`}
        placeholder="attribute"
        value={rule.attribute}
        disabled={disabled}
        onChange={(event) => onChange({ attribute: event.target.value })}
      />
      <Select
        value={rule.operator}
        disabled={disabled}
        onValueChange={(operator) =>
          onChange({ operator: operator as RuleOperator })
        }
      >
        <SelectTrigger aria-label={`${label} operator`} className="w-[130px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(OPERATOR_LABELS).map(([operator, text]) => (
            <SelectItem key={operator} value={operator}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <input
        className="oc-input input-mono targeting-values"
        aria-label={`${label} values`}
        placeholder={
          SINGLE_VALUE_OPERATORS.has(rule.operator)
            ? "one value"
            : "values, comma separated"
        }
        value={rule.valuesRaw}
        disabled={disabled}
        onChange={(event) => onChange({ valuesRaw: event.target.value })}
      />
    </>
  );
}
