#!/usr/bin/env bash
# Runs the SQL tests against a scratch Postgres (no Supabase needed).
# Usage: PGHOST=/tmp PGPORT=5433 PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=biofitness_test_$$
psql -q -c "create database $DB"
trap 'psql -q -c "drop database $DB"' EXIT
args=(-d "$DB" -v ON_ERROR_STOP=1 -q -f tests/auth_stub.sql)
for f in migrations/*.sql; do args+=(-f "$f"); done
args+=(-f tests/rls_test.sql -f tests/messaging_test.sql -f tests/client_app_test.sql -f tests/whatsapp_test.sql -f tests/cron_secret_test.sql -f tests/member_profiles_test.sql -f tests/health_declarations_test.sql -f tests/telegram_viber_test.sql -f tests/multi_gym_test.sql -f tests/payments_test.sql -f tests/gym_business_test.sql -f tests/crm_pack_test.sql -f tests/auto_billing_test.sql -f tests/push_test.sql -f tests/milestones_test.sql -f tests/trainer_calendar_test.sql -f tests/trainer_availability_test.sql -f tests/pt_packages_test.sql -f migrations/20261224000000_fnp_gym_link.sql -f migrations/20261224000100_fnp_three_months.sql -f tests/fnp_link_test.sql -f tests/usability_test.sql)
psql "${args[@]}"
