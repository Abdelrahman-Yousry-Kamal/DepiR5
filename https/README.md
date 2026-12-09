# Carepoint Automated HTTPS (`cert-manager` + Let's Encrypt on `k3s`)

This directory enables **real browser-trusted HTTPS certificates** on your live `k3s` Traefik Ingress using **Option 1 (`cert-manager` + Let's Encrypt HTTP-01)** without modifying `k8s/`, `terraform/`, or `ansible/`.

## Files
- [`01-clusterissuer-staging.yaml`](01-clusterissuer-staging.yaml) — Let's Encrypt staging `ClusterIssuer` for safe test verification.
- [`02-clusterissuer-prod.yaml`](02-clusterissuer-prod.yaml) — Let's Encrypt production `ClusterIssuer` (`letsencrypt-prod`).
- [`03-ingress-tls.yaml`](03-ingress-tls.yaml) — `carepoint` Traefik `Ingress` with `tls` (`secretName: carepoint-tls`) for `16-171-87-180.sslip.io` plus an HTTP fallback rule so direct IP access (`http://16.171.87.180`) keeps working.
- [`enable-https.yml`](enable-https.yml) — Idempotent Ansible playbook that installs `cert-manager` (`v1.21.3`), applies the issuers, updates `CORS_ORIGINS` on `carepoint-config`, applies `03-ingress-tls.yaml`, waits for certificate issuance, and verifies `https://<domain>/health`.

## Live URL
- **HTTPS App**: `https://16-171-87-180.sslip.io`
- **HTTPS API Health**: `https://16-171-87-180.sslip.io/health`
- **HTTPS Swagger Docs**: `https://16-171-87-180.sslip.io/docs`

## How to Apply (or Switch to a Custom / DuckDNS Domain)

### Using Ansible (recommended)
```bash
# Default automatic sslip.io domain from hosts.ini Elastic IP:
ANSIBLE_CONFIG=/mnt/d/work/DepiR5/ansible/ansible.cfg \
  ansible-playbook -i ansible/inventory/hosts.ini https/enable-https.yml

# Optional: switch to a custom or DuckDNS domain:
ANSIBLE_CONFIG=/mnt/d/work/DepiR5/ansible/ansible.cfg \
  ansible-playbook -i ansible/inventory/hosts.ini https/enable-https.yml \
  -e "tls_domain=carepoint-demo.duckdns.org letsencrypt_email=you@example.com"
```

### Verify Certificate Status on Cluster
```bash
kubectl get clusterissuer,certificate,certificaterequest,secret carepoint-tls
```
