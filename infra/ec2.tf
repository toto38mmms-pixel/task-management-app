# Amazon Linux 2023 の最新の AMI(OS のひな形)
data "aws_ssm_parameter" "al2023" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

resource "aws_key_pair" "main" {
  key_name   = "${var.project_name}-key"
  public_key = file(pathexpand(var.public_key_path))
}

resource "aws_instance" "app" {
  ami                    = data.aws_ssm_parameter.al2023.value
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.public[0].id
  vpc_security_group_ids = [aws_security_group.ec2.id]
  key_name               = aws_key_pair.main.key_name

  # 初回起動時にだけ実行する準備
  user_data = <<-EOT
    #!/bin/bash
    set -euxo pipefail

    # メモリが 1GB なので、スワップを 2GB 用意する
    dd if=/dev/zero of=/swapfile bs=1M count=2048
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab

    # Java は build.gradle の指定(25)に合わせる
    dnf install -y java-25-amazon-corretto-headless nginx postgresql18-server
    systemctl enable --now nginx
  EOT

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
    encrypted   = true
  }

  # CPU を使いすぎても追加料金が出ないようにする
  credit_specification {
    cpu_credits = "standard"
  }

  metadata_options {
    http_tokens = "required"
  }

  # ルートと外向きの通信ができてから起動する(インストールに必要)
  depends_on = [
    aws_route_table_association.public,
    aws_vpc_security_group_egress_rule.all,
  ]

  lifecycle {
    # 新しい AMI が出ても作り直さない(作り直すと DB が消える)
    ignore_changes = [ami]
  }

  tags = { Name = "${var.project_name}-ec2" }
}
