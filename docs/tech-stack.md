# 技術スタック

> 📎 親文書: [要件定義書](requirements.md)(採用理由は「9. 技術選定」)

下の表は、**2026-12-25 時点で実際に使っているバージョン**です。
バージョンを上げたときは、この文書も更新します。

## 1. 使用バージョン

### バックエンド(`backend/`)

| 技術 | バージョン | 指定している場所 |
|---|---|---|
| Java(Temurin) | 25.0.5 | [build.gradle](../backend/build.gradle)(25 を指定) |
| Spring Boot | 4.2.0 | [build.gradle](../backend/build.gradle) |
| Spring Framework | 7.1.0 | Spring Boot が決定 |
| Gradle(Wrapper) | 9.9.3 | [gradle-wrapper.properties](../backend/gradle/wrapper/gradle-wrapper.properties) |
| Hibernate ORM | 7.4.15 | Spring Boot が決定 |
| Flyway | 12.11.0 | Spring Boot が決定 |
| PostgreSQL JDBC ドライバ | 42.7.14 | Spring Boot が決定 |
| JUnit Jupiter | 6.1.3 | Spring Boot が決定 |
| Testcontainers | 2.0.5 | Spring Boot が決定 |
| Checkstyle | 14.5.0 | [build.gradle](../backend/build.gradle) |
| SpotBugs(Gradle プラグイン) | 4.10.5(6.5.15) | [build.gradle](../backend/build.gradle) |

### フロントエンド(`frontend/`)

指定は [package.json](../frontend/package.json)、実際に入るバージョンは [package-lock.json](../frontend/package-lock.json) で固定しています。

| 技術 | バージョン |
|---|---|
| React / React DOM | 18.3.1 |
| @dnd-kit/core | 6.3.1 |
| @dnd-kit/sortable | 10.0.0 |
| @dnd-kit/utilities | 3.2.2 |
| TypeScript | 7.0.2 |
| Vite | 8.4.2 |
| @vitejs/plugin-react | 6.3.1 |
| Vitest | 5.1.2 |
| React Testing Library | 16.3.3 |
| jsdom | 31.2.0 |
| oxlint | 1.98.0 |
| oxlint-tsgolint | 7.0.2009 |

### データベース・実行環境

| 技術 | バージョン | 備考 |
|---|---|---|
| PostgreSQL | 18.7 | [compose.yaml](../compose.yaml) は `postgres:18`(18 系の指定) |
| Docker | 29.10.1 | |
| Node.js | 26.15.0 | 下の「2. Node.js のバージョン」を参照 |
| npm | 11.21.3 | |
| OS | macOS | |

### AWS への配置

構成は[インフラ構成](infrastructure.md)を参照してください。

| 技術 | バージョン | 備考 |
|---|---|---|
| Terraform | 1.17 系 | [main.tf](../infra/main.tf) |
| AWS provider | 6 系 | 固定している版は [.terraform.lock.hcl](../infra/.terraform.lock.hcl) |
| AWS CLI | 2.44.8 | 2.32.0 以上が必要 |
| OS(EC2) | Amazon Linux 2023 | |
| Java(EC2) | Amazon Corretto 25 | |
| PostgreSQL(RDS) | 18 系 | |

## 2. Node.js のバージョン

| 区分 | バージョン |
|---|---|
| **動作確認済み** | 26.15.0 |
| **必要な最低バージョン** | 22 系なら 22.22.2 以上、24 系なら 24.15.0 以上、または 26.0.0 以上(`^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`) |

- 最低バージョンは、[package-lock.json](../frontend/package-lock.json) にある依存パッケージの `engines` の条件をすべて満たす範囲です。最も厳しいのはテストで使う jsdom です。
- 22 系と 24 系では、このプロジェクトの動作を確認していません。
- 20 系と 23 系、25 系は条件を満たしません。
