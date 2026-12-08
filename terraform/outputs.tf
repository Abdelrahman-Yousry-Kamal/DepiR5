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
  description = "Public hostname used for the app and CORS (no domain, so it's the elastic IP)"
  value       = aws_eip.app.public_ip
}

output "aws_region" {
  value = var.aws_region
}

output "ssh_command" {
  value = "ssh -i ${var.ssh_private_key_path} ubuntu@${aws_eip.app.public_ip}"
}
