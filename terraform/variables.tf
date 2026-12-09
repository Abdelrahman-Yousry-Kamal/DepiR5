variable "aws_region" {
  description = "AWS region to deploy into"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Used as a prefix for resource names"
  type        = string
  default     = "carepoint"
}

variable "environment" {
  description = "production or staging"
  type        = string
  default     = "production"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zone" {
  description = "AZ for the public subnet"
  type        = string
  default     = "us-east-1a"
}

variable "public_subnet_cidr" {
  description = "CIDR block for the public subnet"
  type        = string
  default     = "10.0.1.0/24"
}

variable "instance_type" {
  description = "EC2 instance type (t3.micro is too small for postgres + api + nginx)"
  type        = string
  default     = "t3.small"
}

variable "root_volume_size" {
  description = "Root disk size in GB (docker images + postgres data)"
  type        = number
  default     = 20
}

variable "ssh_public_key_path" {
  description = "Path to the public key that will be uploaded as the EC2 key pair"
  type        = string
  default     = "~/.ssh/carepoint.pub"
}

variable "ssh_private_key_path" {
  description = "Path to the matching private key (only written to the ansible inventory)"
  type        = string
  default     = "~/.ssh/carepoint"
}

# Leave empty on standard AWS accounts so Terraform creates a scoped ECR-pull IAM role.
# Set to "LabInstanceProfile" only when deploying in AWS Academy Learner Labs.
variable "instance_profile_name" {
  description = "Optional existing instance profile name (empty creates one with ECR read access)"
  type        = string
  default     = ""
}

# no default on purpose, terraform will ask for it if it's not in terraform.tfvars
variable "my_ip_cidr" {
  description = "Your public IP in CIDR form, SSH is only allowed from here (example: 41.33.10.5/32)"
  type        = string
}

variable "demo_monitoring_ports" {
  description = "Optional extra TCP ports exposed for monitoring demos (e.g. [9100, 9090, 3000])"
  type        = list(number)
  default     = []
}
