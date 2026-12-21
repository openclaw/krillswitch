import type {
  FlagDetail,
  FlagKind,
  FlagUpdateBody,
  FlagValue,
} from "../../api";
import {
  type AttributeDraft,
  parseAttributeRule,
  splitList,
} from "../../rules";

export type VariationDraft = {
  id?: string;
  /** Raw editor text; parsed per flag kind on save. */
  raw: string;
  name: string;
};

export type TargetDraft = {
  /** Stable list key for unsaved rows. */
  rowId: string;
  variationIndex: number;
  keysRaw: string;
};

export type RuleDraft = AttributeDraft & {
  rowId: string;
  variationIndex: number;
  /** Attribute rules compare an attribute via operator; segment rules match
   *  a project segment by key. */
  kind: "attribute" | "segment";
  segmentKey: string;
};

export function newRowId(): string {
  return crypto.randomUUID();
}

export type Draft = {
  enabled: boolean;
  variations: VariationDraft[];
  offIndex: number;
  defaultIndex: number;
  targets: TargetDraft[];
  rules: RuleDraft[];
  rolloutEnabled: boolean;
  /** Aligned to `variations`; only sent when rolloutEnabled. */
  weights: number[];
};

function valueToRaw(kind: FlagKind, value: FlagValue): string {
  if (kind === "json") {
    return JSON.stringify(value);
  }
  return String(value);
}

export function toDraft(detail: FlagDetail): Draft {
  const ids = detail.variations.map((variation) => variation.id);
  const indexOf = (id: string) => Math.max(0, ids.indexOf(id));
  const weights = detail.variations.map(
    (variation) =>
      detail.config.rollout?.variations.find(
        (rolloutVariation) => rolloutVariation.variationId === variation.id,
      )?.weight ?? 0,
  );
  return {
    enabled: detail.config.enabled,
    variations: detail.variations.map((variation) => ({
      id: variation.id,
      raw: valueToRaw(detail.flag.kind, variation.value),
      name: variation.name ?? "",
    })),
    offIndex: indexOf(detail.config.offVariationId),
    defaultIndex: indexOf(detail.config.defaultVariationId),
    targets: detail.config.targets.map((target) => ({
      rowId: newRowId(),
      variationIndex: indexOf(target.variationId),
      keysRaw: target.contextKeys.join(", "),
    })),
    rules: detail.config.rules.map((rule) =>
      "segment" in rule
        ? {
            rowId: newRowId(),
            variationIndex: indexOf(rule.variationId),
            kind: "segment" as const,
            attribute: "",
            operator: "in" as const,
            valuesRaw: "",
            segmentKey: rule.segment,
          }
        : {
            rowId: newRowId(),
            variationIndex: indexOf(rule.variationId),
            kind: "attribute" as const,
            attribute: rule.attribute,
            operator: rule.operator ?? "in",
            valuesRaw: rule.values.map(String).join(", "),
            segmentKey: "",
          },
    ),
    rolloutEnabled: detail.config.rollout !== null,
    weights,
  };
}

function parseValue(
  kind: FlagKind,
  raw: string,
  position: number,
): { value: FlagValue } | { error: string } {
  const label = `variation ${position + 1}`;
  switch (kind) {
    case "boolean":
      if (raw === "true") return { value: true };
      if (raw === "false") return { value: false };
      return { error: `${label} must be true or false` };
    case "string":
      return { value: raw };
    case "number": {
      const parsed = Number(raw);
      if (raw.trim() === "" || !Number.isFinite(parsed)) {
        return { error: `${label} must be a number` };
      }
      return { value: parsed };
    }
    case "json":
      try {
        return { value: JSON.parse(raw) };
      } catch {
        return { error: `${label} is not valid JSON` };
      }
  }
}

export function fromDraft(
  draft: Draft,
  kind: FlagKind,
): { body: FlagUpdateBody } | { error: string } {
  const variations: FlagUpdateBody["variations"] = [];
  for (const [position, variation] of draft.variations.entries()) {
    const parsed = parseValue(kind, variation.raw, position);
    if ("error" in parsed) {
      return parsed;
    }
    variations.push({
      id: variation.id,
      value: parsed.value,
      name: variation.name.trim() || null,
    });
  }
  if (variations.length === 0) {
    return { error: "a flag needs at least one variation" };
  }

  const targets: FlagUpdateBody["targets"] = [];
  for (const target of draft.targets) {
    const contextKeys = splitList(target.keysRaw);
    if (contextKeys.length === 0) {
      return { error: "an allowlist row has no user keys" };
    }
    targets.push({ variationIndex: target.variationIndex, contextKeys });
  }

  const rules: FlagUpdateBody["rules"] = [];
  for (const rule of draft.rules) {
    if (rule.kind === "segment") {
      if (rule.segmentKey.trim() === "") {
        return { error: "a segment rule has no segment selected" };
      }
      rules.push({
        variationIndex: rule.variationIndex,
        segment: rule.segmentKey,
      });
      continue;
    }
    const parsed = parseAttributeRule(rule);
    if ("error" in parsed) return parsed;
    rules.push({ variationIndex: rule.variationIndex, ...parsed });
  }

  let rollout: FlagUpdateBody["rollout"] = null;
  if (draft.rolloutEnabled) {
    const total = draft.weights.reduce((sum, weight) => sum + weight, 0);
    if (total !== 100) {
      return { error: `rollout weights must sum to 100 (currently ${total})` };
    }
    rollout = {
      variations: draft.weights.map((weight, variationIndex) => ({
        variationIndex,
        weight,
      })),
    };
  }

  return {
    body: {
      enabled: draft.enabled,
      variations,
      offVariationIndex: draft.offIndex,
      defaultVariationIndex: draft.defaultIndex,
      targets,
      rules,
      rollout,
    },
  };
}

export function variationLabel(
  variation: VariationDraft,
  position: number,
): string {
  if (variation.name.trim() !== "") return variation.name;
  if (variation.raw.trim() !== "") return variation.raw.slice(0, 30);
  return `variation ${position + 1}`;
}
