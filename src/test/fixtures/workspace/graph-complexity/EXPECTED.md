# Graph Complexity Fixture — Expected Results

Hand-authored expectations for graph limits, cycle and shared-path tests.

```json
{
  "directRecursion": "directRecursion calls itself",
  "indirectRecursion": "indirectA -> indirectB -> indirectA",
  "sharedDependency": "LeftOwner.run and RightOwner.run both call sharedDependency",
  "identicalNames": "LeftOwner.run and RightOwner.run are distinct symbols",
  "deepChain": "deepEntry reaches deep10 through ten direct levels",
  "manyCalls": "manyCalls has 30 direct leaf calls and may exceed one presentation batch",
  "limitations": [
    "Provider call order is not guaranteed to match source order.",
    "The graph must stop circular expansion based on path ancestors, not a global visited set."
  ]
}
```
