# Carepoint Cloud Labs Re-Deployment Runbook

This runbook records every exact step required to redeploy **Carepoint (`DepiR5`)** from scratch onto a fresh **AWS Cloud Labs** sandbox session (`us-east-1`) using the `cloud-labs-deploy` branch.

> [!IMPORTANT]
> Never commit real AWS keys, `terraform/terraform.tfvars`, `terraform/terraform.tfstate`, `ansible/inventory/hosts.ini`, `ansible/group_vars/all.yml`, `~/.ssh/carepoint`, or `deployment/.images/*.tar.gz`. All of these paths are excluded by [.gitignore](../.gitignore).

---

## 1. Prerequisites & Branch Setup

Ensure the following tools are available locally:
- **Git** and **Docker Desktop** (running Linux containers)
- **Terraform** (`>= 1.6.0`, tested with `v1.17.2`)
- **AWS CLI v2**
- **WSL2 Ubuntu** with **Ansible** (`ansible [core 2.16.x]`)
- **Python 3.12+** (for local HTTP verification)

Switch to the Cloud Labs deployment branch:

```bash
git fetch --all --prune
git switch cloud-labs-deploy
git pull --ff-only origin cloud-labs-deploy
```

---

## 2. Generate and Sync the SSH Key Pair (Windows + WSL)

Terraform runs on Windows (`~/.ssh/carepoint.pub` → `C:\Users\<USER>\.ssh\carepoint.pub`), while Ansible runs inside WSL Ubuntu (`~/.ssh/carepoint` → `/home/<USER>/.ssh/carepoint`). Both paths must contain the **same** key pair:

### Windows PowerShell

```powershell
if (-not (Test-Path "$HOME\.ssh")) { New-Item -ItemType Directory -Path "$HOME\.ssh" | Out-Null }
ssh-keygen -t ed25519 -N '""' -f "$HOME\.ssh\carepoint" -C "carepoint-deploy"
```

### Sync Key Pair into WSL with `0600` Permissions

```powershell
wsl -e bash -lc "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cp /mnt/c/Users/$env:USERNAME/.ssh/carepoint ~/.ssh/carepoint && cp /mnt/c/Users/$env:USERNAME/.ssh/carepoint.pub ~/.ssh/carepoint.pub && chmod 600 ~/.ssh/carepoint && chmod 644 ~/.ssh/carepoint.pub"
```

---

## 3. Build and Export Carepoint Docker Images Locally

EC2 instances do **not** build images from source and Cloud Labs blocks `ecr:*`. Build both production images locally (with `VITE_API_BASE_URL=""` for same-origin `/api` routing behind Nginx) and export them to a single compressed tarball:

```powershell
Set-Location d:\work\DepiR5
New-Item -ItemType Directory -Force -Path deployment\.images | Out-Null

docker build -f docker/backend.Dockerfile -t carepoint-backend:latest .
docker build -f docker/frontend.Dockerfile --build-arg VITE_API_BASE_URL="" -t carepoint-frontend:latest .

docker save carepoint-backend:latest carepoint-frontend:latest -o deployment\.images\carepoint-images.tar
wsl -e bash -lc "gzip -f /mnt/d/work/DepiR5/deployment/.images/carepoint-images.tar && ls -lh /mnt/d/work/DepiR5/deployment/.images/carepoint-images.tar.gz"
```

---

## 4. Configure Lab AWS Credentials & `terraform.tfvars`

Export the active Cloud Labs credentials into your current shell session (do not write them into tracked files):

```powershell
$env:AWS_ACCESS_KEY_ID = "<LAB_ACCESS_KEY>"
$env:AWS_SECRET_ACCESS_KEY = "<LAB_SECRET_KEY>"
$env:AWS_DEFAULT_REGION = "us-east-1"

# Verify credentials work
aws sts get-caller-identity
```

*(If using an AWS Academy Learner Lab session with temporary STS credentials instead of Cloud Labs IAM user keys, also export `$env:AWS_SESSION_TOKEN = "<LAB_SESSION_TOKEN>"`.)*

Detect your current public IP and create `terraform/terraform.tfvars` (`my_ip_cidr` locks down SSH port `22` in the AWS Security Group):

```powershell
$ip = (Invoke-RestMethod -Uri "https://checkip.amazonaws.com").Trim()
@"
aws_region            = "us-east-1"
availability_zone     = "us-east-1a"
environment           = "production"
instance_type         = "t3.small"
root_volume_size      = 20
instance_profile_name = ""
ssh_public_key_path   = "~/.ssh/carepoint.pub"
ssh_private_key_path  = "~/.ssh/carepoint"
my_ip_cidr            = "$ip/32"
"@ | Set-Content -Path "d:\work\DepiR5\terraform\terraform.tfvars" -Encoding UTF8
```

> **Cloud Labs Policy Reminders**:
> - `volume_type` must remain `"gp2"` (Cloud Labs `Ec2RestrictPIOPSVolumes` denies `gp3`).
> - `instance_profile_name` must remain `""` (Cloud Labs `awsstudent` lacks `iam:PassRole`).

---

## 5. Provision AWS Infrastructure with Terraform

Navigate to `terraform/` and initialize providers:

```powershell
Set-Location d:\work\DepiR5\terraform
terraform init
terraform validate
terraform plan -out=carepoint.tfplan
terraform apply carepoint.tfplan
```

### Fast Provider Mirror Fallback (If `terraform init` Stalls on Windows)

If `terraform init` hangs or resets downloading `hashicorp/aws` (`~171 MB`), pre-download the packed provider zips with `curl.exe` into Terraform's local plugin mirror and initialize from `-plugin-dir`:

```powershell
$mirrorAws = "$env:APPDATA\terraform.d\plugins\registry.terraform.io\hashicorp\aws"
$mirrorLocal = "$env:APPDATA\terraform.d\plugins\registry.terraform.io\hashicorp\local"
New-Item -ItemType Directory -Force -Path $mirrorAws, $mirrorLocal | Out-Null

curl.exe -fL -C - --retry 3 -o "$mirrorAws\terraform-provider-aws_6.75.0_windows_amd64.zip" `
  "https://releases.hashicorp.com/terraform-provider-aws/6.75.0/terraform-provider-aws_6.75.0_windows_amd64.zip"
curl.exe -fL -s -o "$mirrorLocal\terraform-provider-local_2.9.1_windows_amd64.zip" `
  "https://releases.hashicorp.com/terraform-provider-local/2.9.1/terraform-provider-local_2.9.1_windows_amd64.zip"

terraform init -plugin-dir="$env:APPDATA\terraform.d\plugins"
terraform validate
terraform apply -auto-approve
```

Once complete, verify Terraform outputs and confirm [inventory.tf](../terraform/inventory.tf) generated `ansible/inventory/hosts.ini`:

```powershell
terraform output
Get-Content d:\work\DepiR5\ansible\inventory\hosts.ini
```

---

## 6. Create Git-Ignored Ansible Secrets (`ansible/group_vars/all.yml`)

Generate strong random `postgres_password` and `jwt_secret_key` values (never leave `CHANGE_ME` placeholders):

```powershell
python -c "import secrets; print('PG=' + secrets.token_hex(16)); print('JWT=' + secrets.token_hex(32))"
```

Create `d:\work\DepiR5\ansible\group_vars\all.yml` from [all.yml.example](../ansible/group_vars/all.yml.example) using those generated values:

```yaml
backend_image: "carepoint-backend"
frontend_image: "carepoint-frontend"
image_tag: "latest"

app_env: "production"
public_hostname: "{{ hostvars[inventory_hostname]['public_hostname'] | default(ansible_host) }}"
cors_origins: "http://{{ public_hostname }}"

postgres_db: "carepoint"
postgres_user: "carepoint"
postgres_password: "<GENERATED_PG_PASSWORD>"
database_url: "postgresql+psycopg://{{ postgres_user }}:{{ postgres_password }}@db:5432/{{ postgres_db }}"
jwt_secret_key: "<GENERATED_64_CHAR_HEX_JWT_SECRET>"
```

---

## 7. Run Ansible Deployment from WSL

Wait for EC2 SSH readiness and run [deploy.yml](../ansible/playbooks/deploy.yml) (remembering `ANSIBLE_CONFIG` when running inside `/mnt/d/`):

```bash
wsl -e bash -lc "
  set -euo pipefail
  cd /mnt/d/work/DepiR5/ansible
  export ANSIBLE_CONFIG=/mnt/d/work/DepiR5/ansible/ansible.cfg

  ansible carepoint -m ping
  ansible-playbook playbooks/deploy.yml
"
```

Verify idempotency by running a second time (should report `changed=0` and skip `docker load`):

```bash
wsl -e bash -lc "cd /mnt/d/work/DepiR5/ansible && ANSIBLE_CONFIG=/mnt/d/work/DepiR5/ansible/ansible.cfg ansible-playbook playbooks/deploy.yml"
```

---

## 8. Seed Demo Data & Verify the Live Deployment

Seed idempotent demo accounts and verify all containers are healthy:

```powershell
$ec2Ip = (Set-Location d:\work\DepiR5\terraform; terraform output -raw ec2_public_ip)
ssh -i "$HOME\.ssh\carepoint" ubuntu@$ec2Ip `
  "cd /opt/carepoint && sudo docker compose --env-file deployment/.env -f deployment/compose.yaml exec -T backend python -m app.seed && sudo docker compose --env-file deployment/.env -f deployment/compose.yaml ps -a"
```

Verify public HTTP endpoints and confirm internal service ports remain closed:

- Frontend Landing & SPA Fallback: `http://<EC2_PUBLIC_IP>/` and `http://<EC2_PUBLIC_IP>/patient/dashboard` → `200 OK`
- Nginx Liveness & API Health: `http://<EC2_PUBLIC_IP>/healthz` (`200 ok`), `http://<EC2_PUBLIC_IP>/health` (`200 {"status":"ok","database":"connected"}`)
- Swagger / OpenAPI: `http://<EC2_PUBLIC_IP>/docs`, `http://<EC2_PUBLIC_IP>/api/docs`, `http://<EC2_PUBLIC_IP>/openapi.json` → `200 OK`
- Doctors API: `http://<EC2_PUBLIC_IP>/api/doctors` → `200 OK` (`total: 4` after seeding)
- Ports `5432`, `8000`, `8080` → unreachable externally (blocked by both Compose internal networks and AWS Security Group).

---

## 9. Redeploying Code Updates & Teardown

### Ship an Application Update
1. Rebuild and re-export `deployment/.images/carepoint-images.tar.gz` (Section 3).
2. Run only the `deploy` tag (fast release without re-running OS/Docker provisioning):
   ```bash
   wsl -e bash -lc "cd /mnt/d/work/DepiR5/ansible && ANSIBLE_CONFIG=/mnt/d/work/DepiR5/ansible/ansible.cfg ansible-playbook playbooks/deploy.yml --tags deploy"
   ```

### Clean Teardown Before Lab Session Expiry
```powershell
$env:AWS_ACCESS_KEY_ID = "<LAB_ACCESS_KEY>"
$env:AWS_SECRET_ACCESS_KEY = "<LAB_SECRET_KEY>"
$env:AWS_DEFAULT_REGION = "us-east-1"

Set-Location d:\work\DepiR5\terraform
terraform destroy -auto-approve
```
