# JavaScript Fixture — Expected Results

Hand-authored expectations for the JavaScript provider tests.

```json
{
  "commonjs": {
    "file": "js-modules/src/math.cjs",
    "owner": null,
    "name": "add",
    "language": "javascript",
    "directCalls": ["log"]
  },
  "ecmascript": {
    "file": "js-modules/src/math.mjs",
    "owner": null,
    "name": "subtract",
    "language": "javascript",
    "directCalls": ["normalize"]
  },
  "class": {
    "file": "js-modules/src/class.js",
    "owner": "PaymentStore",
    "name": "save",
    "directCalls": ["persist"]
  },
  "dynamic": {
    "file": "js-modules/src/dynamic.js",
    "name": "invoke",
    "expectedDestination": null,
    "limitations": "The handler is selected dynamically; no destination may be fabricated."
  },
  "limitations": [
    "JavaScript call hierarchy may be incomplete for dynamically selected functions.",
    "Functions assigned to variables may be exposed as variable symbols in some provider versions."
  ]
}
```
