# Vighneshwara C · Data Engineer Portfolio

**Live site: [https://vighc.github.io/](https://vighc.github.io/)**

An interactive, data-engineering themed portfolio.

- **SQL console**: query my experience, impact, projects and stack with real SQL
- **Live pipeline**: run an ingest → process → model → orchestrate → serve simulation, including a data-quality gate that blocks bad data
- **Data lineage graph**: trace the Merch360 warehouse (Raw → Curated → Cost Attribution → Gold) upstream and downstream
- **Store Intelligence AI agent demo**: watch a LangGraph agent route a question through its tools, with a trace and grounded answer
- Keyboard shortcuts (press `?`), light/dark theme, mobile friendly

Built with plain HTML, CSS and JavaScript. No frameworks, no build step.

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.
