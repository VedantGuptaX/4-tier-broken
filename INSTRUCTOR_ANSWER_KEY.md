# Instructor Answer Key — Do Not Share With Trainees

5 bugs, one per tier plus one cross-cutting orchestration bug, all
intermediate difficulty. Each is a realistic config/environment mistake,
not a logic typo.

---

## Bug 1 — Postgres: env vars don't match what `api` expects

**Location:** `docker-compose.yml`, `db` service `environment:` block

```yaml
POSTGRES_DB: postgresdb
POSTGRES_USER: postgres
POSTGRES_PASSWORD: postgres
```

but `api` is configured to connect with `DB_NAME: tasksdb`, `DB_USER: appuser`,
`DB_PASS: apppass`.

**Symptom:** Once tier 2/3 networking bugs are fixed, the API container logs
will show something like:
```
psycopg2.OperationalError: FATAL: password authentication failed for user "appuser"
```
or `database "tasksdb" does not exist`.

**How trainees should find it:** `docker compose logs api`, then compare the
`environment:` block of `db` vs `api` in `docker-compose.yml`.

**Fix:** Make them match. Easiest: change the `db` environment to:
```yaml
POSTGRES_DB: tasksdb
POSTGRES_USER: appuser
POSTGRES_PASSWORD: apppass
```
Note: if the `pgdata` volume was already created with the old credentials,
changing env vars alone won't retroactively change them — Postgres only
applies `POSTGRES_*` vars on first initialization of an empty data directory.
Trainees need `docker compose down -v` to wipe the volume and force
reinitialization. This is itself a good teaching moment about persistent
volumes.

---

## Bug 2 — Postgres: seed file has the wrong extension, so it never runs

**Location:** `db/init/01_seed.sql.txt`

The official `postgres` image only executes files in
`/docker-entrypoint-initdb.d/` ending in `.sql`, `.sql.gz`, or `.sh`, and
only runs them once, on first initialization of an empty data directory.
A `.sql.txt` file is silently ignored — no error, no log line, nothing.

**Symptom:** The `tasks` table either doesn't exist, or exists but is empty
(`SELECT * FROM tasks` returns nothing), even though the container starts
fine and looks healthy.

**How trainees should find it:**
```bash
docker exec -it broken-db psql -U postgres -d tasksdb -c "\dt"
docker exec -it broken-db psql -U postgres -d tasksdb -c "SELECT * FROM tasks;"
```
will show `relation "tasks" does not exist`, prompting them to check
whether the init script actually ran. `ls db/init/` reveals the extension.

**Fix:** Rename `db/init/01_seed.sql.txt` → `db/init/01_seed.sql`, then
`docker compose down -v && docker compose up --build` to force
reinitialization (init scripts only run against an empty data directory).

---

## Bug 3 — Flask API: connects to `127.0.0.1` instead of the Postgres service name

**Location:** `docker-compose.yml`, `api` service:
```yaml
environment:
  DB_HOST: 127.0.0.1
```
(also defaulted to `127.0.0.1` in `api/app.py` if the env var is absent)

Inside a container, `127.0.0.1`/`localhost` refers to the container itself,
not other containers. Docker Compose gives each service a DNS name equal
to its service name (`db`, `api`, `gateway`, etc.) on the shared network,
and that's what must be used instead.

**Symptom:**
```
psycopg2.OperationalError: connection to server at "127.0.0.1", port 5432 failed: Connection refused
```

**How trainees should find it:** `docker compose logs api` shows the
connection error immediately on startup/first request.

**Fix:** Change `DB_HOST` to `db` (the Compose service name):
```yaml
environment:
  DB_HOST: db
```

**Bonus teaching point:** Also worth having them add a healthcheck +
`depends_on: condition: service_healthy` for `db`, since right now `api`
can start before Postgres is actually ready to accept connections (a race
condition that may intermittently "fix itself" on retry, which is
confusing if they don't understand why).

---

## Bug 4 — Node gateway: listens on 4000, but only port 4001 is published

**Location:**
- `gateway/src/index.js`: `const PORT = process.env.PORT || 4000;`
- `docker-compose.yml`, `gateway.environment.PORT: "4000"`
- `docker-compose.yml`, `gateway.ports: ["4001:4001"]`

The app inside the container listens on 4000. The compose port mapping
publishes container port 4001 to the host — but nothing inside the
container is listening on 4001. The mapping points at a dead end.

**Symptom:** `curl http://localhost:4001/health` from the host hangs or
gets connection refused, even though `docker compose ps` shows the
container as "Up" and `docker compose logs gateway` shows
`Gateway listening on port 4000` (the mismatch is visible right there in
the log line if they read it carefully).

**How trainees should find it:**
```bash
docker compose logs gateway        # shows "listening on port 4000"
docker exec -it broken-gateway sh -c "netstat -tlnp"   # confirms 4000, not 4001
```
then compare against the `ports:` mapping in `docker-compose.yml`.

**Fix:** Either change the port mapping to match the app, or change the
app to match the mapping. Simplest fix — align the compose mapping with
the app's actual port:
```yaml
ports:
  - "4001:4000"
```
(host 4001 → container 4000), or alternatively set `PORT: "4001"` in the
environment and change the mapping to `"4001:4001"`. Either works; the
point is host-mapped-port and container-listening-port must agree on the
**container side** of the colon.

---

## Bug 5 — React frontend: calls the wrong port for the gateway

**Location:** `frontend/src/App.js`
```js
const GATEWAY_URL = process.env.REACT_APP_GATEWAY_URL || "http://localhost:4000";
```

The browser runs on the **host machine**, not inside a container, so it
must use the host-published port for the gateway — port 4001 (per
`docker-compose.yml`), not port 4000 (the gateway's internal container
port). This is a different mistake from Bug 3/4: those were
container-to-container; this is host-browser-to-container, where only the
*published* host port is reachable at all.

**Symptom:** Browser console shows a failed fetch / `ERR_CONNECTION_REFUSED`
to `http://localhost:4000/tasks`. The on-page error message
("Error fetching tasks: ...") also surfaces this if they're reading the UI,
but the real detail is in DevTools → Network tab.

**How trainees should find it:** Open browser DevTools → Network tab,
reload, see the failed request URL, and notice it doesn't match the port
gateway is actually published on (`docker compose ps` shows `0.0.0.0:4001->...`).

**Fix:** Point the frontend at port 4001:
```js
const GATEWAY_URL = process.env.REACT_APP_GATEWAY_URL || "http://localhost:4001";
```
Then rebuild the frontend image (`docker compose up --build frontend`) since
this is a static React build — changing the source requires a rebuild, not
just a restart. This is itself a good moment to discuss: when does a
config change need a rebuild vs just a restart vs nothing?

---

## Fix order that actually works

Because tiers depend on each other, fixes only "prove out" bottom-up:

1. Fix Bug 2 (seed file extension) and Bug 1 (env var match) together —
   both require `docker compose down -v` to take effect, so do them in one pass.
2. Fix Bug 3 (DB_HOST) — now `api` should serve real data:
   `curl http://localhost:5000/api/tasks`
3. Fix Bug 4 (gateway port mapping) — now:
   `curl http://localhost:4001/tasks`
4. Fix Bug 5 (frontend gateway URL) + rebuild frontend — now
   `http://localhost:3000` in a browser should show the task list.

## Full verification

```bash
docker compose down -v
docker compose up --build
docker compose ps                                   # all 4 "Up"
curl http://localhost:5000/api/tasks                 # JSON from Flask
curl http://localhost:4001/tasks                     # same JSON via gateway
# open http://localhost:3000 in a browser — task list renders, no console errors
```
