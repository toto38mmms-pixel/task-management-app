variable "region" {
  description = "作成するリージョン"
  type        = string
  default     = "ap-northeast-1"
}

variable "project_name" {
  description = "作成するものの名前の先頭に付ける名前"
  type        = string
  default     = "taskapp"
}

variable "instance_type" {
  description = "EC2 の型。無料プランの対象から選ぶ"
  type        = string
  default     = "t3.micro"
}

variable "public_key_path" {
  description = "SSH の公開鍵の場所(秘密鍵はここに指定しない)"
  type        = string
  default     = "~/.ssh/taskapp_ed25519.pub"
}

variable "my_ip" {
  description = "接続を許可する自分の IP。末尾は /32(terraform.tfvars に書く)"
  type        = string

  # アプリにログイン機能がないので、1つの IP 以外は受け付けない
  validation {
    condition     = can(cidrnetmask(var.my_ip)) && endswith(var.my_ip, "/32") && var.my_ip != "0.0.0.0/32"
    error_message = "my_ip は 203.0.113.10/32 のように、IPv4 アドレス1つを /32 で指定してください。"
  }
}
