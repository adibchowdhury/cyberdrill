# Module 53: Building Images and Compose

Running someone else's image is only the start. A real application needs its own image, built from a recipe you can read and repeat, and it usually needs other containers beside it, such as a database. This module covers writing a Containerfile, how layers and the build cache work, describing a multi-container application in a compose file, how container networking connects the pieces, and how to keep images small and safe.

## Lesson 1: Building an image

An image is built from a text recipe. Podman calls the file a `Containerfile`; Docker calls it a `Dockerfile`. The format is the same. Podman builds from either name; Docker looks only for `Dockerfile` unless you point it at another file with `-f`.

### Key ideas
- The recipe is a list of instructions. `FROM` picks the base image, `COPY` adds files from the build context, `RUN` executes a command during the build, `WORKDIR` sets the working directory, `EXPOSE` documents a port, and `USER` sets which user the container runs as.
- `CMD` sets the default command the container runs, and `ENTRYPOINT` sets the fixed program that `CMD` supplies arguments to. Prefer the exec form (`CMD ["python3", "app.py"]`) so signals reach your program directly.
- `ENV` sets environment variables that persist in the image. `ARG` sets variables that exist only during the build.
- The **build context** is the directory you pass to the build command. Everything in it can be sent to the builder, so a `.containerignore` (or `.dockerignore`) file excludes files such as `.git` and local secrets.
- `EXPOSE` does not publish a port. Publishing is done when the container runs, with `-p`.
- Pin the base image to a specific version tag, such as `python:3.12-slim`, not `latest`, so a rebuild next month gives the same result.

### In practice
- A small Containerfile for a Python web app:

```dockerfile
FROM docker.io/library/python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
USER 1000
EXPOSE 8000
CMD ["python3", "app.py"]
```

- Build and run it from the directory that holds the file:

```bash
podman build -t myapp:1.0 .
podman run -d --name myapp -p 8000:8000 myapp:1.0
```

- Docker uses the same commands with `docker` as the prefix. If the file is not named `Dockerfile`, `docker build` needs `-f Containerfile`.

### Common mistakes
- Using `latest` as the base tag, then being unable to reproduce an old build.
- Copying the whole project, including `.git` and credentials, into the build context.
- Writing `CMD python3 app.py` (shell form) and then finding the container ignores `SIGTERM`.
- Expecting `EXPOSE` to open a port on the host.

### Key terms
- **Containerfile / Dockerfile**: the text recipe for building an image.
- **Build context**: the directory sent to the builder.
- **CMD / ENTRYPOINT**: the default command and the fixed program a container runs.
- **Tag**: a label such as `1.0` that names a version of an image.

## Lesson 2: Layers and caching

Each instruction that changes the filesystem adds a layer. Understanding layers explains why one build takes two seconds and another takes five minutes.

### Key ideas
- An image is a stack of read-only **layers**. A running container adds a thin writable layer on top. Layers are shared between images that use the same base, which saves disk space and download time.
- The builder caches each layer. If an instruction and everything before it are unchanged, the cached layer is reused. The first changed instruction, and every one after it, is rebuilt.
- Order instructions from least to most frequently changed. Install dependencies before copying the application source, as in the example above, so a code edit does not reinstall every package.
- Files deleted in a later layer still take up space in the earlier one. Clean up in the same `RUN` instruction that created the files, for example `apt-get install ... && rm -rf /var/lib/apt/lists/*`.
- A **multi-stage build** uses several `FROM` lines. Build tools live in an early stage, and only the finished program is copied into a small final stage with `COPY --from=build`.
- `podman history` (or `docker history`) lists the layers of an image and their sizes.

### In practice
- Look at the layers and size of an image, and force a rebuild without the cache:

```bash
podman history myapp:1.0
podman images myapp
podman build --no-cache -t myapp:1.1 .
```

- A multi-stage build for a Go program, where the final image holds only the binary:

```dockerfile
FROM docker.io/library/golang:1.23 AS build
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -o /out/server .

FROM docker.io/library/debian:bookworm-slim
COPY --from=build /out/server /usr/local/bin/server
USER 1000
CMD ["server"]
```

### Common mistakes
- Putting `COPY . .` before the dependency install, so every code change reinstalls everything.
- Deleting a large file in a later `RUN` and expecting the image to shrink.
- Leaving compilers and package caches in the final image.
- Using `--no-cache` on every build and losing the speed benefit.

### Key terms
- **Layer**: one read-only filesystem change recorded by a build instruction.
- **Build cache**: stored layers reused when nothing before them has changed.
- **Multi-stage build**: a Containerfile with several `FROM` stages, keeping only the last.

## Lesson 3: Multi-container apps with compose

A real service is rarely one container. Compose describes several containers, and how they connect, in one file.

### Key ideas
- A **compose file** (`compose.yaml`) is a YAML description of **services**, **networks** and **volumes**. One command starts, stops or rebuilds the whole set.
- `docker compose` is built into current Docker. Podman runs the same files with `podman compose`, which hands the work to an installed compose provider, or with the separate `podman-compose` package.
- Each service names an `image`, or a `build` context to build one. It can set `ports`, `environment`, `volumes`, `depends_on` and `restart`.
- `depends_on` controls start order only. A database container can be running long before it accepts connections. Add a `healthcheck` and use `depends_on` with `condition: service_healthy` to wait until it is ready.
- Keep secrets out of the file and out of the image. Use an `.env` file kept out of version control, or secrets support, and read the values at run time.
- Named volumes keep data such as a database's files when the containers are recreated.

### In practice
- A web application with a PostgreSQL database:

```yaml
services:
  web:
    build:
      context: .
      dockerfile: Containerfile
    ports:
      - "8000:8000"
    environment:
      DB_HOST: db
      DB_PASSWORD: ${DB_PASSWORD}
    depends_on:
      db:
        condition: service_healthy
  db:
    image: docker.io/library/postgres:16
    environment:
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - dbdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      retries: 10

volumes:
  dbdata:
```

- Run it, keeping the password in an `.env` file beside it:

```bash
echo 'DB_PASSWORD=change-me-please' > .env
docker compose up -d
docker compose ps
docker compose logs web
docker compose down
```

### Common mistakes
- Writing passwords straight into the compose file and committing it.
- Assuming `depends_on` waits until the database is ready.
- Running `docker compose down -v` and deleting the data volume by accident.
- Editing a running container by hand instead of changing the file and running `up -d` again.

### Key terms
- **Compose file**: the YAML file that defines services, networks and volumes.
- **Service**: one container definition, possibly run as several copies.
- **Healthcheck**: a command that reports whether a container is ready.

## Lesson 4: Container networking

Containers on the same user-defined network find each other by name. Everything else is reached through published ports.

### Key ideas
- Docker creates a default `bridge` network, and Podman has a default network too. Containers on a bridge network get private addresses and reach the outside world through NAT.
- On a **user-defined network**, containers resolve each other by service or container name using built-in DNS. The default Docker bridge does not provide name resolution between containers, which is a reason to define your own.
- Compose creates a network for the project automatically, so `web` can reach the database at the host name `db`.
- **Publishing a port** (`-p 8080:80`, or `ports:` in compose) maps a host port to a container port. Unpublished ports are reachable only from containers on the same network.
- Publish only what users need. A database does not need a published port when only the web container talks to it.
- Rootless Podman cannot bind host ports below 1024 by default, because of the `net.ipv4.ip_unprivileged_port_start` setting.
- Docker adds its own firewall rules for published ports, which can bypass rules written in `ufw`. Check with `iptables` or `nft` before assuming a port is closed.

### In practice
- List networks, then check what is listening and how containers resolve each other:

```bash
docker network ls
docker network inspect myproject_default
docker compose exec web getent hosts db
ss -tlnp | grep -E '8000|5432'
curl -s http://localhost:8000/
```

- Create a network by hand and attach two containers:

```bash
podman network create appnet
podman run -d --name db --network appnet -e POSTGRES_PASSWORD=change-me-please docker.io/library/postgres:16
podman run -d --name web --network appnet -p 8000:8000 myapp:1.0
```

### Common mistakes
- Using `localhost` inside a container to reach another container. Inside a container, `localhost` is itself.
- Publishing the database port to every interface for convenience.
- Relying on container IP addresses, which change when containers are recreated.
- Forgetting that published ports can bypass the host firewall tool.

### Key terms
- **Bridge network**: a private virtual network connecting containers on one host.
- **Published port**: a host port mapped to a container port.
- **Embedded DNS**: the name resolution built into user-defined container networks.

## Lesson 5: Image security

An image is software you ship, so it inherits every flaw of what is inside it. Small, current, non-root images reduce the risk.

### Key ideas
- Start from a small, trusted base, such as an official or vendor-supported image. Fewer packages mean fewer vulnerabilities and a smaller attack surface.
- Do not run as root inside the container. Add a `USER` instruction, and run with `--read-only`, `--cap-drop=ALL` and `--security-opt no-new-privileges` where the application allows.
- Rootless Podman runs the whole container as an ordinary user, so a break-out gains that user's rights and not root's.
- Never put secrets in an image. Anything in `ENV`, `COPY` or a build argument can be read from the image's history, and layers are kept even if a later step deletes the file.
- Scan images for known vulnerabilities with a scanner such as Trivy or Grype, and rebuild regularly to pick up fixed base images.
- Pin versions, and for strict control pin by digest (`image@sha256:...`). Pull images only from registries you trust, and where possible verify signatures with a tool such as `cosign`.
- A container does not patch itself. Updating a package means rebuilding the image and redeploying.

### In practice
- Scan an image, review how it was built, and run it with reduced privileges:

```bash
trivy image myapp:1.0
podman history --no-trunc myapp:1.0
podman run -d --name myapp --read-only --cap-drop=ALL \
  --security-opt no-new-privileges --tmpfs /tmp -p 8000:8000 myapp:1.0
podman inspect myapp --format '{{.HostConfig.ReadonlyRootfs}}'
```

- Check which user a container is running as:

```bash
podman exec myapp id
```

### Common mistakes
- Running the application as root because it is the default.
- Passing a password through `ARG` or `ENV`, then publishing the image.
- Never rebuilding, so months-old base images carry fixed but unpatched flaws.
- Pulling an unknown image from a public registry and running it on a production host.

### Key terms
- **Rootless container**: a container started by an ordinary user, not root.
- **Image scanner**: a tool that compares an image's packages with known vulnerabilities.
- **Digest**: a content hash that identifies exactly one image.
- **Capability**: one slice of root's powers that can be granted or dropped.
