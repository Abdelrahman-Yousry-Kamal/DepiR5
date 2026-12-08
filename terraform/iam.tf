data "aws_iam_policy_document" "ec2_assume_role" {
  count = var.instance_profile_name == "" ? 1 : 0

  statement {
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }

    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "ec2_ecr" {
  count = var.instance_profile_name == "" ? 1 : 0

  name               = "${var.project_name}-ec2-ecr-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume_role[0].json
}

resource "aws_iam_role_policy_attachment" "ecr_readonly" {
  count = var.instance_profile_name == "" ? 1 : 0

  role       = aws_iam_role.ec2_ecr[0].name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}

resource "aws_iam_instance_profile" "ec2_ecr" {
  count = var.instance_profile_name == "" ? 1 : 0

  name = "${var.project_name}-ec2-ecr-profile"
  role = aws_iam_role.ec2_ecr[0].name
}
