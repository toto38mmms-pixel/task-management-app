terraform {
  required_version = ">= 1.17"

  required_providers {
    # aws login の認証情報を使うため、6.23.0 以上が必要
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.23"
    }
    # DB のパスワードの自動生成に使う
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

# 認証情報はここに書かない。実行前に aws login --profile taskapp と export AWS_PROFILE=taskapp を行う
provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project = var.project_name
    }
  }
}
