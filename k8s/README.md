# Carepoint on Kubernetes (k3d)

Runs the whole app (PostgreSQL, backend, frontend) on a local Kubernetes cluster.
Run every command from the repository root, inside WSL (Ubuntu).

## Requirements

- Docker Desktop with the WSL 2 engine and WSL integration turned on: https://docs.docker.com/desktop/features/wsl/
- kubectl: https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/
- k3d: https://k3d.io/stable/

## 1. Build and upload the images

```bash
docker login
docker build -f docker/backend.Dockerfile -t fawzy2077/carepoint-backend:1.0 .
docker build -f docker/frontend.Dockerfile -t fawzy2077/carepoint-frontend:1.0 .
docker push fawzy2077/carepoint-backend:1.0
docker push fawzy2077/carepoint-frontend:1.0
```

## 2. Create the cluster

```bash
k3d cluster create carepoint -p "8081:80@loadbalancer"
```

## 3. Deploy

```bash
kubectl apply -f k8s/
kubectl wait --for=condition=complete job/db-setup --timeout=300s
kubectl get pods
```

## 4. Open the app

- Website: http://localhost:8081
- API docs: http://localhost:8081/docs
- Demo accounts: see the main README.

## 5. Autoscaling demo

Terminal 1 (watch the autoscaler):

```bash
kubectl get hpa backend --watch
```

Terminal 2 (send load; stop with Ctrl+C):

```bash
kubectl run -i --tty load-generator --rm --image=busybox:1.28 --restart=Never -- /bin/sh -c "while sleep 0.01; do wget -q -O /dev/null http://backend:8000/api/doctors; done"
```

## 6. Delete everything

```bash
k3d cluster delete carepoint
```
