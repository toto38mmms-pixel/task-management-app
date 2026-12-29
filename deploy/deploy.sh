#!/usr/bin/env bash
# ビルドして EC2 に送り、起動し直す。テストデータは投入しない
# 事前に: aws login --profile taskapp、EC2 と RDS の起動
set -euo pipefail

export AWS_PROFILE="${AWS_PROFILE:-taskapp}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
KEY="$HOME/.ssh/taskapp_ed25519"
SSH_OPTS=(-i "$KEY" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 -o BatchMode=yes)

# 停止すると IP が変わるので、毎回 AWS に問い合わせる
IP="$(aws ec2 describe-instances --region ap-northeast-1 \
  --filters Name=tag:Name,Values=taskapp-ec2 Name=instance-state-name,Values=running \
  --query 'Reservations[].Instances[].PublicIpAddress' --output text)"
[ -n "$IP" ] || { echo "EC2 が起動していません" >&2; exit 1; }
DB_HOST="$(terraform -chdir="$ROOT/infra" output -raw db_address)"

echo "== ビルド"
(cd "$ROOT/backend" && ./gradlew clean bootJar --console=plain -q)
(cd "$ROOT/frontend" && npm run build)
JAR="$(find "$ROOT/backend/build/libs" -name '*.jar' ! -name '*-plain.jar')"

echo "== 送信"
ssh "${SSH_OPTS[@]}" "ec2-user@$IP" 'rm -rf ~/release && mkdir -p ~/release'
scp "${SSH_OPTS[@]}" "$JAR" "ec2-user@$IP:release/app.jar"
scp "${SSH_OPTS[@]}" -r "$ROOT/frontend/dist" "ec2-user@$IP:release/dist"
scp "${SSH_OPTS[@]}" "$ROOT/deploy/nginx.conf" "$ROOT/deploy/taskapp.service" "ec2-user@$IP:release/"

echo "== 接続情報(管理者だけが読めるファイル。画面にもコマンドの引数にも出さない)"
{
  printf 'SPRING_PROFILES_ACTIVE=prod\nDB_HOST=%s\nDB_PASSWORD=' "$DB_HOST"
  terraform -chdir="$ROOT/infra" output -raw db_password
  printf '\n'
} | ssh "${SSH_OPTS[@]}" "ec2-user@$IP" 'sudo install -d -m 700 /etc/taskapp && sudo sh -c "umask 077; cat > /etc/taskapp/env"'

echo "== 配置と再起動"
ssh "${SSH_OPTS[@]}" "ec2-user@$IP" 'sudo bash -s' <<'REMOTE'
set -euo pipefail
id taskapp >/dev/null 2>&1 || useradd --system --no-create-home --shell /sbin/nologin taskapp
install -d /opt/taskapp
install -m 644 /home/ec2-user/release/app.jar /opt/taskapp/app.jar
rm -rf /var/www/taskapp
install -d /var/www/taskapp
cp -r /home/ec2-user/release/dist/. /var/www/taskapp/
chmod -R a+rX /var/www/taskapp
install -m 644 /home/ec2-user/release/nginx.conf /etc/nginx/nginx.conf
install -m 644 /home/ec2-user/release/taskapp.service /etc/systemd/system/taskapp.service
nginx -t
systemctl daemon-reload
systemctl enable taskapp nginx
systemctl restart taskapp nginx
REMOTE

echo "== API の起動を待つ"
for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null --max-time 5 "http://$IP/api/board"; then
    echo "完了: http://$IP"
    exit 0
  fi
  sleep 3
done
echo "API が応答しません。EC2 で sudo journalctl -u taskapp を確認してください" >&2
exit 1
