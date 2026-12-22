# PostgreSQL environment (S1.1)

Isolated PostgreSQL 17 for the POS migration. Does not touch the original
`docker-compose.yml`, the SQLite database, or the volume `nodedr-pos_data`.

| Item | Value |
|---|---|
| Compose project | `nodedr-pos-pg` |
| Container | `nodedr-pos-pg` |
| Volume (new) | `nodedr-pos-pg_pos_pg_data` |
| Host binding | `127.0.0.1:5433` -> container 5432 |

## Start
```
cp docker/postgres/.env.example docker/postgres/.env   # then edit POSTGRES_PASSWORD
docker compose -f docker/postgres/docker-compose.postgres.yml --env-file docker/postgres/.env up -d
docker compose -f docker/postgres/docker-compose.postgres.yml --env-file docker/postgres/.env ps
```

## Connect
`postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@127.0.0.1:5433/<POSTGRES_DB>`

## Stop (data kept)
```
docker compose -f docker/postgres/docker-compose.postgres.yml --env-file docker/postgres/.env stop
```

## Removing data
Destructive and only on purpose: stop the container, then remove the single
volume `nodedr-pos-pg_pos_pg_data`. Never run volume-removing commands against
the original compose file or the `nodedr-pos_data` volume.

## Scope
Environment only. No Prisma schema, application code, migration or backend
connection changes are part of S1.1.
