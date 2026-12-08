# Napkin Runbook

## Execution & Validation

1. **[2026-12-08] Runner uses native browser modules**
   Do instead: serve the repository over HTTP and verify Three.js scenes in a WebGL browser. There is no build step.

## Domain Behavior Guardrails

1. **[2026-12-08] Runner gameplay advances scenery toward the player**
   Do instead: keep the player near z = 0 and use the same frame distance for moving scenery and swept collision checks.
