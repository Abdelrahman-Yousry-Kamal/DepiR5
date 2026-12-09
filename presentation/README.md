# Carepoint Architecture Presentation (Overleaf / LaTeX Beamer)

This directory contains a 35-slide 16:9 presentation covering both the full-stack application core and the cloud production / observability architecture of Carepoint.

## Files
- [`carepoint-presentation.tex`](carepoint-presentation.tex) — Self-contained 35-slide Beamer deck (`aspectratio=169`) in Overleaf `pdfLaTeX`, matching Carepoint's clinical teal/mint visual design (`#0D3C43`, `#3FD0A5`, `#F6F8F7`), with real repository code snippets, TikZ topology diagrams, and built-in `\note{...}` presenter cues.
- [`SPEAKER_NOTES.md`](SPEAKER_NOTES.md) — Slide-by-slide speaker script, pacing notes, and likely instructor Q&A covering Slides 1–35.

## Slide Breakdown (35 Slides)
- **Slides 1–8 (Development Core)**: Clinical personas, React + FastAPI + PostgreSQL tech stack, `frontend/src/App.tsx` (21 routes) & relative `/api` normalization, FastAPI layered architecture (33 endpoints), PostgreSQL 16 schema (8 tables & partial unique index), `SELECT ... FOR UPDATE` double-booking prevention, Argon2id/JWT + `StorageBackend` (`Local`/`S3`) + 20 tests.
- **Slides 9–13 (Docker & Reverse Proxy)**: Multi-stage `backend.Dockerfile` (`UID 10001`), `frontend.Dockerfile` (`UID 101`, `nginx-unprivileged`), `.dockerignore` hygiene, dynamic DNS Nginx reverse proxy, and 4-network Compose isolation.
- **Slides 14–19 (AWS Cloud & Terraform IaC)**: AWS service mapping (VPC, SG, EC2 `t3.small`, encrypted `gp3`, static EIP, IAM Role, ECR), Terraform's 20 resources, VPC security rules + `demo_monitoring_ports`, `ignore_changes = [ami]`, keyless IAM/ECR pulls, and `inventory.tf` → `hosts.ini`.
- **Slides 20–23 (Ansible Automation)**: Playbook roles (`common`, `k3s`, `k8s_deploy`), `prometheus-node-exporter` & 2 GB `/swapfile`, automated 6-hour ECR pull token refresh timer, `kubectl diff` Postgres gating, and `changed=0` idempotency.
- **Slides 24–28 (Kubernetes `k3s` & Integration Contracts)**: Why `k3s` vs Compose, cluster resource diagram (`01`–`08`), StatefulSet Postgres + `Job/db-setup` migrations, omitted `spec.replicas` + HPA (`2--6` backend / `2--4` frontend), and the 5 end-to-end tool interaction contracts.
- **Slides 29–33 (Observability: Prometheus & Grafana)**: Deployed foundation (`node_exporter :9100`, `metrics-server`, `demo_monitoring_ports`) vs full `docs/monitoring-alerts.md` stack, exporter topology, FastAPI `/metrics` & `prometheus.yml`, PromQL alert rules + Alertmanager, and Grafana dashboards (`1860`, `14282`, `9628`) over SSH tunnel.
- **Slides 34–35 (Verification & Summary)**: Live instructor verification commands, multi-node / EKS+RDS scaling roadmap, and final takeaways.

## Using in Overleaf
1. Create a **Blank Project** in Overleaf and paste [`carepoint-presentation.tex`](carepoint-presentation.tex) into `main.tex`.
2. Ensure compiler is **`pdfLaTeX`** (standard packages only: `helvet`, `mathpazo`, `courier`, `xcolor`, `tikz`, `tcolorbox`, `listings`, `booktabs`, `array`).
3. Click **Recompile** and download your 35-slide PDF.
4. *(Optional)* Change `\setbeameroption{hide notes}` near line 21 to `\setbeameroption{show notes}` if you want speaker notes included on PDF note pages.
