import { rolloutBucket } from "./hash.js";
import { attributeRuleMatches } from "./operators.js";
import type {
  EvalContext,
  FlagConfig,
  FlagEvaluation,
  SegmentConfig,
} from "./types.js";

export type SegmentMap = Record<string, SegmentConfig>;

function segmentMatches(segment: SegmentConfig, context: EvalContext): boolean {
  if (segment.contextKeys.includes(context.key)) {
    return true;
  }
  return segment.rules.some((rule) =>
    attributeRuleMatches(rule, context.attributes),
  );
}

function serve(
  flag: FlagConfig,
  variationId: string,
  reason: FlagEvaluation["reason"],
): FlagEvaluation {
  const variation = flag.variations.find((v) => v.id === variationId);
  if (!variation) {
    throw new Error(
      `flag "${flag.key}" references unknown variation "${variationId}"`,
    );
  }
  return { value: variation.value, variationId: variation.id, reason };
}

export function evaluateFlag(
  flag: FlagConfig,
  context: EvalContext,
  segments: SegmentMap = {},
): FlagEvaluation {
  if (!flag.enabled) return serve(flag, flag.offVariationId, { kind: "off" });

  const target = flag.targets.find((t) => t.contextKeys.includes(context.key));
  if (target) return serve(flag, target.variationId, { kind: "target" });

  for (const rule of flag.rules) {
    if ("segment" in rule) {
      // Unknown segment keys (e.g. a deleted segment) never match.
      const segment = Object.hasOwn(segments, rule.segment)
        ? segments[rule.segment]
        : undefined;
      if (segment && segmentMatches(segment, context)) {
        return serve(flag, rule.variationId, {
          kind: "segment",
          segment: rule.segment,
        });
      }
      continue;
    }
    if (attributeRuleMatches(rule, context.attributes)) {
      return serve(flag, rule.variationId, {
        kind: "rule",
        attribute: rule.attribute,
      });
    }
  }
  if (flag.rollout?.variations.length) {
    const bucket = rolloutBucket(flag.key, context.key);
    let cumulative = 0;
    for (const candidate of flag.rollout.variations) {
      cumulative += candidate.weight;
      if (bucket < cumulative) {
        return serve(flag, candidate.variationId, { kind: "rollout" });
      }
    }
  }

  return serve(flag, flag.defaultVariationId, { kind: "default" });
}
