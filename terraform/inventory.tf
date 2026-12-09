# writes ansible/inventory/hosts.ini so we don't copy the ip by hand
resource "local_file" "ansible_inventory" {
  filename        = "${path.module}/../ansible/inventory/hosts.ini"
  file_permission = "0600"

  content = templatefile("${path.module}/templates/hosts.ini.tftpl", {
    public_ip        = aws_eip.app.public_ip
    private_ip       = aws_instance.app.private_ip
    ssh_user         = "ubuntu"
    private_key_path = var.ssh_private_key_path
    app_env          = var.environment
    domain_name      = var.domain_name
  })
}
