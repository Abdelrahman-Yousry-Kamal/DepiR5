# Role of Kubernetes, Prometheus, and Grafana in Carepoint

Carepoint currently runs as a single-host, least-privilege **Docker Compose** stack on an Ubuntu 24.04 EC2 instance (`nginx` → `frontend` + `backend` + `migrate` → `db`). Because the application was built as a **stateless REST API** with JWT Bearer authentication, externalizable object storage (`StorageBackend`), health probes (`/health`), and isolated service layers, it maps cleanly to **Kubernetes (Amazon EKS)** with **Prometheus** and **Grafana** when scaling beyond a single EC2 host.

---

## 1. Why Carepoint Is Ready for Kubernetes

Inspecting [docs/architecture.md](architecture.md) and [backend/app/main.py](../backend/app/main.py), four existing architectural traits already match Kubernetes best practices:

1. **Stateless FastAPI Compute**: Authentication uses signed PyJWT tokens with zero server-side session memory, allowing multiple `backend` Pods behind a load balancer.
2. **Database Concurrency Safety**: Appointment booking uses PostgreSQL transactions with `SELECT ... FOR UPDATE` row locking and a partial unique index (`uq_appointments_doctor_active_start`), preventing double-booking race conditions across multiple `backend` Pods.
3. **Separated Database Migrations**: Alembic migrations (`alembic upgrade head`) are already decoupled from the Uvicorn startup command, preventing simultaneous schema migration races when scaling Pods.
4. **Built-in Health Probe & Storage Interface**: `GET /health` verifies PostgreSQL connectivity (`200` vs `503`) for readiness/liveness probes, and [storage.py](../backend/app/core/storage.py) isolates file uploads behind `StorageBackend` (`S3StorageBackend` ready for Amazon S3 instead of container-local disk).

---

## 2. How Kubernetes Replaces and Extends the Current Compose Stack

| Current Compose Component | Kubernetes Equivalent | Role & Production Benefit |
| --- | --- | --- |
| `nginx` container (`docker/nginx.conf`) | **Kubernetes `Ingress` + AWS Load Balancer Controller / NGINX Ingress Controller** | Terminates HTTPS (ACM / cert-manager), routes `/api/*`, `/docs`, `/openapi.json`, `/health` to `backend` Service and `/` to `frontend` Service across all nodes |
| `frontend` container (`frontend:8080`) | **`Deployment` (2+ replicas) + `ClusterIP` Service** | Serves static Vite bundle with high availability across Availability Zones; zero downtime during rolling UI updates |
| `backend` container (`backend:8000`) | **`Deployment` + `ClusterIP` Service + `HorizontalPodAutoscaler` (HPA)** | Auto-scales FastAPI Pods based on CPU/memory or custom Prometheus RPS/latency metrics; enforces `runAsNonRoot` (`UID 10001`) and `readOnlyRootFilesystem` |
| `migrate` one-shot service | **Kubernetes `Job` / Helm `pre-upgrade` Hook** | Executes `alembic upgrade head` once per release before rolling out new `backend` Pods |
| `db` container + `postgres_data` volume | **Amazon RDS for PostgreSQL** (recommended) or PostgreSQL `StatefulSet` + EBS CSI `PVC` | Managed backups, Multi-AZ failover, automated patching, and persistent storage independent of Pod lifecycle |
| `deployment/.env` (`0600`) | **Kubernetes `Secret` + AWS Secrets Manager / External Secrets Operator** | Injects `DATABASE_URL` and `JWT_SECRET_KEY` dynamically without baking secrets into images or storing plaintext files on nodes |
| Compose `internal: true` networks (`frontend_net`, `backend_net`, `db_net`) | **Kubernetes `NetworkPolicy`** | Enforces identical least-privilege pod traffic: only `Ingress` reaches `frontend`/`backend`, and only `backend`/migration `Job` can reach port `5432` |
| `LabInstanceProfile` / S3 env vars | **IRSA (IAM Roles for Service Accounts)** | Grants `backend` Pods scoped S3 access (`AWS_S3_BUCKET`) without static IAM keys |

### Example Request & Deployment Flow in Kubernetes

```text
Internet (HTTPS)
   │
   ▼
[ AWS ALB / Ingress Controller ]
   ├── /            ──▶ [ frontend Service ] ──▶ [ frontend Pods (2..N) ]
   └── /api/*,/docs ──▶ [ backend Service  ] ──▶ [ backend Pods (2..N, HPA) ]
                                                        │
                                                        ├──▶ [ Amazon RDS PostgreSQL ]
                                                        └──▶ [ Amazon S3 (Attachments) ]
```

Before rolling out a new backend tag, CI/CD or Helm executes a single migration `Job`:

```text
[ New Image Pushed to ECR ] ─▶ [ Migration Job (alembic upgrade head) ] ─▶ [ RollingUpdate backend Pods ]
```

---

## 3. How Prometheus Plays a Role

In a multi-Pod Kubernetes cluster (or multi-container Docker host), checking `/health` manually does not catch latency degradation, memory leaks, or connection pool exhaustion. **Prometheus** provides continuous pull-based telemetry and threshold alerting.

### What Prometheus Collects for Carepoint
1. **FastAPI Application Metrics** (via `prometheus-fastapi-instrumentator` on `/metrics`, kept internal via `ClusterIP`/never exposed through Ingress):
   - Request throughput (RPS) per route (`/api/appointments`, `/api/doctors`, `/api/auth/login`)
   - HTTP status breakdown (`2xx`, `4xx`, `5xx` error rates)
   - Request latency histograms (`p50`, `p95`, `p99`) — vital for spotting slow slot-calculation or SQL queries
2. **PostgreSQL & Connection Metrics** (via `postgres_exporter`):
   - Active vs `max_connections` (alerts before `backend` Pods exhaust DB connections during HPA scale-out)
   - Transaction rollbacks, lock waits (including `SELECT ... FOR UPDATE` contention on busy doctor booking slots), and table/index bloat
3. **Kubernetes & Container Metrics** (via `kube-state-metrics` + `kubelet`/`cAdvisor` + `node_exporter`):
   - Pod restarts (`CrashLoopBackOff`), `OOMKilled` events, CPU/memory throttling against resource limits
   - Node disk pressure and EBS `PersistentVolumeClaim` utilization
4. **Synthetic Endpoint Probes** (via `blackbox_exporter`):
   - Periodic HTTP checks against `/health`, `/healthz`, and `/openapi.json` to verify end-to-end Ingress → FastAPI → PostgreSQL reachability.

### How Prometheus Integrates with Kubernetes (`kube-prometheus-stack`)
- **`ServiceMonitor` CRDs** automatically discover newly scaled `backend` Pods without editing static IP lists in `prometheus.yml`.
- **Custom Metrics for HPA**: With `prometheus-adapter`, Kubernetes HPA can scale `backend` Pods on Carepoint-specific traffic (e.g., `http_requests_per_second` or `p95 latency`) rather than CPU alone.
- **Alertmanager** routes actionable alerts (`HighApi5xxErrorRate`, `PostgresDown`, `PodCrashLooping`, `HighApiLatencyP95`) to Slack, Email, or PagerDuty with deduplication and grouping.

---

## 4. How Grafana Plays a Role

**Grafana** sits on top of Prometheus (and optionally Loki for container logs) as the single observability and incident-response UI for the engineering team:

1. **Unified Carepoint Dashboards**:
   - **Service Health Overview**: Live uptime of `/health`, total active API Pods, 5xx error budget, and p95 response time.
   - **Booking & Clinical Endpoint Performance**: Latency and error rates broken down by `/api/doctors/*/slots`, `/api/appointments`, `/api/consultations/*`, and `/api/auth/*`.
   - **Database & Pool Saturation**: PostgreSQL connections (`max_connections` headroom), query duration, and `db` CPU/disk IOPS.
   - **Cluster & Host Capacity**: Node CPU/RAM, EBS volume space (`postgres_data`), and Pod restart/OOM timelines.
2. **Grafana Unified Alerting & On-Call Triage**:
   - Engineers visually correlate a spike in API latency or 5xx errors directly against a deployment timestamp, an HPA scale event, or PostgreSQL lock contention.
   - Contact Points & Notification Policies notify the team automatically before patients notice downtime (see [monitoring-alerts.md](monitoring-alerts.md) for concrete `prometheus.yml`, `alerts.yml`, `alertmanager.yml`, and Grafana dashboard IDs).

---

## 5. Practical Adoption Roadmap for This Repository

1. **Stage 1 — Current Production Baseline (Implemented)**:
   - Single Ubuntu 24.04 EC2 instance managed by Terraform + Ansible running isolated Docker Compose containers (`nginx`, `frontend`, `backend`, `migrate`, `db`).
2. **Stage 2 — Observability on Current Stack** (documented in [monitoring-alerts.md](monitoring-alerts.md)):
   - Add `prometheus-fastapi-instrumentator` (`/metrics` internal-only) to FastAPI and run `prometheus` + `alertmanager` + `grafana` + `postgres_exporter` + `node_exporter` in a separate `compose.monitoring.yaml`.
3. **Stage 3 — Kubernetes Migration (Amazon EKS)**:
   - Replace single-EC2 Compose with Amazon EKS + Amazon ECR + Amazon RDS for PostgreSQL + Amazon S3 (`STORAGE_BACKEND=s3`).
   - Deploy `frontend` and `backend` Helm/Kubernetes manifests with `Ingress`, `HPA`, `NetworkPolicy`, and a `pre-upgrade` Alembic migration `Job`.
   - Install `kube-prometheus-stack` (Prometheus Operator + Alertmanager + Grafana) so `ServiceMonitor` resources auto-scrape every Carepoint Pod as the cluster scales.
