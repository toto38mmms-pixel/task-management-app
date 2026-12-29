# インフラ構成(AWS)

> 📎 親文書: [要件定義書](requirements.md)

スクールの課題として、アプリを AWS に配置した構成です。個人利用でログイン機能がないため、**自分の IP からだけ**接続できる最小構成にしています。
ここには構成と考え方を書きます。詳しい設定値は変わることがあるので、[infra/](../infra/) と [deploy/](../deploy/) のコードを正とします。

## 1. 構成図

```mermaid
flowchart LR
  pc["自分の PC<br>ブラウザ・Terraform・AWS CLI"]
  subgraph aws["AWS 東京リージョン(ap-northeast-1)"]
    subgraph vpc["VPC"]
      igw["インターネットゲートウェイ"]
      subgraph public["パブリックサブネット(2つ)"]
        subgraph ec2["EC2"]
          nginx["nginx :80<br>画面の配信・/api の中継"]
          api["Spring Boot :8080"]
          nginx --> api
        end
      end
      subgraph private["プライベートサブネット(2つ)"]
        rds[("RDS<br>PostgreSQL :5432")]
      end
    end
  end
  pc -->|"80・8080・22(自分の IP だけ)"| igw
  igw --> ec2
  api -->|"5432(EC2 からだけ)"| rds
```

## 2. 構成と主な設定

| 部品 | 設定 | 補足 |
|---|---|---|
| EC2 | t3.micro、Amazon Linux 2023、1台 | Java 25、nginx、スワップを用意(PostgreSQL も入るが、DB は RDS を使う)。2つ目のパブリックサブネットは未使用 |
| RDS | PostgreSQL 18、db.t4g.micro、1台 | 暗号化あり、パブリックアクセスなし |
| ネットワーク | VPC、パブリックとプライベートのサブネットを2つずつ | NAT ゲートウェイとロードバランサーは使わない |
| 認証 | `aws login`(プロファイル `taskapp`) | 長期間使えるアクセスキーは作らない |
| state | 手元の `infra/` に保存 | Git には入れない。失うと Terraform で管理できなくなる |

### 接続の許可(セキュリティグループ)

| 対象 | ポート | 許可する相手 | 用途 |
|---|---|---|---|
| EC2 | 80 | 自分の IP(/32) | 画面 |
| EC2 | 8080 | 自分の IP(/32) | API |
| EC2 | 22 | 自分の IP(/32) | SSH |
| RDS | 5432 | EC2 のセキュリティグループ | DB |

EC2 から外への通信は、ソフトのインストールと更新のためにすべて許可しています。

### アプリの設定

- Spring Boot は `prod` プロファイル([application-prod.yml](../backend/src/main/resources/application-prod.yml))で起動し、RDS に接続します。
- DB のパスワードは Terraform が自動で作ります。EC2 の管理者だけが読めるファイルと、state にだけ残ります。
- テストデータ([seed.sql](../backend/testdata/seed.sql))は、初回の配置のときに一度だけ手動で投入します。`deploy.sh` は投入しません。

## 3. ディレクトリ構成

```
.
├── infra/                    # Terraform(AWS に作るもの)
│   ├── main.tf               # 使用する provider
│   ├── variables.tf          # 変更できる値
│   ├── vpc.tf                # ネットワーク
│   ├── security_groups.tf    # EC2 の接続の許可
│   ├── ec2.tf                # サーバー
│   ├── rds.tf                # データベースと、その接続の許可
│   └── outputs.tf            # 作成後に表示する値
└── deploy/                   # アプリの配置
    ├── deploy.sh             # ビルド、送信、再起動
    ├── nginx.conf            # 画面の配信と /api の中継
    └── taskapp.service       # Spring Boot の自動起動
```

`infra/terraform.tfvars` には自分の IP(`my_ip = "x.x.x.x/32"`)を書きます。Git には入れません。

## 4. 操作の手順

必要なもの: AWS CLI(2.32.0 以上)、Terraform(1.17 以上)、SSH の鍵(`~/.ssh/taskapp_ed25519`)

```bash
aws login --profile taskapp
export AWS_PROFILE=taskapp
```

| 作業 | 方法 |
|---|---|
| 環境を作る・変える | `infra/` で `terraform init`、`terraform plan` を確認してから `terraform apply` |
| アプリを配置する | EC2 と RDS が起動した状態で `./deploy/deploy.sh` |
| 停止・起動する | AWS CLI で EC2 と RDS を停止・起動する |
| 接続できなくなった | 自分の IP が変わっていないか確認し、`terraform.tfvars` を直して `apply` |
| 終わったら | `aws logout --profile taskapp` |
| 削除する | `terraform destroy`(DB のバックアップは残らず、データは消える) |

## 5. 費用と注意点

- 無料プランのクレジットの範囲で使います。24時間動かすと月に $35 前後の概算で、使わないときは停止します。
- RDS は停止しても、7日たつと自動で起動します。
- EC2 は、停止して起動すると IP(URL)が変わります。
- 通信は HTTP で、暗号化されません。大事な内容は入力しないでください。
- 多くの人が使うサービスにする場合は、ログイン機能、HTTPS、サーバーをプライベートサブネットに置く構成などが必要です。
