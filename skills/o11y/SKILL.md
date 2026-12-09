---
name: o11y
description: Observability conventions for logs, metrics, traces, and telemetry events.
  Use when adding, changing, or reviewing logging, instrumentation, metrics, tracing,
  OpenTelemetry, telemetry events, error reporting, or dashboards and alerts, or when
  deciding what a service should emit at a boundary. Language skills own the library
  specifics; this skill owns the shared rules.
---

# Observability

## Core principle

Every signal answers a question that someone will ask when the system misbehaves.
If you cannot name the question, do not emit the signal.

Instrument boundaries and transitions, not computation. The pure core returns values;
the shell that calls it records what happened.

## Before you add anything

1. Find the project's existing setup: logger, metadata or context helpers, telemetry
   event names, metric registry, tracer, redaction helpers. Reuse them.
2. Match the existing field names and event names. Consistency across the codebase is
   worth more than a better name in one place.
3. Add only the instrumentation the change needs. Do not instrument code you did not
   touch, and do not add metrics or spans "for later".

## Pick the signal

| Question                                              | Signal            |
| ----------------------------------------------------- | ----------------- |
| How often, how slow, how many failed, over time?      | Metric            |
| What happened to this one request, job, or entity?    | Structured log    |
| Where did the time go across calls and services?      | Trace span        |
| Which other code must react to this happening?        | Telemetry event   |

Do not use logs as metrics. Counting log lines is slow, expensive, and breaks when
someone edits the message.

## Where to instrument

Instrument at these points:

- Inbound boundaries: request, message, job, or command received and completed.
- Outbound boundaries: calls to databases, HTTP services, queues, LLMs, file systems.
- State transitions in the domain model. Record `from`, `to`, and the cause.
- Decisions that are invisible from the outside: a retry, a fallback, a cache miss, a
  rejected input, a skipped step.

Do not instrument these:

- Pure functions. Return a result that says what happened, and let the caller record it.
- Every step of a loop. Record the aggregate (count, duration, failures).
- Entry and exit of every function. That is a trace's job, at a boundary.

## Structured logs

- Use a constant message and put the variable parts in fields.
  `"payment captured" amount_cents=1200 order_id=...`, not
  `"captured 1200 for order 81"`.
- Name fields in `snake_case`. Put the unit in the name: `duration_ms`, `size_bytes`,
  `timeout_s`.
- Use the same field name for the same concept everywhere: `user_id`, not `user_id`
  here and `uid` there. If the project uses OpenTelemetry semantic conventions, follow
  them.
- Attach correlation fields (`trace_id`, `request_id`, `job_id`) through the logger's
  context or metadata, once, at the boundary. Do not pass them by hand to every call.

### Levels

- `error`: something failed that a person must look at. Each one should be actionable.
- `warning`: degraded but handled: a retry succeeded, a fallback was used, a limit was
  near.
- `info`: lifecycle events a person would want in a timeline: started, completed,
  state changed.
- `debug`: detail for development. Assume it is off in production.

If an `error` line fires during normal operation, it is the wrong level, or there is a
bug to fix.

### Errors

- Log an error once, at the layer that handles it. Do not log and then re-raise, and do
  not log at every layer it passes through.
- Record the structured error kind as a field (`error_kind=timeout`), plus the message.
  Alerts and queries group by the kind, not by the free text.
- Do not swallow an error because it was logged. A log line is not error handling.

## Metrics

- For request-driven services, use RED: rate, errors, duration. For resources (pools,
  queues, workers), use USE: utilization, saturation, errors.
- Measure latency with a histogram. Averages hide the tail.
- Counters only go up. Use a gauge for values that go up and down.
- Name metrics with the unit and a `_total` suffix for counters, following the
  project's convention: `http_request_duration_ms`, `jobs_failed_total`.
- Labels must have a small, bounded set of values: `status`, `method`, `route`,
  `error_kind`. Never use IDs, emails, raw paths, or free text as labels. Each unique
  label combination is a separate time series.

## Traces

- Create a span for each unit of work that crosses a boundary or that is slow enough to
  matter.
- Use low-cardinality span names: `GET /users/:id`, `db.query orders.insert`. Put the
  specific values in attributes.
- Propagate context across process and service boundaries with the standard headers or
  message metadata. A trace that stops at a queue is half a trace.
- On failure, set the span status to error and record the error kind.

## Telemetry events

When other code consumes an event (metrics handlers, audit, tests), the event is a
public API:

- Name events as a stable path: `[:app, :orders, :checkout, :stop]` or
  `app.orders.checkout.completed`.
- Keep measurements (numbers) separate from metadata (context).
- Changing an event's name or shape is a breaking change. Treat it like changing a
  function signature.

## Sensitive data

- Never emit secrets, tokens, passwords, keys, session cookies, or full request and
  response bodies.
- Do not emit personal data (names, emails, addresses, free-text user input) unless the
  project has a stated policy that allows it. Emit an ID instead.
- Redact at the type, not at each call site: give secret-bearing types a redacting
  printer or serializer, so a careless log line cannot leak them.
- Emit sizes and counts instead of contents: `body_size_bytes`, `item_count`.

## Testing

- Test events and metrics that other code depends on: assert the event name,
  measurements, and metadata.
- Do not assert on log message text. Assert on the behavior instead.

## Review checklist

- [ ] Each new signal answers a named question.
- [ ] Instrumentation is at boundaries and transitions, not inside pure code.
- [ ] Logs are structured, with constant messages and units in field names.
- [ ] Field and event names match the existing conventions.
- [ ] Each error is logged once, where it is handled, with an error kind.
- [ ] Metric labels and span names have bounded cardinality.
- [ ] No secrets or personal data in logs, labels, attributes, or event metadata.
- [ ] Correlation IDs come from context, not from manual threading.
- [ ] Nothing was instrumented speculatively.
