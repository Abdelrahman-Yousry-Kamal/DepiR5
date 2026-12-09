# Carepoint Deployment Guide

This guide covers containerized deployment of the Carepoint Telemedicine Platform using **Docker**, **Docker Compose**, and **Ansible** across two workflows:

- **Mode A (Local Testing)**: Build images locally from source and run the isolated multi-container stack with Docker Compose.
- **Mode B (AWS EC2 Production/Staging)**: Build and push tagged images to a container registry (Amazon ECR or Docker Hub), provision infrastructure with Terraform, and deploy onto **Ubuntu 24.04 LTS** using Ansible (**k3s Kubernetes** via `deploy.yml`, or **Docker Compose** fallback via `deploy-compose.yml`).

---

## 1. Architecture & Network Isolation

The Compose stack ([compose.yaml](../deployment/compose.yaml)) separates ingress, static assets, API compute, schema migrations, and persistence:

| Service | Image / Build | Internal Port | Networks | Purpose |
| --- | --- | --- | --- | --- |
| `nginx` | `nginx:1.27-alpine` | `80` (published) | `public`, `frontend_net`, `backend_net` | Public reverse proxy (`/api/`, `/docs`, `/health`, `/`) |
| `frontend` | `carepoint-frontend` | `8080` | `frontend_net` (internal) | Non-root Nginx static server + SPA fallback |
| `backend` | `carepoint-backend` | `8000` | `backend_net` (internal), `db_net` (internal) | Non-root FastAPI + Uvicorn ASGI service |
| `migrate` | `carepoint-backend` | — | `db_net` (internal) | One-shot Alembic schema migration runner (`alembic upgrade head`) |
| `db` | `postgres:16-alpine` | `5432` | `db_net` (internal) | PostgreSQL 16 with named `postgres_data` volume |

Security properties enforced by design:
- **Least-privilege network isolation**: `frontend_net`, `backend_net`, and `db_net` are all `internal: true`. Only `nginx` publishes port `80`. The `frontend` container cannot reach `backend` or `db` directly; `nginx` cannot reach `db`.
- **Same-origin API routing**: By default, `frontend` builds with `VITE_API_BASE_URL=""` so browser requests go to `/api/...` through `nginx` with no embedded `localhost` URLs.
- **Non-root containers & hardened runtime**: `backend` runs as `appuser` (UID `10001`), `frontend` runs as `nginx` (UID `101`), capabilities are dropped (`cap_drop: [ALL]`), and filesystems are read-only with bounded `tmpfs` mounts.
- **Single-run migrations**: `migrate` runs `alembic upgrade head` once per deployment instead of running inside each API replica.

---

## 2. Environment Configuration

Copy the environment template and replace all placeholder secrets before running Compose locally:

```bash
cp deployment/.env.example deployment/.env
chmod 600 deployment/.env
```

Key variables in [deployment/.env.example](../deployment/.env.example):

| Variable | Description | Example / Notes |
| --- | --- | --- |
| `APP_ENV` | Runtime environment (`development`, `staging`, `production`) | `production` |
| `PUBLIC_HOSTNAME` | Public domain or EC2 DNS/IP | `carepoint.example.com` |
| `HTTP_PORT` | Host port mapped to Nginx port `80` | `80` |
| `CORS_ORIGINS` | Comma-separated allowed browser origins | `https://carepoint.example.com` |
| `POSTGRES_DB` | PostgreSQL database name | `carepoint` |
| `POSTGRES_USER` | PostgreSQL username | `carepoint` |
| `POSTGRES_PASSWORD` | Strong DB password (never commit) | Generate randomly |
| `DATABASE_URL` | SQLAlchemy psycopg URL | `postgresql+psycopg://carepoint:<PASS>@db:5432/carepoint` |
| `JWT_SECRET_KEY` | Signing secret (at least 32 random chars) | `openssl rand -hex 32` |
| `VITE_API_BASE_URL` | Frontend build-time API base URL | Leave empty (`""`) behind Nginx |
| `BACKEND_IMAGE` | Backend image repository | `carepoint-backend` or ECR URI |
| `FRONTEND_IMAGE` | Frontend image repository | `carepoint-frontend` or ECR URI |
| `IMAGE_TAG` | Immutable release tag | `v1.0.0` or Git SHA |
| `NGINX_CONF_PATH` | Path to reverse proxy config | `../docker/nginx.conf` |

> [!CAUTION]
> Never commit `deployment/.env`, `backend/.env`, `frontend/.env`, `ansible/inventory/hosts.ini`, or unencrypted `ansible/group_vars/all.yml`. Never expose database credentials via `VITE_*` variables.

---

## 3. Mode A: Local Docker Compose Deployment

### Start the Full Stack Locally

Run from `deployment/` using both `compose.yaml` and the local build override [compose.local.yaml](../deployment/compose.local.yaml):

```bash
cd deployment
docker compose -f compose.yaml -f compose.local.yaml up -d --build
```

Verify container status and health:

```bash
docker compose -f compose.yaml -f compose.local.yaml ps -a
```

### Seed Demo Data (Optional for Local Testing)

```bash
docker compose -f compose.yaml -f compose.local.yaml exec backend python -m app.seed
```

### Verify Endpoints

- **Frontend SPA**: `http://localhost/` (and deep routes such as `http://localhost/patient/dashboard`)
- **Nginx Liveness**: `http://localhost/healthz`
- **API & DB Health**: `http://localhost/health` and `http://localhost/api/health`
- **Swagger UI**: `http://localhost/docs` and `http://localhost/api/docs`
- **OpenAPI Schema**: `http://localhost/openapi.json` and `http://localhost/api/openapi.json`
- **API Endpoint**: `http://localhost/api/doctors`

### Scale Backend Safely Without Re-Running Migrations

```bash
docker compose -f compose.yaml -f compose.local.yaml up -d --no-deps --scale backend=2 backend
```

### Stop or Clean Reset

```bash
# Stop containers while preserving the PostgreSQL named volume
docker compose -f compose.yaml -f compose.local.yaml down

# Stop containers AND delete the PostgreSQL named volume (destructive)
docker compose -f compose.yaml -f compose.local.yaml down -v
```

---

## 4. Image Build, Tagging, and Registry Distribution (Mode B)

EC2 instances do **not** build application images from source. Build and push tagged images from your CI runner or workstation, then instruct Ansible to pull that exact `IMAGE_TAG`.

### Build Tagged Images Locally

Run from the repository root (`DepiR5/`):

```bash
export IMAGE_TAG=v1.0.0
export REGISTRY=123456789012.dkr.ecr.us-east-1.amazonaws.com

docker build -f docker/backend.Dockerfile -t ${REGISTRY}/carepoint-backend:${IMAGE_TAG} .
docker build -f docker/frontend.Dockerfile --build-arg VITE_API_BASE_URL="" -t ${REGISTRY}/carepoint-frontend:${IMAGE_TAG} .
```

### Push to Amazon ECR

```bash
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin ${REGISTRY}

docker push ${REGISTRY}/carepoint-backend:${IMAGE_TAG}
docker push ${REGISTRY}/carepoint-frontend:${IMAGE_TAG}
```

### Push to Docker Hub (Alternative)

```bash
export REGISTRY=docker.io/<your-dockerhub-namespace>
docker login
docker build -f docker/backend.Dockerfile -t ${REGISTRY}/carepoint-backend:${IMAGE_TAG} .
docker build -f docker/frontend.Dockerfile --build-arg VITE_API_BASE_URL="" -t ${REGISTRY}/carepoint-frontend:${IMAGE_TAG} .
docker push ${REGISTRY}/carepoint-backend:${IMAGE_TAG}
docker push ${REGISTRY}/carepoint-frontend:${IMAGE_TAG}
```

---

## 5. Terraform Integration Contract

Terraform is managed independently. Ansible does not hardcode instance IDs, subnets, VPC IDs, or IP addresses; it consumes the values produced by Terraform.

### Required Terraform Outputs

| Terraform Output | Ansible Destination | Usage |
| --- | --- | --- |
| `ec2_public_ip` (or `ec2_public_dns`) | `ansible_host` in `ansible/inventory/hosts.ini` | SSH connection target and default `public_hostname` |
| `ec2_private_ip` | `private_ip` host var in `hosts.ini` | Internal addressing / multi-node expansion |
| `ssh_username` | `ansible_user` in `hosts.ini` | Initial SSH login user (`ubuntu` on Ubuntu 24.04 AMIs) |
| `ssh_private_key_path` (or key pair) | `ansible_ssh_private_key_file` in `hosts.ini` | Operator SSH private key path |
| `environment` | `app_env` in `hosts.ini` / `group_vars` | `production` or `staging` |
| `app_hostname` (optional DNS/ALB) | `public_hostname` & `cors_origins` | Public URL and CORS allowlist |
| `aws_region` (if ECR) | `aws_region` in `group_vars/all.yml` | ECR authentication region |
| `ecr_backend_repo_url` / `ecr_frontend_repo_url` (if ECR) | `backend_image` / `frontend_image` | Target registry image repositories |

### Expected Infrastructure Assumptions

1. **OS**: One **Ubuntu 24.04 LTS** EC2 instance initially (extensible by adding hosts under `[carepoint]`).
2. **SSH Ingress**: AWS Security Group allows TCP `22` strictly from the deployment operator's IP/CIDR (network firewalling is enforced by AWS Security Groups rather than host-level UFW).
3. **Web Ingress**: Security group allows TCP `80` and `443` publicly (or from an upstream ALB). Internal ports `5432`, `8000`, and `8080` remain closed in the security group.
4. **Authentication**: Key-pair-based SSH authentication for `ubuntu` (with IAM instance profile attached if pulling from private Amazon ECR).
5. **Storage**: Sufficient root/EBS volume capacity for Docker images, container logs, and persistent PostgreSQL storage (`postgres_data`).
6. **Egress**: Outbound internet (or VPC endpoints) for apt package installation, official Docker repo packages, and image registry pulls.
7. **Reachability**: The Ansible control node can reach the EC2 instance's `ansible_host` over port `22`.

### Provisioning with Terraform

The code lives in [terraform/](../terraform/). It creates a VPC with one public subnet, the security group, the EC2 instance (Ubuntu 24.04 + Elastic IP), and the two ECR repositories (`carepoint-backend`, `carepoint-frontend`).

- **Standard AWS account (`instance_profile_name = ""`, default)**: Terraform creates `aws_iam_role.ec2_ecr` with `AmazonEC2ContainerRegistryReadOnly` and attaches `aws_iam_instance_profile.ec2_ecr` so EC2/k3s can pull private ECR images without static keys on the host.
- **AWS Academy Learner Lab (`instance_profile_name = "LabInstanceProfile"`)**: Set `instance_profile_name` in `terraform.tfvars` to reuse the pre-provisioned lab profile when IAM role creation is restricted.

After `terraform apply`, Terraform writes `ansible/inventory/hosts.ini` automatically.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/carepoint      # once
cd terraform
cp terraform.tfvars.example terraform.tfvars    # set aws_region, availability_zone, my_ip_cidr
terraform init
terraform plan
terraform apply
terraform output                                 # copy ecr_* / aws_region values into group_vars/all.yml
```

Run `terraform destroy` when you no longer need the environment. State is kept locally (`terraform.tfstate`, git-ignored).

---

## 6. Ansible Deployment Setup & Execution

### Install Ansible (Control Node)

On Ubuntu / WSL2:

```bash
sudo apt update && sudo apt install -y ansible
```

Verify installation:

```bash
ansible --version
```

### Configure SSH, Inventory, and Variables

1. Ensure private key permissions are restricted:
   ```bash
   chmod 600 ~/.ssh/<KEY_NAME>.pem
   ```
2. Create the inventory from [hosts.ini.example](../ansible/inventory/hosts.ini.example):
   ```bash
   cp ansible/inventory/hosts.ini.example ansible/inventory/hosts.ini
   ```
   Fill in `ansible_host`, `private_ip`, `ansible_ssh_private_key_file`, and `public_hostname` from Terraform outputs.
3. Create group variables from [all.yml.example](../ansible/group_vars/all.yml.example):
   ```bash
   cp ansible/group_vars/all.yml.example ansible/group_vars/all.yml
   ```
   Replace `postgres_password`, `jwt_secret_key`, ECR settings (`aws_region`, `ecr_registry`, `image_tag`), and `cors_origins`. Encrypt sensitive variables with Ansible Vault:
   ```bash
   ansible-vault encrypt ansible/group_vars/all.yml
   ```

> [!NOTE]
> If running Ansible from Windows WSL2 inside a `/mnt/d/...` directory, Ansible ignores `ansible.cfg` in world-writable DrvFS directories unless explicitly referenced:
> `export ANSIBLE_CONFIG=/mnt/d/work/DepiR5/ansible/ansible.cfg`

### Validate Connectivity & Syntax

```bash
cd ansible
ANSIBLE_CONFIG=./ansible.cfg ansible-playbook playbooks/deploy.yml --syntax-check
ANSIBLE_CONFIG=./ansible.cfg ansible carepoint -m ping
```

### Run the Deployment Playbook

Full initial provisioning + deployment (with vaulted vars):

```bash
cd ansible
ANSIBLE_CONFIG=./ansible.cfg ansible-playbook playbooks/deploy.yml --ask-vault-pass
```

Role breakdown executed by [deploy.yml](../ansible/playbooks/deploy.yml) (**k3s Kubernetes + HPA, default**):
1. **`common`**: Updates apt cache, installs prerequisites (`ca-certificates`, `curl`, `gnupg`, `unzip`, `open-iscsi`), configures a 2 GB `/swapfile` for `t3.small` burst headroom, and installs official AWS CLI v2.
2. **`k3s`**: Installs lightweight Kubernetes (`k3s`) with `--kubelet-arg=fail-swap-on=false`, waits for `coredns`, `local-path-provisioner`, `metrics-server`, and `traefik`, and installs `/usr/local/bin/refresh-ecr-secret.sh` + a 6-hour systemd timer (`carepoint-ecr-refresh.timer`) so the cluster's ECR `imagePullSecrets` stay fresh using the EC2 IAM instance profile.
3. **`k8s_deploy`**: Validates non-placeholder secrets, templates manifests to `/opt/carepoint/k8s/`, creates `carepoint-secrets`, deploys PostgreSQL (`StatefulSet`), runs `alembic upgrade head` once via `Job/db-setup`, deploys `backend` + `frontend` + Traefik `Ingress` + CPU `HorizontalPodAutoscaler`s, optionally runs idempotent demo seeding (`seed_demo_data: true`), and checks `/`, `/health`, and `/openapi.json`.

*(For the single-host Docker Compose workflow instead of k3s, run `ansible-playbook playbooks/deploy-compose.yml`.)*

*(Firewall rules are managed directly by the Terraform AWS Security Group rather than host-level UFW; internal ports `5432`, `8000`, `8080`, and `6443` remain closed externally.)*

---

## 7. Day-2 Operations

### Updating Application Versions

1. Build, tag (`v1.1.0`), and push updated backend/frontend images to your registry.
2. Update `image_tag: "v1.1.0"` in `ansible/group_vars/all.yml`.
3. Run only the `deploy` tag (fast release without re-running OS/firewall setup):
   ```bash
   cd ansible
   ANSIBLE_CONFIG=./ansible.cfg ansible-playbook playbooks/deploy.yml --tags deploy --ask-vault-pass
   ```

### Viewing Logs & Service Status

On the EC2 instance (as `ubuntu`):

```bash
kubectl get nodes,pods,svc,ingress,hpa -o wide
kubectl logs -l app=backend --tail=100
kubectl logs job/db-setup
systemctl status carepoint-ecr-refresh.timer --no-pager
```

### Restarting Services

```bash
kubectl rollout restart deployment/backend
kubectl rollout status deployment/backend
```

*(For Compose deployments via `deploy-compose.yml`, manage containers under `/opt/carepoint` with `docker compose --env-file deployment/.env -f deployment/compose.yaml`.)*

### PostgreSQL Backup and Restore

Create a compressed logical backup on the EC2 host:

```bash
source <(kubectl get configmap carepoint-config -o jsonpath='POSTGRES_USER={.data.POSTGRES_USER} POSTGRES_DB={.data.POSTGRES_DB}')
kubectl exec -i postgres-0 -- \
  pg_dump -U "${POSTGRES_USER:-carepoint}" -d "${POSTGRES_DB:-carepoint}" -Fc > "carepoint_backup_$(date -u +%Y%m%dT%H%M%SZ).dump"
```

Restore a dump into a running `postgres-0` pod:

```bash
cat carepoint_backup_20261204T120000Z.dump | \
  kubectl exec -i postgres-0 -- \
  pg_restore -U carepoint -d carepoint --clean --if-exists
```

---

## 8. Troubleshooting

| Symptom | Likely Cause | Resolution |
| --- | --- | --- |
| `Ansible` skips `ansible.cfg` in WSL | Repository resides on world-writable `/mnt/...` | Run with `ANSIBLE_CONFIG=./ansible.cfg ansible-playbook ...` |
| `502 Bad Gateway` / `504` on `/api/...` | `backend` container still starting or crashed | Check `docker compose ps` and `docker compose logs backend`; verify `DATABASE_URL` and `JWT_SECRET_KEY` |
| Frontend requests go to `localhost:8000` | Image built with non-empty `VITE_API_BASE_URL` | Rebuild with `--build-arg VITE_API_BASE_URL=""` |
| Browser CORS errors | `CORS_ORIGINS` doesn't match public URL/scheme | Update `cors_origins` (include `https://` when behind TLS/ALB) and re-run `--tags deploy` |
| `migrate` fails on deployment | Wrong DB credentials or unreachable PostgreSQL | Inspect `docker compose logs db` and verify `POSTGRES_*` matches `DATABASE_URL` |
| `ECR login` fails on EC2 | Missing IAM instance profile permissions | Attach `AmazonEC2ContainerRegistryReadOnly` (or scoped `ecr:GetAuthorizationToken`, `ecr:BatchGetImage`, `ecr:GetDownloadUrlForLayer`) to EC2 role |
