# Carepoint Monitoring & Alerting Guide (Prometheus + Grafana)

This document outlines the step-by-step procedure to add **Prometheus**, **Alertmanager**, and **Grafana** observability and alerting to the Carepoint deployment without exposing internal metrics or admin UIs publicly.

> **Current Codebase Note**: The Carepoint backend ([backend/app/main.py](../backend/app/main.py)) currently exposes `/health` (which verifies PostgreSQL connectivity) and `/api/*` routes, while Nginx exposes `/healthz`. It does **not** yet include a `/metrics` endpoint or monitoring containers—follow the steps below when you are ready to enable monitoring.

---

## 1. Architecture Overview

| Component | Purpose | Network / Exposure |
| --- | --- | --- |
| **Prometheus** (`9090`) | Scrapes metrics and evaluates alert rules | Internal only (never exposed to `0.0.0.0`) |
| **Alertmanager** (`9093`) | Deduplicates, routes, and sends alerts (Slack/Email/Webhook) | Internal only |
| **Grafana** (`3000`) | Dashboards, query exploration, optional Grafana-managed alerts | Accessed via SSH tunnel or restricted SG IP allowlist |
| **Node Exporter** (`9100`) | EC2 CPU, memory, network, and EBS disk usage | Host/internal network only |
| **cAdvisor** (`8080`) | Per-container CPU, memory, and restarts (`db`, `backend`, `frontend`, `nginx`) | Internal only |
| **Postgres Exporter** (`9187`) | PostgreSQL connections, locks, replication/transaction stats | `db_net` (internal only) |
| **Blackbox Exporter** (`9115`) | External/synthetic HTTP checks against `nginx` (`/health`, `/healthz`) | `public` / `backend_net` |

---

## 2. Step 1 — Expose Application & Infrastructure Metrics

### A. FastAPI Backend (`/metrics`)
1. Add `prometheus-fastapi-instrumentator` to `backend/requirements.txt`.
2. Instrument the FastAPI app in `backend/app/main.py`:
   ```python
   from prometheus_fastapi_instrumentator import Instrumentator

   Instrumentator().instrument(app).expose(app, endpoint="/metrics", include_in_schema=False)
   ```
3. Ensure `docker/nginx.conf` does **not** proxy `/metrics` externally (requests to `/metrics` on Nginx should hit the SPA or return `403`/`404`, keeping Prometheus scraping internal over `backend_net` at `backend:8000/metrics`).

### B. PostgreSQL Monitoring Role (`postgres_exporter`)
Create a least-privilege read-only user in PostgreSQL for `postgres_exporter` instead of reusing the application owner account:
```sql
CREATE USER exporter WITH PASSWORD 'STRONG_EXPORTER_PASSWORD';
GRANT pg_monitor TO exporter;
```

### C. Nginx Metrics (Optional)
Either:
- Enable `stub_status` on an internal-only Nginx server block (e.g., port `8081` bound only on internal Docker networks) paired with `nginx/nginx-prometheus-exporter`, **and/or**
- Use `prom/blackbox-exporter` to probe `http://nginx/health`, `http://nginx/healthz`, and `http://nginx/api/doctors` every `15s`.

---

## 3. Step 2 — Create a Separate Monitoring Compose File

Keep monitoring separate from [deployment/compose.yaml](../deployment/compose.yaml) (for example, `deployment/compose.monitoring.yaml`) so the core app stack stays independent:

1. Attach `prometheus`, `alertmanager`, `grafana`, `cadvisor`, and `blackbox-exporter` to a dedicated `monitoring_net` (`internal: true` where possible), and connect:
   - `prometheus` to `backend_net` (to scrape `backend:8000/metrics`) and `monitoring_net`.
   - `postgres_exporter` to `db_net` (to reach `db:5432`) and `monitoring_net`.
2. Persist data with named volumes:
   - `prometheus_data:/prometheus` (configure retention, e.g., `--storage.tsdb.retention.time=15d`).
   - `grafana_data:/var/lib/grafana`.
3. Do **not** publish ports `9090` or `9093` on `0.0.0.0`. Bind Grafana (`127.0.0.1:3000:3000`) to localhost and access it over an SSH tunnel (or allow port `3000` strictly from your operator IP in the AWS Security Group).

---

## 4. Step 3 — Configure Prometheus (`prometheus.yml`)

Create a Prometheus configuration file loading alert rules and scraping every target:

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - /etc/prometheus/alerts.yml

alerting:
  alertmanagers:
    - static_configs:
        - targets: ["alertmanager:9093"]

scrape_configs:
  - job_name: "prometheus"
    static_configs:
      - targets: ["localhost:9090"]

  - job_name: "carepoint-backend"
    metrics_path: /metrics
    static_configs:
      - targets: ["backend:8000"]

  - job_name: "postgres"
    static_configs:
      - targets: ["postgres-exporter:9187"]

  - job_name: "cadvisor"
    static_configs:
      - targets: ["cadvisor:8080"]

  - job_name: "node"
    static_configs:
      - targets: ["host.docker.internal:9100"] # or host network node_exporter

  - job_name: "blackbox-http"
    metrics_path: /probe
    params:
      module: [http_2xx]
    static_configs:
      - targets:
          - http://nginx/healthz
          - http://nginx/health
          - http://nginx/api/doctors
    relabel_configs:
      - source_labels: [__address__]
        target_label: __param_target
      - source_labels: [__param_target]
        target_label: instance
      - target_label: __address__
        replacement: blackbox-exporter:9115
```

---

## 5. Step 4 — Configure Prometheus Alert Rules (`alerts.yml`)

Define threshold and availability rules covering availability, API errors/latency, PostgreSQL health, and host disk capacity:

```yaml
groups:
  - name: carepoint-availability
    rules:
      - alert: CarepointTargetDown
        expr: up == 0
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "Target {{ $labels.job }} ({{ $labels.instance }}) is down"
          description: "Prometheus failed to scrape {{ $labels.job }} for more than 2 minutes."

      - alert: CarepointHttpProbeFailed
        expr: probe_success{job="blackbox-http"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "HTTP health probe failed for {{ $labels.instance }}"
          description: "Nginx/API probe did not return HTTP 2xx for 1 minute."

  - name: carepoint-api-performance
    rules:
      - alert: HighApi5xxErrorRate
        expr: |
          (
            sum(rate(http_requests_total{job="carepoint-backend",status=~"5.."}[5m]))
            /
            clamp_min(sum(rate(http_requests_total{job="carepoint-backend"}[5m])), 0.001)
          ) > 0.05
        for: 3m
        labels:
          severity: critical
        annotations:
          summary: "Carepoint API 5xx rate above 5%"
          description: "More than 5% of backend requests returned 5xx over the last 5 minutes."

      - alert: HighApiLatencyP95
        expr: |
          histogram_quantile(
            0.95,
            sum(rate(http_request_duration_seconds_bucket{job="carepoint-backend"}[5m])) by (le)
          ) > 1.0
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Carepoint API p95 latency > 1s"
          description: "95th percentile API response time exceeded 1 second for 5 minutes."

  - name: carepoint-database-and-host
    rules:
      - alert: PostgresDown
        expr: pg_up == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "PostgreSQL exporter cannot reach database"
          description: "PostgreSQL instance reported pg_up == 0 for 1 minute."

      - alert: PostgresHighConnectionUsage
        expr: |
          (sum(pg_stat_activity_count) / pg_settings_max_connections) > 0.80
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "PostgreSQL connection usage above 80%"
          description: "Active DB connections exceed 80% of max_connections."

      - alert: HostDiskSpaceLow
        expr: |
          (1 - (node_filesystem_avail_bytes{mountpoint="/",fstype!="tmpfs"} / node_filesystem_size_bytes{mountpoint="/",fstype!="tmpfs"})) > 0.85
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "EC2 root disk usage above 85%"
          description: "Root EBS volume (Docker + postgres_data) is over 85% full."

      - alert: HostDiskSpaceCritical
        expr: |
          (1 - (node_filesystem_avail_bytes{mountpoint="/",fstype!="tmpfs"} / node_filesystem_size_bytes{mountpoint="/",fstype!="tmpfs"})) > 0.92
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "EC2 root disk usage above 92%"
          description: "Immediate cleanup or EBS expansion needed to prevent PostgreSQL downtime."
```

---

## 6. Step 5 — Configure Alertmanager (`alertmanager.yml`)

Route `critical` and `warning` alerts to your notification channels (example using Slack webhook or SMTP email):

```yaml
global:
  resolve_timeout: 5m

route:
  group_by: ["alertname", "severity"]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  receiver: "carepoint-alerts"
  routes:
    - matchers:
        - severity="critical"
      repeat_interval: 30m
      receiver: "carepoint-alerts"

receivers:
  - name: "carepoint-alerts"
    slack_configs:
      - api_url: "<SLACK_INCOMING_WEBHOOK_URL>" # keep secret out of Git
        channel: "#carepoint-alerts"
        send_resolved: true
        title: '[{{ .Status | toUpper }}] {{ .CommonLabels.alertname }}'
        text: '{{ range .Alerts }}*{{ .Labels.severity | toUpper }}*: {{ .Annotations.summary }}\n{{ .Annotations.description }}\n{{ end }}'
```

> Never commit real webhook URLs or SMTP passwords into Git; template them via Ansible Vault / `.env` just like `deployment/.env`.

---

## 7. Step 6 — Set Up Grafana Dashboards & Alerting

1. **Access Grafana securely** via SSH tunnel from your machine:
   ```bash
   ssh -i ~/.ssh/<KEY_NAME>.pem -N -L 3000:127.0.0.1:3000 ubuntu@<EC2_PUBLIC_IP>
   ```
   Then open `http://localhost:3000` (override default admin credentials immediately via `GF_SECURITY_ADMIN_USER` and `GF_SECURITY_ADMIN_PASSWORD`).
2. **Add Prometheus Data Source**:
   - **Connections → Data sources → Add data source → Prometheus**
   - URL: `http://prometheus:9090`
   - Click **Save & test**.
3. **Import Core Dashboards** (**Dashboards → New → Import**):
   - **Host Metrics (Node Exporter Full)**: ID `1860`
   - **Container Metrics (cAdvisor / Docker)**: ID `14282`
   - **PostgreSQL Database**: ID `9628`
   - **Custom Carepoint API Dashboard**: Create panels for:
     - Request rate by status code (`sum(rate(http_requests_total[1m])) by (status)`)
     - 5xx error percentage
     - p50 / p95 / p99 endpoint latency
     - `/health` & `/healthz` Blackbox uptime (`probe_success`)
4. **Optional Grafana Unified Alerting**:
   - If you prefer managing alert channels inside Grafana UI instead of (or alongside) Alertmanager:
   - Configure **Alerting → Contact points** (Slack, Email, Discord, Telegram, PagerDuty).
   - Update **Alerting → Notification policies** to route `severity=critical` immediately.
   - Optionally connect Grafana's Alerting UI to external Alertmanager (`http://alertmanager:9093`).

---

## 8. Step 7 — Validate & Test Alerts

1. **Validate syntax** before starting containers:
   ```bash
   docker run --rm -v $(pwd)/monitoring:/etc/prometheus prom/prometheus:latest \
     --config.file=/etc/prometheus/prometheus.yml --check-config
   promtool check rules monitoring/alerts.yml
   amtool check-config monitoring/alertmanager.yml
   ```
2. **Verify Prometheus target scraping**:
   - Tunnel port `9090` temporarily (`ssh -L 9090:127.0.0.1:9090 ubuntu@<EC2_PUBLIC_IP>`).
   - Open `http://localhost:9090/targets` and confirm every job reports **State: UP**.
3. **Trigger a controlled test alert**:
   - Temporarily stop the backend container on a non-production/test stack (`docker compose stop backend`).
   - Confirm `CarepointHttpProbeFailed` transitions `Pending -> Firing` in Prometheus (`/alerts`), appears in Alertmanager, and delivers the resolved notification after `docker compose start backend`.
