# Carepoint Kubernetes Deployment Guide

This guide covers running the Carepoint Telemedicine Platform on **Kubernetes** using **k3s**, a certified lightweight Kubernetes distribution — either locally via **k3d** (Docker-based dev cluster) or on AWS EC2 automated by Terraform and Ansible (see [`deployment.md`](deployment.md)).

All manifests live in [`k8s/`](../k8s/). The Docker Compose setup in [`deployment/`](../deployment/) is unchanged and remains available via `docker compose` or `ansible/playbooks/deploy-compose.yml`.

---

## 1. Architecture

```
Browser ──► Traefik (Ingress)
              ├── /api, /health, /docs, /redoc, /openapi.json ──► Service backend  ──► backend Pods (2–6, HPA)
              └── /                                           ──► Service frontend ──► frontend Pods (2–4, HPA)

backend Pods ──► Service postgres ──► postgres-0 (StatefulSet + 5 GiB PersistentVolume)
db-setup Job ──► Service postgres     (alembic upgrade head, runs once)
ConfigMap + Secret ──► environment variables for backend, db-setup and postgres
```

### Compose to Kubernetes Mapping

| Compose (`deployment/compose.yaml`) | Kubernetes Resource | Manifest | Purpose |
| --- | --- | --- | --- |
| `.env` (non-secret values) | ConfigMap `carepoint-config` | `01-configmap.yaml` | Application settings as environment variables |
| `.env` (secret values) | Secret `carepoint-secrets` | `02-secret.yaml` | Database password, `DATABASE_URL`, JWT signing key |
| `db` + `postgres_data` volume | StatefulSet + Service `postgres` | `03-postgres.yaml` | PostgreSQL 16 with a 5 GiB persistent volume |
| `migrate` | Job `db-setup` | `04-db-setup-job.yaml` | Runs `alembic upgrade head` (optional demo seed via Ansible `seed_demo_data`) |
| `backend` | Deployment + Service `backend` | `05-backend.yaml` | FastAPI API (UID `10001`), health probes, resource requests |
| `frontend` | Deployment + Service `frontend` | `06-frontend.yaml` | React SPA served by unprivileged Nginx (UID `101`) on port `8080` |
| `nginx` reverse proxy | Ingress `carepoint` (Traefik) | `07-ingress.yaml` | Path-based routing (`/api`, `/health`, `/docs`, `/redoc`, `/openapi.json`, `/`) |
| — | HorizontalPodAutoscalers (`backend`, `frontend`) | `08-hpa.yaml` | Scales `backend` (2–6 @ 70% CPU) and `frontend` (2–4 @ 75% CPU) |

Manifests are numbered so that `kubectl apply -f k8s/` creates configuration first, then the database, then the application.

---

## 2. Prerequisites

| Tool | Version Tested | Notes |
| --- | --- | --- |
| Docker | 29.x | Docker Desktop with the WSL 2 engine on Windows, or Docker Engine on Linux |
| kubectl | v1.35.0 | Must be within one minor version of the cluster (k3s v1.35) |
| k3d | v5.9.0 | Creates k3s v1.35.5 clusters by default |
| RAM | 16 GB recommended | Monitoring workloads add to memory use |

On Windows, run every command inside the WSL 2 (Ubuntu) terminal.

### Install kubectl v1.35

```bash
curl -LO "https://dl.k8s.io/release/v1.35.0/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl
rm kubectl
kubectl version --client
```

> [!NOTE]
> Installing the latest kubectl (`stable.txt`) can produce a client more than one minor version newer than the k3s cluster, which is outside the supported Kubernetes version skew.

### Install k3d

```bash
curl -s https://raw.githubusercontent.com/k3d-io/k3d/main/install.sh | bash
k3d version
```

---

## 3. Configuration

### ConfigMap (`01-configmap.yaml`)

| Key | Value | Used By |
| --- | --- | --- |
| `APP_ENV` | `production` | backend, db-setup |
| `POSTGRES_DB` | `carepoint` | postgres, backend, db-setup |
| `POSTGRES_USER` | `carepoint` | postgres, backend, db-setup |
| `CORS_ORIGINS` | `http://localhost:8081` | backend |

### Secret (`02-secret.yaml`)

| Key | Description |
| --- | --- |
| `POSTGRES_PASSWORD` | PostgreSQL password |
| `DATABASE_URL` | SQLAlchemy psycopg URL pointing at the `postgres` Service |
| `JWT_SECRET_KEY` | JWT signing secret |

> [!CAUTION]
> `02-secret.yaml` contains demonstration values for a local cluster only. For any shared or production environment, create the Secret outside Git instead, for example:
> ```bash
> kubectl create secret generic carepoint-secrets \
>   --from-literal=POSTGRES_PASSWORD='<strong-password>' \
>   --from-literal=DATABASE_URL='postgresql+psycopg://carepoint:<strong-password>@postgres:5432/carepoint' \
>   --from-literal=JWT_SECRET_KEY="$(openssl rand -hex 32)"
> ```

---

## 4. Container Images

The cluster pulls public images from Docker Hub. Images are built from the existing Dockerfiles in [`docker/`](../docker/), from the repository root:

```bash
docker login
docker build -f docker/backend.Dockerfile -t fawzy2077/carepoint-backend:1.0 .
docker build -f docker/frontend.Dockerfile -t fawzy2077/carepoint-frontend:1.0 .
docker push fawzy2077/carepoint-backend:1.0
docker push fawzy2077/carepoint-frontend:1.0
```

| Image | Used By |
| --- | --- |
| `fawzy2077/carepoint-backend:1.0` | `04-db-setup-job.yaml`, `05-backend.yaml` |
| `fawzy2077/carepoint-frontend:1.0` | `06-frontend.yaml` |
| `postgres:16-alpine` | `03-postgres.yaml` |

Use a new, immutable tag (`1.1`, `1.2`, …) for every release instead of overwriting an existing tag.

---

## 5. Deployment

### Create the Cluster

```bash
k3d cluster create carepoint -p "8081:80@loadbalancer"
kubectl get nodes
```

The `-p "8081:80@loadbalancer"` flag maps port `8081` on the workstation to port `80` of the cluster's load balancer, where Traefik receives traffic.

### Apply the Manifests

```bash
kubectl apply -f k8s/
kubectl wait --for=condition=complete job/db-setup --timeout=300s
kubectl get pods
```

Expected state:

| Pod | Status |
| --- | --- |
| `backend-*` (×2) | `Running` |
| `frontend-*` | `Running` |
| `postgres-0` | `Running` |
| `db-setup-*` | `Completed` |

The `db-setup` Job may restart a few times while PostgreSQL starts. This is expected: the Job retries automatically (`backoffLimit: 10`) until the database accepts connections.

### Verify Endpoints

| URL | Expected Result |
| --- | --- |
| `http://localhost:8081/` | Carepoint landing page with the specialists list |
| `http://localhost:8081/docs` | Swagger UI |
| `http://localhost:8081/api/doctors` | JSON list of verified doctors |

Demo accounts are listed in the main [README](../README.md#demo-seed-accounts).

---

## 6. Health Probes & Resources

| Setting | Backend Value | Purpose |
| --- | --- | --- |
| Readiness probe | `GET /health` every 10s | Checks PostgreSQL connectivity; only ready pods receive traffic |
| Liveness probe | `GET /` every 20s | Restarts a pod that stops responding; excludes the database so a database outage does not restart every backend pod |
| CPU request / limit | `100m` / `500m` | The request is the baseline for autoscaling |
| Memory request / limit | `128Mi` / `512Mi` | Prevents a single pod from exhausting node memory |

---

## 7. Horizontal Pod Autoscaling

| Target | Replicas | Metric |
| --- | --- | --- |
| Deployment `backend` | min `2`, max `6` | Average CPU utilization `70%` of the request (`100m`) |
| Deployment `frontend` | min `2`, max `4` | Average CPU utilization `75%` of the request (`50m`) |
| Metrics source | — | metrics-server (bundled with k3s) |

### Load Test

Terminal 1, watch the autoscaler:

```bash
kubectl get hpa backend --watch
```

Terminal 2, generate load (stop with `Ctrl+C`):

```bash
kubectl run -i --tty load-generator --rm --image=busybox:1.28 --restart=Never -- /bin/sh -c "while sleep 0.01; do wget -q -O /dev/null http://backend:8000/api/doctors; done"
```

Within one to two minutes, CPU utilization rises above the 70% target and replicas increase. After the load stops, the backend scales back to 2 replicas once the default five-minute scale-down stabilization window has passed.

---

## 8. Persistence

PostgreSQL data is stored in a PersistentVolumeClaim created from the StatefulSet's `volumeClaimTemplates`, using the k3s built-in `local-path` StorageClass.

Verify that data survives a pod restart:

```bash
kubectl delete pod postgres-0
kubectl get pods -w
```

When `postgres-0` is `Running` again, existing accounts and appointments are still available.

> [!NOTE]
> Data persists across pod restarts and cluster restarts (`k3d cluster stop` / `k3d cluster start`). Deleting the cluster with `k3d cluster delete` removes its volumes.

---

## 9. Day-2 Operations

### Logs and Status

```bash
kubectl get pods
kubectl logs deployment/backend
kubectl logs job/db-setup
kubectl describe pod <pod-name>
```

### Releasing a New Backend Version

1. Build and push a new tag, for example `fawzy2077/carepoint-backend:1.1`.
2. Update the image tag in `04-db-setup-job.yaml` and `05-backend.yaml`.
3. Recreate the Job (Job templates are immutable) and apply:
   ```bash
   kubectl delete job db-setup
   kubectl apply -f k8s/
   ```

The backend Deployment performs a rolling update, replacing pods one at a time. The seed step is idempotent and skips existing data.

> [!NOTE]
> `05-backend.yaml` and `06-frontend.yaml` omit `spec.replicas` so `08-hpa.yaml` retains control over active replica counts across deployments without `kubectl apply` resetting scaled pods.

### Stop, Start, or Delete the Cluster

```bash
k3d cluster stop carepoint
k3d cluster start carepoint
k3d cluster delete carepoint
```

---

## 10. Troubleshooting

| Symptom | Likely Cause | Resolution |
| --- | --- | --- |
| Pod stuck in `ImagePullBackOff` | Image tag missing or Docker Hub repository is private | Check the tag with `kubectl describe pod`; make the repository public |
| Pod in `CreateContainerConfigError` | ConfigMap or Secret not created yet | Run `kubectl apply -f k8s/`; the pod recovers automatically |
| `db-setup` shows several restarts | PostgreSQL was still starting | Expected; wait for `Completed` |
| HPA `TARGETS` shows `<unknown>` | metrics-server has not collected data yet | Wait one to two minutes after the pods start |
| `http://localhost:8081` does not respond | Port mapping missing or port in use | Recreate the cluster with `-p "8081:80@loadbalancer"`, or use another host port |
| `field is immutable` on `job.batch/db-setup` | The Job template changed | `kubectl delete job db-setup`, then apply again |
| kubectl version skew warning | kubectl more than one minor version from the cluster | Install kubectl v1.35 (Section 2) |
