# Code Flow Performance Report

Date: 2026-12-03

## Environment

| Item | Value |
|---|---|
| Node.js | v24.19.0 |
| Platform | linux |
| Extension Host | VS Code 1.149.0 |
| Dart extension | 3.148.0 |
| Graph | synthetic fake-adapter graph with 300 unique nodes and 1,000-edge budget |
| Command | `npm run benchmark:codeflow` |

## Synthetic graph measurements

Actual output from `scripts/codeflow-benchmark.cjs`:

| Metric | Value |
|---|---:|
| Engine start | 5.77 ms |
| Expanding 3 loaded nodes | 2.72 ms |
| Loaded nodes | 300 |
| Loaded edges | 499 |
| Visible occurrences | 500 |
| Outgoing cache entries | 4 |
| Outgoing cache size | 571,792 bytes |
| Implementation cache | 0 entries |
| Source cache | 0 entries |
| Extension Host heap delta | 1,788,088 bytes |

The occurrence limit (500) stopped further expansion before the 1,000-edge limit.
The engine retained the loaded graph and reported the limit rather than creating
unbounded state.

### Repeated lifecycle (synthetic)

Five start/expand/dispose cycles completed in **25.3 ms**. The observed heap
delta after those cycles was **962,968 bytes**. This is a single observation, not
a leak conclusion; a controlled UI lifecycle run remains outstanding.

## Real-provider observations

The real Extension Host suite records provider work through structured
diagnostics. In the recorded run, individual Dart/TypeScript provider scenarios
completed in roughly the following observed windows:

- Dart source/call scenarios: about 40–220 ms per test body.
- TypeScript/JavaScript scenarios: about 80–900 ms per test body, with the first
  TypeScript request including language-server warm-up.

These are observed test durations, not a controlled provider benchmark. The
synthetic benchmark deliberately does not claim provider timing.

## What is measured and what is not

Measured:
- Flow Engine start and expansion duration.
- Node, edge and occurrence counts.
- Cache entry and byte counts.
- Extension Host heap delta for the synthetic scenario.

Not measured as product guarantees:
- Provider request latency across machines.
- Webview memory (not reliably measurable in this environment).
- Render duration across themes and window sizes.
- Long-running leak behavior over many hours.

The test suite emits request/completion/failure/timeout/cache diagnostics with
durations and trace IDs for provider operations. A real-provider performance
claim requires a controlled repeated benchmark and is not made here.

## Remaining limitations

- The 8 MiB cache budget is an estimate, not an absolute process memory limit.
- The synthetic graph uses a fake adapter; it validates engine behavior and
  limits, not language-server performance.
- Webview rendering duration was not collected in this environment.
- No screenshots or UI frame timings were produced for the performance report.
