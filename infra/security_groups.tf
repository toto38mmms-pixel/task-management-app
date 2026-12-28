resource "aws_security_group" "ec2" {
  name        = "${var.project_name}-ec2"
  description = "Allow access only from my IP"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "${var.project_name}-ec2" }
}

# 内向き: 自分の IP からだけ許可する
resource "aws_vpc_security_group_ingress_rule" "my_ip" {
  for_each = {
    frontend = 80   # nginx(画面)
    api      = 8080 # Spring Boot
    ssh      = 22
  }

  security_group_id = aws_security_group.ec2.id
  description       = each.key
  cidr_ipv4         = var.my_ip
  from_port         = each.value
  to_port           = each.value
  ip_protocol       = "tcp"
}

# 外向き: ソフトのインストールのため、すべて許可する
resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.ec2.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}
