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

# the learner lab doesn't allow creating iam roles,
# it gives us LabInstanceProfile (LabRole) that can already pull from ECR
variable "instance_profile_name" {
  description = "Existing instance profile attached to the EC2"
  type        = string
  default     = "LabInstanceProfile"
}

# no default on purpose, terraform will ask for it if it's not in terraform.tfvars
variable "my_ip_cidr" {
  description = "Your public IP in CIDR form, SSH is only allowed from here (example: 41.33.10.5/32)"
  type        = string
}

# optional. Create the DNS A record (domain -> elastic ip) at your DNS provider yourself,
# terraform doesn't manage DNS here. Leave empty to use the bare ip.
variable "domain_name" {
  description = "Domain for the app (used for the https certificate and CORS). Empty = use the elastic ip"
  type        = string
  default     = ""
}
