# HTTPS (TLS) for Carepoint

The EC2 deployment terminates TLS on the reverse-proxy Nginx container.
Certificates come from **Let's Encrypt** (free, trusted by every browser) when you
have a domain, or are **self-signed** (works, but browsers show a warning) when you don't.

```
browser --443--> nginx (TLS ends here) --> frontend:8080 / backend:8000
browser --80---> nginx --> 301 redirect to https   (+ the Let's Encrypt challenge path)
```

Nothing changes for local Docker Compose or k3d: HTTPS is **off** unless `enable_tls: true`.

## What was added

| File | Purpose |
| --- | --- |
| `docker/nginx.tls.conf` | Port 80 (ACME challenge, `/healthz`, redirect) + port 443 (TLS 1.2/1.3, HSTS) |
| `docker/nginx-locations.conf` | The proxy routes, moved out of `nginx.conf` so HTTP and HTTPS share one copy |
| `docker/nginx.conf` | Same behaviour as before, now `include`s the shared routes |
| `deployment/compose.tls.yaml` | Publishes 443 and mounts the certificate + challenge folders |
| `ansible/roles/deployment/...` | `enable_tls` switch, placeholder cert, Let's Encrypt issuance, auto-renewal timer |
| `terraform/` | Optional `domain_name` variable, `dns_record_to_create` output, inventory gets `tls_domain` |

The security group already allowed 443; it did not need changes.

## Option A: with a domain (trusted certificate)

1. Set the domain in `terraform/terraform.tfvars`:
   ```hcl
   domain_name = "carepoint.example.com"
   ```
2. `terraform apply`, then read the `dns_record_to_create` output and create that **A record** at your DNS provider
   (domain -> Elastic IP). Wait until it resolves:
   ```bash
   dig +short carepoint.example.com     # must print the Elastic IP
   ```
   Let's Encrypt validates over port 80, so this has to be true *before* the next step.
3. In `ansible/group_vars/all.yml` set `enable_tls: true` and `tls_email: "you@example.com"`
   (the example file already has these keys). Optionally start with `tls_staging: true` to test without rate limits.
4. Deploy:
   ```bash
   cd ansible
   ANSIBLE_CONFIG=./ansible.cfg ansible-playbook playbooks/deploy.yml --ask-vault-pass
   ```
5. Check: `curl -I https://carepoint.example.com/health` and `curl -I http://carepoint.example.com/` (should be a 301).

What happens during the run: a self-signed placeholder is created so Nginx can start, Nginx comes up on port 80,
certbot (official Docker image) gets the real certificate through `/.well-known/acme-challenge/`, the certificate is copied into
`/opt/carepoint/certs`, and Nginx is reloaded. `cors_origins` becomes `https://<domain>` automatically.

### Renewal

A systemd timer (`carepoint-cert-renew.timer`) runs twice a day. Certbot only renews when fewer than 30 days remain,
then the script copies the new files and reloads Nginx with no downtime. Check it with:
```bash
systemctl list-timers carepoint-cert-renew.timer
sudo journalctl -u carepoint-cert-renew.service -n 50
sudo /usr/local/bin/carepoint-cert-renew.sh      # run it by hand
```

### Moving from staging to a real certificate

Staging certificates are not trusted. To switch, set `tls_staging: false`, then on the server:
```bash
sudo rm -rf /opt/carepoint/letsencrypt /opt/carepoint/certs/*.pem
```
and run the playbook again.

## Option B: no domain (self-signed)

Leave `domain_name` empty and keep `enable_tls: true`. The server gets a self-signed certificate for its IP.
Traffic is encrypted, but browsers warn because nobody vouches for the certificate, and `curl` needs `-k`.
Fine for a demo or a test; not for real users.

Free trick if you only have the IP: a name like `54-12-9-7.sslip.io` resolves to `54.12.9.7`, so you can use it as the
`domain_name` and get a trusted Let's Encrypt certificate. Its rate limits are shared with everybody else using
`sslip.io`, so it can fail on busy days.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| certbot says `Timeout during connect` / `Connection refused` | DNS does not point at the Elastic IP yet, or port 80 is blocked |
| certbot says `too many certificates` | Let's Encrypt rate limit. Wait, or use `tls_staging: true` while testing |
| Browser says `NET::ERR_CERT_AUTHORITY_INVALID` | Still on the placeholder or staging certificate |
| Login works on http but fails on https | `cors_origins` is not `https://<your host>`; re-run the playbook |
| `nginx: unknown directive "http2"` | Nginx older than 1.25.1; the project uses `nginx:1.27-alpine`, so this means a custom `NGINX_IMAGE` |

## Not covered

- **Kubernetes (`k8s/`)**: that setup is a local k3d demo on `localhost`, where no public CA will issue a certificate.
  For a real cluster the usual answer is cert-manager plus a `tls:` block on `07-ingress.yaml`.
- **DNS records** are not created by Terraform, because the domain's DNS may live outside AWS
  (and the AWS Academy Learner Lab restricts Route 53).
