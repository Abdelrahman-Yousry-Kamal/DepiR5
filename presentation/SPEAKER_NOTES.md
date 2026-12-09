# Carepoint Speaker Notes & Instructor Q&A Guide (Slides 1–35)

Follow this script alongside [`carepoint-presentation.tex`](carepoint-presentation.tex). Estimated pacing: **~20–25 minutes** (20s per summary slide, 45–60s per architecture/code deep dive), leaving time for live AWS/`kubectl` verification.

---

## Part 1 — Development Core (Slides 1–8 · ~5 min)

### Slide 1 — Title & Scope
- Open strongly: *"Carepoint isn't just a CRUD clinic app—we designed the application core specifically so it drops cleanly onto cloud Kubernetes without rewriting code or fighting container race conditions."*
- Highlight the two-part structure: quick tour of the app first, then deep focus on Docker, AWS, Terraform, Ansible, `k3s`, and Prometheus/Grafana.

### Slide 2 — Clinical Problem & Three Role Boundaries
- Walk through Patient (`6` routes), Doctor (`7` routes), and Administrator (`4` routes) portals.
- Key governance guarantee: newly registered doctors start `pending` and stay hidden until an Admin approves their medical license; Admins never inspect private `consultation_notes`.

### Slide 3 — Application Architecture & Tech Stack
- Trace left-to-right: React 18 SPA → FastAPI REST JSON → PostgreSQL 16 + `StorageBackend` (`Local`/`S3`).
- Bridge directly into production: FastAPI holds **zero in-memory HTTP session state** (uses Bearer JWTs + env vars), making horizontal scaling in Kubernetes painless.

### Slide 4 — Frontend Engineering (`frontend/src/lib/api.ts`)
- Explain the `21` routes (`3` public, `1` shared settings, `6` patient, `7` doctor, `4` admin) and React Query (`staleTime: 10_000`).
- Mention the real production fix shown in the snippet: building with empty `VITE_API_BASE_URL=""` emits relative `/api/...` paths so the exact same Nginx image serves local Docker Compose and cloud Traefik Ingress without rebuilding JS assets.

### Slide 5 — FastAPI Layered Backend & 33 REST Endpoints
- Emphasize layering: `routers/` stays thin; `dependencies/` enforces active status & RBAC; `services/` owns transactions; `models/` defines SQLAlchemy 2.0 tables.
- Highlight operational endpoints in `main.py`: `GET /health` pings PostgreSQL directly (`503` if disconnected), powering Docker & Kubernetes readiness checks.

### Slide 6 — PostgreSQL Schema & Partial Unique Index
- Summarize the `8` normalized tables and `TIMESTAMP WITH TIME ZONE` UTC storage.
- Point directly at `uq_appointments_doctor_active_start`: because it filters `WHERE status IN ('pending', 'confirmed')`, cancelled slots free up automatically while preventing simultaneous duplicate bookings.

### Slide 7 — Concurrency Safety (`appointment_service.py`)
- Explain the distributed problem: when Kubernetes runs `2–6` backend pods concurrently, a simple Python lock would only guard one pod.
- Walk through the two-tier defense: `select(Doctor)...with_for_update()` serializes bookings at the database row level, and catching `IntegrityError` returns clean HTTP `409 Conflict`.

### Slide 8 — Security, Storage Abstraction & Tests
- Summarize Argon2id password hashing + stateless PyJWT tokens, the pluggable `StorageBackend` factory (`LocalStorageBackend` ↔ `S3StorageBackend`), and the `20` automated tests (`13` Pytest + `7` Vitest).

---

## Part 2 — Docker & Reverse Proxy (Slides 9–13 · ~4 min)

### Slide 9 — Production Transition
- Pause here to set up the 4-layer DevOps mental model: **Docker** packages, **AWS/Terraform** provisions, **Ansible** automates OS/K8s setup, and **`k3s`** runs/scales workloads.

### Slide 10 — Why Docker & `.dockerignore` Hygiene
- Point out why plain `.env` in `.dockerignore` isn't enough under nested monorepos (`backend/.env`, `frontend/.env`). Recursive `**/.env` keeps credentials out of image layers and shrinks context size to `~134.6 kB`.

### Slide 11 — Backend Dockerfile (`docker/backend.Dockerfile`)
- Walk down the multi-stage build: build wheels once in `/opt/venv`, ship clean slim image running strictly as non-root `appuser` (`UID 10001`).
- Key flags: `--proxy-headers --forwarded-allow-ips "*"` ensures real client IPs reach logs behind Traefik/Nginx, and `CMD` intentionally skips migrations so scaled pods never fight over DDL locks.

### Slide 12 — Frontend Dockerfile (`docker/frontend.Dockerfile`)
- Static build in `node:24-alpine` copied into unprivileged `nginxinc/nginx-unprivileged:1.27-alpine` (`UID 101`, port `8080`).
- Zero Node.js runtime in production; `/assets/` gets immutable 1-year browser caching while `/index.html` stays `no-store`.

### Slide 13 — Nginx Proxy & 4-Network Compose Isolation
- Explain `resolver 127.0.0.11 valid=10s` + `$backend_upstream` variable: avoids cached stale container IPs during updates.
- Show Compose network segmentation: `nginx` and `frontend` sit outside `db_net`—only `backend` and one-shot `migrate` can reach PostgreSQL (`:5432`).

---

## Part 3 — AWS Cloud Role & Terraform (Slides 14–19 · ~5 min)

### Slide 14 — Role of AWS in Production
- Explain AWS responsibilities across 5 pillars: **VPC/IGW** (isolated network), **Security Group** (perimeter firewall), **EC2 `t3.small` + encrypted `gp3` + static EIP** (compute/storage/fixed endpoint), **IAM Role + IMDSv2** (keyless auth), and **ECR** (private vulnerability-scanned registry).
- Highlight cost control: runs full `k3s` demo stack cleanly on a single `t3.small` without paid ALB/NAT Gateway/EKS control-plane fees.

### Slide 15 — Why Terraform? (`20` Resources)
- Terraform enforces declarative cloud state (`terraform.tfstate`), supports both standard AWS accounts and AWS Academy Learner Labs (`instance_profile_name`), and tears down cleanly with `terraform destroy`.

### Slide 16 — Security Group & Demo Monitoring Rule (`security.tf`)
- Point to the locked boundary: only `80`/`443` public; `22` scoped to `var.my_ip_cidr`; internal ports (`5432`, `8000`, `8080`, `6443`) completely closed.
- Share the practical demo insight: `var.demo_monitoring_ports` defaults to `[]` in production, and temporarily opens `9100`/`9090`/`3000` only when demonstrating external Prometheus scraping.

### Slide 17 — EC2 Hardening & Data Protection (`ec2.tf`)
- Emphasize two details instructors love:
  1. `http_tokens = "required"` enforces IMDSv2 against SSRF credential theft.
  2. `lifecycle { ignore_changes = [ami] }` stops newer Ubuntu 24.04 AMI releases from accidentally replacing the live EC2 instance and wiping the Postgres disk.

### Slide 18 — Keyless IAM Role & Private ECR (`iam.tf`, `ecr.tf`)
- Zero long-lived AWS access keys inside EC2 or Kubernetes; `AmazonEC2ContainerRegistryReadOnly` grants only pull permission, while `scan_on_push = true` scans every pushed image.

### Slide 19 — Terraform → Ansible Contract (`inventory.tf`)
- Explain how `local_file.ansible_inventory` bridges infrastructure provisioning and OS automation: outputs static Elastic IP, VPC `private_ip`, and `public_hostname` straight into `ansible/inventory/hosts.ini` (`0600`).

---

## Part 4 — Ansible Automation (Slides 20–23 · ~4 min)

### Slide 20 — Why Ansible? (`deploy.yml`)
- Contrast responsibilities clearly: Terraform builds the server; Ansible prepares Ubuntu, installs `k3s`, configures monitoring exporters, injects secrets safely, and converges at `changed=0`.
- Mention `--tags deploy` for fast code-only rollouts and `deploy-compose.yml` preserved as a single-host fallback.

### Slide 21 — `common` Role (`node_exporter` & Swap)
- Note two critical production protections:
  1. `prometheus-node-exporter` is installed and started on port `:9100` automatically by Ansible.
  2. An idempotent `2 GB /swapfile` protects a `2 GB` `t3.small` node from OOM kills during rolling deployments or HPA bursts.

### Slide 22 — `k3s` Role & 6-Hour ECR Refresh Timer
- `k3s` installs with `--kubelet-arg=fail-swap-on=false`, then waits for `coredns`, `local-path-provisioner`, `metrics-server`, and `traefik`.
- Key insight: AWS ECR registry tokens expire every **12 hours**. Our `systemd` timer runs `/usr/local/bin/refresh-ecr-secret.sh` every **6 hours** via EC2 IMDSv2 IAM credentials so HPA pods scaling up days later never hit `ImagePullBackOff`.

### Slide 23 — `k8s_deploy` Rollout Safety
- Walk through the safety checks: placeholder secret assertions, in-memory `carepoint-secrets` (`no_log: true`), `kubectl diff`-gated Postgres apply, conditional `Job/db-setup`, optional idempotent `app.seed`, and automated HTTP checks against Traefik (`127.0.0.1/`, `/health`, `/openapi.json`).

---

## Part 5 — Kubernetes (`k3s`) & Interaction Contracts (Slides 24–28 · ~4 min)

### Slide 24 — Why `k3s` Over Plain Compose?
- Summarize self-healing, rolling updates with health probes, ClusterIP load balancing, Traefik Ingress, `metrics-server` HPA autoscaling, and multi-node portability—all without paying EKS control-plane charges during demos.

### Slide 25 — Cluster Topology (`01`–`08`)
- Trace a request visually from Traefik Ingress (`07`) through `Service/backend` & `Service/frontend` (`05`/`06`) to HPA-managed Pods (`08`), then over ClusterIP headless DNS to `StatefulSet/postgres` (`03`) on its `5Gi` `local-path` PVC.

### Slide 26 — Stateful Postgres & `Job/db-setup`
- Explain why Postgres runs as a `StatefulSet` with `PGDATA=/var/lib/postgresql/data/pgdata` (`5Gi local-path` PVC) while Alembic migrations run once inside `Job/db-setup` as non-root `UID 10001`.

### Slide 27 — Probes & HPA Elasticity (`05-backend`, `08-hpa`)
- Explain two deliberate design decisions:
  1. `spec.replicas` is omitted from Deployments so re-running `kubectl apply` never resets HPA's live replica count (`2..6` backend @ `70%` CPU, `2..4` frontend @ `75%` CPU).
  2. `readinessProbe` checks `/health` (PostgreSQL connectivity) while `livenessProbe` checks `/` so DB maintenance pauses traffic without restarting healthy Python Pods.

### Slide 28 — Five Tool Interaction Contracts
- Use this table as your master defense summary: every tool hands off strict interfaces (`hosts.ini`, relative `/api` + `--proxy-headers`, IMDSv2→`ecr-regcred`, `@postgres:5432`, stateless JWTs).

---

## Part 6 — Prometheus & Grafana Observability (Slides 29–33 · ~4 min)

### Slide 29 — Live Foundation vs Target Monitoring Stack
- Be transparent (instructors appreciate engineering honesty): `prometheus-node-exporter` (`:9100`), `k3s` `metrics-server`, `/health`/`/healthz`, and `demo_monitoring_ports` are already automated in Terraform/Ansible; the full Prometheus/Alertmanager/Grafana stack (`prometheus.yml`, `alerts.yml`, Grafana dashboards) is specified step-by-step in `docs/monitoring-alerts.md`.

### Slide 30 — Exporters, Prometheus, Alertmanager & Grafana Roles
- Clarify distinct roles: **Exporters** expose metrics (`Node Exporter`, `FastAPI /metrics`, `postgres-exporter`, `cAdvisor`, `blackbox-exporter`); **Prometheus (`:9090`)** scrapes every 15s and evaluates rules; **Alertmanager (`:9093`)** deduplicates & sends Slack/email alerts; **Grafana (`:3000`)** visualizes PromQL metrics cleanly.

### Slide 31 — FastAPI `/metrics` & `prometheus.yml`
- Explain internal-only metric security: `prometheus-fastapi-instrumentator` sets `include_in_schema=False`, Nginx/Ingress never exposes `/metrics` publicly, and `postgres_exporter` uses a least-privilege read-only DB role (`GRANT pg_monitor`).

### Slide 32 — PromQL Alert Rules (`alerts.yml`)
- Walk through practical alerts: `CarepointTargetDown` (`up == 0`), `CarepointHttpProbeFailed`, `HighApi5xxErrorRate` (`> 5%` with `clamp_min`), `HighApiLatencyP95` (`> 1.0s`), `PostgresDown`, and `HostDiskSpaceCritical` (`> 92%` root EBS protection).

### Slide 33 — Grafana Dashboards & Secure Access
- Highlight prebuilt dashboard IDs (`1860` Node Exporter Full, `14282` cAdvisor, `9628` PostgreSQL) + custom API rate/error/latency panels, bound strictly to `127.0.0.1:3000` and accessed via SSH local port forwarding (`ssh -N -L 3000:127.0.0.1:3000`).

---

## Part 7 — Verification & Q&A (Slides 34–35 · ~2 min)

### Slide 34 — Instructor Verification & Cloud Scaling Path
- Run `terraform output`, `kubectl get pods,svc,ingress,pvc,hpa`, `ansible-playbook ...` (showing `changed=0`), and `curl http://<EIP>/health` + `:9100/metrics` live if asked, then summarize the clean step-up path to multi-node `k3s` and managed EKS + RDS + S3.

### Slide 35 — Takeaways & Common Instructor Questions
**Prepared Quick Answers:**
- *"What happens if EC2 stops and restarts?"* → Elastic IP keeps the public endpoint unchanged (`hosts.ini`), `5Gi local-path` persists database rows, `systemd` restarts `k3s` & `node_exporter`, and the ECR timer refreshes registry credentials within 5 minutes of boot (`OnBootSec=5min`).
- *"Why didn't you run Prometheus Grafana directly on the `t3.small`?"* → A `t3.small` has `2 GB` RAM shared by Postgres, k3s control plane, Traefik, and 4–10 app Pods; keeping `node_exporter` on EC2 while running Prometheus/Grafana externally (or stepping up to a larger instance / monitoring node) protects clinical workloads from memory starvation while letting `docs/monitoring-alerts.md` wire up full observability cleanly.
- *"How do you avoid resetting HPA during deployments?"* → `spec.replicas` is omitted from `05-backend.yaml` and `06-frontend.yaml` so Kubernetes HPA (`08-hpa.yaml`) retains sole ownership of replica count.
