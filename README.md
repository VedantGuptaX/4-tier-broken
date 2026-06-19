<<<<<<< HEAD
# Tasks App — 4-Tier Docker Stack

A small task-tracking app across 4 tiers:

```
React (frontend, :3000)
   │
   ▼
Node/Express (gateway, :4001)
   │
   ▼
Flask (api, :5000)
   │
   ▼
Postgres (db, :5432)
```

## Your job

Run the stack and get a working app: open `http://localhost:3000` and see
a list of tasks loaded from the database, with no errors in the browser
console or container logs.

```bash
docker compose up --build
```

It will **not** work on the first try. That's the point. There are bugs
spread across every tier — some in application code, some in Dockerfiles,
some in `docker-compose.yml` itself. None of them are typos in business
logic; they're all the kind of configuration/environment mistakes that
happen constantly when containerizing real services.

## Rules of engagement

- Don't just diff against a "working" version — there isn't one provided.
  Debug it the way you'd debug a real broken deployment at work.
- Use `docker compose logs <service>`, `docker compose ps`, `docker exec -it <container> sh`,
  and your browser's Network/Console tabs as your primary tools.
- Fix one issue at a time, rebuild/restart, and re-test. Don't try to fix
  everything at once from reading the code — confirm each fix actually
  changes the symptom.
- It's fine (encouraged) to add a healthcheck, fix a Dockerfile, or change
  docker-compose.yml. You're not limited to one file per bug.

## Suggested debugging order

Work tier by tier, starting from the bottom (db) and moving up, since
upper tiers can't succeed until lower tiers do:

1. **db** — does Postgres start cleanly? Did the seed data actually load?
   How would you check what tables/rows exist inside the running container?
2. **api** — does Flask connect to the database? What does "connection
   refused" vs "database does not exist" vs "password authentication
   failed" each tell you?
3. **gateway** — does the gateway respond on the port you'd expect from
   the host? Is the port it's listening on *inside* the container the same
   as the port mapped *outside*? Does it reach the api tier successfully?
4. **frontend** — open browser devtools. What URL is the app actually
   calling? Does that match where the gateway is actually reachable from
   your host machine (not from inside another container)?

## Useful commands

```bash
# See status of all services
docker compose ps

# Tail logs for one service
docker compose logs -f api

# Get a shell inside a running container
docker exec -it broken-api sh

# Check what's actually listening inside a container
docker exec -it broken-gateway sh -c "netstat -tlnp || ss -tlnp"

# Connect to Postgres directly to inspect it
docker exec -it broken-db psql -U postgres

# Rebuild a single service after a code change
docker compose up --build api

# Nuke everything including volumes (forces seed data to reload)
docker compose down -v
```

## When you think it's fixed

Confirm all of these:
- `docker compose ps` shows all 4 containers as `Up` / healthy
- `curl http://localhost:5000/api/tasks` returns JSON directly from the API
- `curl http://localhost:4001/tasks` returns the same JSON via the gateway
- `http://localhost:3000` in a browser shows the task list with no console errors
=======
# 4-tier-broken
>>>>>>> 995349b3948078fe99cc921bd481f20d7ed09994
