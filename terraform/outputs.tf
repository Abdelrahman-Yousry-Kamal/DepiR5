# output names follow the table in docs/deployment.md (Terraform Integration Contract)

output "ec2_public_ip" {
  description = "Elastic IP of the app server"
  value       = aws_eip.app.public_ip
}

output "ec2_public_dns" {
  description = "Public DNS of the app server"
  value       = aws_eip.app.public_dns
}

output "ec2_private_ip" {
  description = "Private IP inside the VPC"
  value       = aws_instance.app.private_ip
}

output "ssh_username" {
  description = "Default user on the ubuntu AMI"
  value       = "ubuntu"
}

output "ssh_private_key_path" {
  value = var.ssh_private_key_path
}

output "environment" {
  value = var.environment
}

output "app_hostname" {
  description = "Public hostname used for the app, CORS and the https certificate (domain_name if set, else the elastic IP)"
  value       = var.domain_name != "" ? var.domain_name : aws_eip.app.public_ip
}

output "aws_region" {
  value = var.aws_region
}

output "ecr_registry_url" {
  description = "Registry url for docker login (registry_url in ansible)"
  value       = "${aws_ecr_repository.backend.registry_id}.dkr.ecr.${var.aws_region}.amazonaws.com"
}

output "ecr_backend_repo_url" {
  value = aws_ecr_repository.backend.repository_url
}

output "ecr_frontend_repo_url" {
  value = aws_ecr_repository.frontend.repository_url
}

output "ssh_command" {
  value = "ssh -i ${var.ssh_private_key_path} ubuntu@${aws_eip.app.public_ip}"
}

output "dns_record_to_create" {
  description = "Create this A record at your DNS provider before running ansible with a domain"
  value       = var.domain_name != "" ? "${var.domain_name}  A  ${aws_eip.app.public_ip}" : "not needed (domain_name is empty)"
}
