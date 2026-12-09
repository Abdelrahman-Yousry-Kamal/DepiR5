# Carepoint DevOps Architecture: Docker, Terraform, Ansible & Kubernetes (`k3s`)

This document explains the end-to-end infrastructure and delivery pipeline for Carepoint: what each tool owns, how they hand off state and credentials to one another, and how their combined design enables both low-cost single-node demos and horizontal scalability.

For command-line runbooks, see [`deployment.md`](deployment.md) and [`kubernetes.md`](kubernetes.md).

---

## 1. End-to-End Flow

```mermaid
flowchart LR
    D["Docker<br/>Build immutable backend & frontend images"] --> ECR["Amazon ECR<br/>Private image registries"]
    TF["Terraform<br/>Provision VPC, SG, EC2, EIP, IAM Role, ECR"] -->|Writes hosts.ini & outputs| ANS["Ansible<br/>Configure EC2 OS, k3s & ECR refresh"]
    ANS -->|Installs k3s & applies templates| K8S["Kubernetes (k3s)<br/>Traefik Ingress, Deployments, HPA, StatefulSet"]
    ECR -->|IAM-backed ecr-regcred pull secret| K8S
    K8S -->|ClusterIP & Pod DNS| PG[("PostgreSQL 16 StatefulSet<br/>5 GiB local-path PVC")]
```

At runtime, all external HTTP traffic follows one locked-down path:

```text
Internet Client
  └─ TCP :80 ──► AWS Security Group (only 80/443 public; 22 operator IP only; 5432/8000/8080/6443 closed)
       └─ Traefik Ingress ("carepoint")
            ├── /api, /health, /docs, /redoc, /openapi.json ──► Service "backend" (:8000) ──► Backend Pods (HPA 2..6) ──► Service "postgres" (:5432)
            └── / (React SPA + history fallback)             ──► Service "frontend" (:8080) ──► Frontend Pods (HPA 2..4)
```

---

## 2. Role of Each Tool

| Tool | Primary Responsibility | Key Artifacts in Repo | What It Explicitly Does **Not** Do |
| --- | --- | --- | --- |
| **Docker** | Packages application code and dependencies into minimal, non-root, repeatable runtime images that behave identically locally and in AWS. | [`docker/backend.Dockerfile`](../docker/backend.Dockerfile), [`docker/frontend.Dockerfile`](../docker/frontend.Dockerfile), [`deployment/compose.yaml`](../deployment/compose.yaml) | Does not provision AWS networking/IAM or schedule Pods across replicas/metrics in production. |
| **Terraform** | Declaratively creates, updates, and destroys AWS cloud infrastructure, network firewall rules, IAM permissions, and container registries. | [`terraform/network.tf`](../terraform/network.tf), [`terraform/security.tf`](../terraform/security.tf), [`terraform/ec2.tf`](../terraform/ec2.tf), [`terraform/iam.tf`](../terraform/iam.tf), [`terraform/ecr.tf`](../terraform/ecr.tf), [`terraform/inventory.tf`](../terraform/inventory.tf) | Does not SSH into EC2, install OS packages, or apply Kubernetes manifests. |
| **Ansible** | Automates host OS preparation, installs `k3s`, wires IAM-backed ECR authentication into Kubernetes, templates environment-specific secrets/config, and applies manifests idempotently. | [`ansible/playbooks/deploy.yml`](../ansible/playbooks/deploy.yml), [`ansible/roles/common/`](../ansible/roles/common/), [`ansible/roles/k3s/`](../ansible/roles/k3s/), [`ansible/roles/k8s_deploy/`](../ansible/roles/k8s_deploy/) | Does not manage AWS VPCs/EIPs or react dynamically to real-time CPU load spikes. |
| **Kubernetes (`k3s`)** | Runs, self-heals, routes, and autoscales containers cleanly with rolling upgrades, health probes, persistent database storage, and single-run DB migrations. | [`k8s/01-configmap.yaml`](../k8s/01-configmap.yaml) .. [`k8s/08-hpa.yaml`](../k8s/08-hpa.yaml) | Does not create EC2 VMs, AWS Security Groups, or IAM instance profiles. |

### Tool-by-Tool Breakdown

1. **Docker (Packaging & Runtime Hardening)**
   - [`docker/backend.Dockerfile`](../docker/backend.Dockerfile): Multi-stage `python:3.12-slim` build isolating `/opt/venv` dependencies, copying backend source + Alembic migrations, and dropping privileges to non-root `appuser` (UID `10001`). Runs `uvicorn` on port `8000` with `--proxy-headers --forwarded-allow-ips "*"` so client IPs and protocols survive reverse proxies.
   - [`docker/frontend.Dockerfile`](../docker/frontend.Dockerfile): Multi-stage `node:24-alpine` + `nginxinc/nginx-unprivileged:1.27-alpine` build running as UID `101` on port `8080` with `/healthz`. Building with default `VITE_API_BASE_URL=""` keeps frontend API calls relative (`/api/...`), making images portable across environments without rebuilding.

2. **Terraform (Cloud Infrastructure & Inventory Bridge)**
   - Creates the isolated VPC (`10.0.0.0/16`), public subnet, Internet Gateway, and Security Group allowing only SSH (`22` from `my_ip_cidr`) plus HTTP/HTTPS (`80`/`443`).
   - Provisions EC2 (`t3.small`, Ubuntu 24.04 LTS, encrypted `gp3` root volume, IMDSv2 enforced) with a static Elastic IP and creates `carepoint-backend` and `carepoint-frontend` ECR repositories (`scan_on_push = true`).
   - Conditionally creates `aws_iam_role.ec2_ecr` + `aws_iam_instance_profile.ec2_ecr` with `AmazonEC2ContainerRegistryReadOnly` when `instance_profile_name = ""` (while preserving Learner Lab override compatibility).
   - Renders `ansible/inventory/hosts.ini` dynamically via [`terraform/inventory.tf`](../terraform/inventory.tf) so Ansible never relies on manually copied IPs.

3. **Ansible (Host Bootstrap & Continuous Kubernetes Delivery)**
   - `common` role: Installs base packages plus `open-iscsi`, installs AWS CLI v2, and configures an idempotent 2 GB `/swapfile` so a 2 GB `t3.small` instance handles container bursts without OOM kills.
   - `k3s` role: Installs lightweight Kubernetes (`k3s` with Traefik, `metrics-server`, `local-path` storage provisioner, and `--kubelet-arg=fail-swap-on=false`), waits until cluster control-plane components are Ready, and configures an EC2 IAM-backed ECR credential refresh service/timer.
   - `k8s_deploy` role: Validates non-placeholder secrets, constructs `carepoint-secrets` in cluster memory (zero plaintext `.env` secrets required in manifests), applies PostgreSQL StatefulSet (`kubectl diff`-gated), runs Alembic migrations once, rolls out `backend`/`frontend`/Ingress/HPAs, runs idempotent seeding if `seed_demo_data: true`, and validates Ingress HTTP health.
   - Preserves the single-host Docker Compose workflow as [`ansible/playbooks/deploy-compose.yml`](../ansible/playbooks/deploy-compose.yml).

4. **Kubernetes / `k3s` (Orchestration, Routing & Autoscaling)**
   - Separates configuration (`ConfigMap`, `Secret`), stateful persistence (`StatefulSet/postgres` + `5Gi` `local-path` PVC), one-shot schema setup (`Job/db-setup`), stateless compute (`Deployment/backend` & `Deployment/frontend`), Ingress routing (`Ingress/carepoint`), and autoscaling (`HorizontalPodAutoscaler/backend` & `frontend`).

---

## 3. How They Interact (Step-by-Step Handoffs)

```mermaid
sequenceDiagram
    participant Dev as Workstation / CI
    participant AWS as Terraform (AWS API)
    participant ECR as Amazon ECR
    participant ANS as Ansible (SSH)
    participant K3S as k3s Cluster on EC2

    Dev->>AWS: terraform apply
    AWS-->>Dev: VPC, SG, EC2 + IAM Profile, ECR repos, ansible/inventory/hosts.ini
    Dev->>ECR: docker build + push carepoint-backend & carepoint-frontend
    Dev->>ANS: ansible-playbook playbooks/deploy.yml
    ANS->>K3S: Install k3s + /swapfile + carepoint-ecr-refresh.timer
    K3S->>AWS: aws ecr get-login-password via EC2 IMDSv2 IAM Role
    K3S->>K3S: Upsert Secret ecr-regcred & attach to ServiceAccount default
    ANS->>K3S: Apply ConfigMap, Secret (k8s_database_url @postgres:5432), Postgres StatefulSet
    K3S->>ECR: Pull images using ecr-regcred
    ANS->>K3S: Run Job/db-setup (alembic upgrade head), then roll out Backend, Frontend, Ingress, HPAs
    ANS->>K3S: Verify http://127.0.0.1 /, /health, /openapi.json & kubectl get hpa
```

Key integration contracts that make all four layers work together cleanly:

1. **Terraform -> Ansible (`inventory.tf` + `outputs.tf`)**:
   - Terraform renders `ansible_host`, `private_ip`, `ansible_user`, `ansible_ssh_private_key_file`, `app_env`, and `public_hostname` straight into `ansible/inventory/hosts.ini`.
   - `public_hostname` feeds `CORS_ORIGINS` (`http://<public_hostname>`) automatically inside Kubernetes `carepoint-config` without rebuilding frontend images.

2. **Docker -> Ingress (`backend.Dockerfile` + `frontend.Dockerfile` + `07-ingress.yaml`)**:
   - Because the frontend bundle uses relative `/api/...` URLs and backend runs with `--proxy-headers`, the same Docker images work behind Docker Compose Nginx locally **and** behind Traefik Ingress on Kubernetes without image rebuilds.
   - Traefik forwards `/api`, `/health`, `/docs`, `/redoc`, and `/openapi.json` to `Service/backend:8000` and `/` to `Service/frontend:8080`.

3. **IAM -> Systemd -> Kubernetes (`iam.tf` + `refresh-ecr-secret.sh.j2`)**:
   - Amazon ECR authorization tokens expire every 12 hours. Rather than placing long-lived AWS keys inside Kubernetes, the EC2 host assumes its Terraform-managed IAM role via IMDSv2, runs `/usr/local/bin/refresh-ecr-secret.sh` every 6 hours via `carepoint-ecr-refresh.timer`, and attaches `ecr-regcred` to the namespace `default` `ServiceAccount`.
   - Whenever HPA launches new backend or frontend Pods hours or days later, kubelet always has a fresh ECR pull secret.

4. **PostgreSQL DNS & Lifecycle (`k8s_database_url` + `03-postgres.yaml` + `04-db-setup-job.yaml`)**:
   - Docker Compose reaches Postgres on hostname `db`, whereas Kubernetes exposes the headless `StatefulSet` service at `postgres`. `k8s_deploy` targets `@postgres:5432` automatically.
   - Alembic migrations run once inside `Job/db-setup` before application Pods roll out (avoiding migration lock races across replicas).

---

## 4. How This Architecture Makes Carepoint Scalable

1. **Horizontal Pod Autoscaling Without Config Conflicts (`05-backend.yaml`, `06-frontend.yaml`, `08-hpa.yaml`)**
   - `backend` (`2–6` replicas at `70%` CPU of `100m` request) and `frontend` (`2–4` replicas at `75%` CPU of `50m` request) scale automatically using live telemetry from `k3s`'s bundled `metrics-server`.
   - `spec.replicas` is intentionally omitted from Deployment manifests/templates (`05-backend.yaml`, `06-frontend.yaml`) so `08-hpa.yaml` owns the replica count and subsequent `ansible-playbook` runs do not reset scaled-out pods back down.

2. **Stateless API Tier + Safe Database Concurrency**
   - Backend Pods authenticate via stateless JWTs (`JWT_SECRET_KEY`) rather than in-memory sessions, so any `backend` Pod behind `Service/backend` can handle any request seamlessly.
   - PostgreSQL booking logic uses database transactions and `SELECT ... FOR UPDATE` row locks (see [`architecture.md`](architecture.md)), preventing double-booking even when multiple backend replicas process concurrent requests.

3. **Zero-Downtime Rollouts & Self-Healing (`readinessProbe` / `livenessProbe`)**
   - `backend` defines `readinessProbe` (`GET /health`, checking PostgreSQL connectivity) and `livenessProbe` (`GET /`); `frontend` checks `GET /healthz` on `:8080`. Traffic only reaches Ready pods, enabling rolling image updates with zero dropped requests.

4. **Bounded Resource Isolation & Single-Node Burst Safety**
   - Every workload declares CPU/memory `requests` and `limits`, preventing noisy-neighbor starvation, while the `2G` swapfile managed by Ansible (`common`) plus `--kubelet-arg=fail-swap-on=false` gives a low-cost `t3.small` safe burst headroom during HPA scale-out.

5. **Clean Path to Multi-Node & Managed Cloud Scale**
   - **Multi-node k3s**: Add Terraform EC2 worker instances provisioned with a k3s agent role (`ansible` `[workers]` group) using existing `private_ip` inventory metadata — Pods and HPAs distribute across nodes automatically without changing application code or Dockerfiles.
   - **Managed AWS Scale**: Because storage is behind `StorageBackend` (S3-ready) and manifests follow standard Kubernetes primitives, workloads translate cleanly to Amazon EKS + Amazon RDS + AWS Load Balancer Controller when scale exceeds a single VPC cluster.

---

## 5. Security Boundaries Across the Stack

- **Network**: Only TCP `80`/`443` (public) and `22` (`my_ip_cidr`) are exposed in AWS Security Groups; ports `5432` (PostgreSQL), `8000` (FastAPI), `8080` (Nginx), and `6443` (Kubernetes API) remain inaccessible externally.
- **Containers & Pods**: Backend (`10001`), DB Setup Job (`10001`), and Frontend (`101`) run with `runAsNonRoot: true` and `allowPrivilegeEscalation: false`.
- **Credentials & Git Hygiene**: Instance-to-ECR auth uses short-lived IAM role credentials via IMDSv2 (`http_tokens = "required"`). Secrets (`carepoint-secrets`, `ansible/group_vars/all.yml`, `terraform.tfvars`, `*.tfstate*`, and generated `hosts.ini`) stay out of Git and container images.
