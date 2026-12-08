provider "aws" {
  region = var.aws_region

  # these tags get added to every resource we create
  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}
