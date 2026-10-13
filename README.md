# K-WebArena (anonymous repository)

K-WebArena is a benchmark of 1,081 tasks on six self-contained Korean web environments. This repository holds
the evaluation harness, the six environments, and the task data:

| folder | contents |
|---|---|
| `harness/` | evaluation harness (`kab`) |
| `environments/` | the six web apps |
| `docker-compose.yml` | starts all six environments |
| `tasks/`, `annotations/`, `task_data/` | the 1,081 tasks, context-independent / locally grounded labels, and the 9 images used by 13 tasks; see `DATA_README.md` |

## Environments

| environment | source folder | port | notes |
|---|---|---|---|
| course timetable and reviews | `environments/alltime-mock` | 5173 | needs the MariaDB service in the compose file |
| shopping | `environments/naver-shopping-clone` | 8083 | static build |
| maps | `environments/naver-map-clone` | 8082 | |
| seller console | `environments/smartstore-admin-mock` | 8084 | static |
| marketplace | `environments/karrot_market` | 8081 | PostgreSQL, seeded from `prisma/dump.sql` on first start |
| civil services | `environments/gov24` | 8086 | in-memory state, reset through an API |

```bash
docker compose up -d --build        # builds all six from source; first build takes several minutes
```

The marketplace has a generated seller that answers negotiation and chat tasks with a Gemini model on Vertex AI.
To run those tasks, set `GOOGLE_CLOUD_PROJECT` (the model is `SELLER_AI_MODEL`, default `gemini-2.5-flash` in the compose file), uncomment the credentials volume
in the compose file and point `GCLOUD_ADC` at an application-default-credentials file. Without them the other
tasks in that environment still run, but tasks that need the seller's reply cannot be completed.

The civil-services clone imitates a government portal, so the released build shows a notice on every page ("research sandbox, not an official service") and says so in the page title.
The evaluation runs in the paper used the unmodified page; to reproduce them set `GOV24_SANDBOX_BANNER=0` for the `gov24` service in the compose file.

## Running the benchmark

```bash
cd harness
pip install -e . && playwright install chromium
kab validate --tasks ../tasks/kwebarena_1081.json           # schema check
kab run --tasks ../tasks/kwebarena_1081.json --agent openrouter --model google/gemini-3-flash-preview
# other agents: openai, gemini, vertexai, claude; --base-url for any OpenAI-compatible server;
# --task-id / --task-range select a subset; run shared-state sites (course platform, marketplace, civil services) serially
```

Model, step limit and observation modes are set in `configs/default.yaml`. API keys come from environment variables.
Tasks that start from a state (login, reset) call the environment's reset endpoint with the token from
`BENCHMARK_RESET_TOKEN` (default `benchmark-reset-2024`, a sandbox-only value).

## Data handling

All six environments are synthetic clones populated with data collected from public pages. Personal information in
that data was removed or replaced before packaging: instructor names are mapped one to one to synthetic names, user
marketplace nicknames are replaced, and phone numbers, e-mail addresses, chat links and street addresses in
marketplace and shopping text are replaced by placeholders. Third-party content is provided for research use only. The seller personas of the marketplace derive from NVIDIA's Nemotron-Personas-Korea dataset (CC BY 4.0, https://huggingface.co/datasets/nvidia/Nemotron-Personas-Korea). No file in this package contains author or
institution information.
