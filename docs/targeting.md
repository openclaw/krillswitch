---
title: Targeting and rollouts
description: Target identities, match attributes, and assign stable percentage cohorts.
---

# Targeting and rollouts

## Precedence

Enabled flags check exact context keys, then ordered attribute and segment rules, then the percentage split. The first match wins. Without a match, the flag serves its default variation.

## Context targets

Use a target to pin one or more context keys to a variation. This is the highest-priority enabled-state match.

Good uses include a QA account, a known workspace, or an early-access customer.

## Attribute rules

A rule compares one context attribute with its configured values. Omitting `operator` selects `in`.

Only attributes present on the context itself count. Missing attributes never match, including with `not_in`; inherited JavaScript properties are not targeting data. Likewise, an unknown or deleted segment never matches, even when its key is `constructor`.

```json
{
  "variationIndex": 0,
  "attribute": "role",
  "values": ["admin", "owner"]
}
```

| Operator | Match |
| --- | --- |
| `in`, `not_in` | Exact membership or exclusion. The number `1`, string `"1"` and boolean `true` are distinct. |
| `contains`, `starts_with`, `ends_with` | A string attribute contains, starts with or ends with any listed value. |
| `gt`, `gte`, `lt`, `lte` | Compare numbers or numeric strings against one threshold. |
| `semver_gt`, `semver_lt` | Compare one to three numeric version components. A leading `v`, prerelease labels and build metadata are ignored. |
| `before`, `after` | Compare date strings or Unix timestamps in milliseconds against one threshold. |

## Segment rules

Segments group context keys and attribute rules within a project. A flag rule can reference a segment by key. Public evaluation and operator evaluation (including `krillswitch eval`) use the same project segments, so the same context matches the same segment rules.

## Percentage splits

A split distributes contexts across variations with integer weights totaling 100. Bucketing hashes the flag key with the context key, so the same identity remains in the same cohort across requests and Worker isolates.

Changing weights can move identities. Treat rollout edits as production changes, inspect the resulting change-log entry, and use stable context keys.

## CLI replacement model

`flags targeting set` replaces the entire targeting specification. Omitted dimensions are cleared.

```sh
krillswitch flags get souls -p clawhub -e production --json

krillswitch flags targeting set souls -p clawhub -e production --targeting '{
  "allowlist": [{ "variationIndex": 0, "contextKeys": ["user-123"] }],
  "rules": [{ "variationIndex": 0, "attribute": "plan", "values": ["pro"] }],
  "split": [
    { "variationIndex": 0, "weight": 10 },
    { "variationIndex": 1, "weight": 90 }
  ]
}'
```

Read the current flag first when you intend to preserve an existing dimension.

## Evaluation reasons

The API returns one of `off`, `target`, `rule`, `segment`, `rollout`, or `default`. Rule reasons include the matching attribute name; segment reasons include the matching segment key. These reasons are useful in diagnostics and live verification.
