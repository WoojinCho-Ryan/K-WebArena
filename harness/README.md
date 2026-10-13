# kab: evaluation harness

Playwright-based harness that runs a web agent on K-WebArena tasks and scores the outcome.

```bash
pip install -e .
playwright install chromium
kab validate --tasks ../tasks/kwebarena_1081.json     # schema check
kab run --tasks ../tasks/kwebarena_1081.json --agent openrouter --model google/gemini-3-flash-preview
# other agents: openai, gemini, vertexai, claude; --base-url for any OpenAI-compatible server;
# --task-id / --task-range select a subset; run shared-state sites (course platform, marketplace, civil services) serially
```

`configs/default.yaml` sets the model, step limit, observation modes (screenshot, accessibility tree) and the judge model.
Evaluation types: `string_match`, `llm_judge`, `local_storage_check`, `state_assert`, `local_storage_and_string_match`
(see `kab/eval/`). Model API keys are read from the environment; none are stored in the package.
