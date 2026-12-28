output "public_ip" {
  description = "EC2 の公開 IP(停止して起動し直すと変わる)"
  value       = aws_instance.app.public_ip
}

output "app_url" {
  description = "画面の URL(アプリの配置は別の issue)"
  value       = "http://${aws_instance.app.public_ip}"
}

output "ssh_command" {
  description = "SSH で接続するコマンド"
  value       = "ssh -i ${trimsuffix(var.public_key_path, ".pub")} ec2-user@${aws_instance.app.public_ip}"
}

output "db_address" {
  description = "RDS の接続先(VPC の中からだけ接続できる)"
  value       = aws_db_instance.main.address
}

output "db_password" {
  description = "DB のパスワード(画面には表示されない)"
  value       = random_password.db.result
  sensitive   = true
}
