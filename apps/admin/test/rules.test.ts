import { expect, it } from "vitest";
import { fromDraft } from "../src/pages/flagDetail/draft";
import { parseAttributeRule, splitList } from "../src/rules";

it("keeps user keys as text and types only rule values", () => {
  const input = " abc, 04, true, \n false, , Infinity ";
  expect(splitList(input)).toEqual(["abc", "04", "true", "false", "Infinity"]);
  expect(
    parseAttributeRule({
      attribute: " level ",
      operator: "in",
      valuesRaw: input,
    }),
  ).toEqual({
    attribute: "level",
    operator: "in",
    values: ["abc", 4, true, false, "Infinity"],
  });
});

it.each([
  [" ", "", "a rule is missing its attribute name"],
  ["visits", " ,\n ", "a rule has no values to match"],
  ["visits", "1,2", "a comparison rule needs exactly one value"],
])("validates %s against %s before saving", (attribute, valuesRaw, error) => {
  expect(parseAttributeRule({ attribute, valuesRaw, operator: "gt" })).toEqual({
    error,
  });
});

it("keeps segment and attribute rules in order with their own variation indices", () => {
  const common = {
    operator: "gt",
    attribute: "visits",
    valuesRaw: "2",
    segmentKey: "staff",
  } as const;
  const result = fromDraft(
    {
      enabled: true,
      variations: [
        { name: "", raw: "true" },
        { name: "", raw: "false" },
      ],
      offIndex: 1,
      defaultIndex: 1,
      targets: [],
      rolloutEnabled: false,
      weights: [],
      rules: [
        { ...common, rowId: "a", kind: "segment", variationIndex: 0 },
        { ...common, rowId: "b", kind: "attribute", variationIndex: 1 },
      ],
    },
    "boolean",
  );
  expect("body" in result && result.body.rules).toEqual([
    { variationIndex: 0, segment: "staff" },
    { variationIndex: 1, attribute: "visits", operator: "gt", values: [2] },
  ]);
});
