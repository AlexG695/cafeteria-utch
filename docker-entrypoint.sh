#!/bin/sh
set -e

if [ -z "$SPRING_DATASOURCE_URL" ] && [ -z "$PGHOST" ] && [ -n "$DATABASE_URL" ]; then
  stripped="${DATABASE_URL#postgres://}"
  stripped="${stripped#postgresql://}"
  case "$stripped" in
    *@*)
      creds="${stripped%%@*}"
      hostpart="${stripped#*@}"
      export SPRING_DATASOURCE_USERNAME="${SPRING_DATASOURCE_USERNAME:-${creds%%:*}}"
      case "$creds" in
        *:*) export SPRING_DATASOURCE_PASSWORD="${SPRING_DATASOURCE_PASSWORD:-${creds#*:}}" ;;
      esac
      export SPRING_DATASOURCE_URL="jdbc:postgresql://${hostpart}"
      ;;
    *)
      export SPRING_DATASOURCE_URL="jdbc:postgresql://${stripped}"
      ;;
  esac
fi

exec java $JAVA_OPTS -jar /app/app.jar
