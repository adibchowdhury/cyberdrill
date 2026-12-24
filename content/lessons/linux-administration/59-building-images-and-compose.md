# Module 59: Building Images and Compose

Running someone else's image is only the start. A real application needs its own image, built from a recipe you can read and repeat, and it usually needs other containers beside it, such as a database. This module covers writing a Containerfile, how layers and the build cache work, describing a multi-container application in a compose file, how container networking connects the pieces, and how to keep images small and safe. One example runs through all five lessons: a small Python web application called `notes`, which stores its data in a PostgreSQL database.

## Lesson 1: Building an image

Your developers hand you the `notes` application as a folder of source files and say "run it on the server". Running it by hand means installing the right Python version, installing its libraries, copying the files and starting the program. Every one of those steps can differ between your laptop, the test server and production, and that difference is where "it works on my machine" comes from. An **image** fixes this: it is a packaged, read-only filesystem that holds the application and everything it needs, and it runs identically wherever a container engine runs it. This lesson shows how to describe an image in a text recipe, build it, and run it. By the end you can read any Containerfile and write a sensible one for a simple application.

### The recipe: Containerfile and Dockerfile

An image is built from a text file, a list of instructions that the builder carries out in order. Podman calls the file a `Containerfile`, Docker calls it a `Dockerfile`. The syntax is the same, and Podman accepts a file with either name. Docker looks for a file called `Dockerfile` unless you point it at another with `-f`. You will meet both names in real projects, and the examples here work with either.

Here is the recipe for `notes`:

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

Read it as the steps you would otherwise do by hand. `FROM` chooses the **base image**, the starting point: a minimal Debian system with Python 3.12 installed. Every image starts from another one. `WORKDIR` sets the directory where later instructions run, and creates it if it does not exist. `COPY` takes files from your **build context** and puts them in the image. `RUN` executes a command at build time, here installing the libraries listed in `requirements.txt`. `USER 1000` makes the container run as an unprivileged user with that numeric ID, not as root. `EXPOSE` records that the program listens on port 8000. `CMD` is the command the container runs when it starts.

### The build context

When you run a build, you give the builder a directory called the **build context**. Only files inside it can be copied into the image, and the builder may send the whole directory to the build process. That is a risk, because your project folder may also hold a `.git` history, test data, or a file with passwords. A file called `.containerignore` (or `.dockerignore`, which both tools understand) lists paths to leave out, in the same style as `.gitignore`. At a minimum list `.git`, any `.env` file and local build output.

### Building and running

Run these from the directory that holds the recipe:

```bash
podman build -t myapp:1.0 .
podman run -d --name myapp -p 8000:8000 myapp:1.0
```

`podman build` reads the file and runs each instruction. `-t myapp:1.0` gives the finished image a name and a **tag**, a label for one version. The final `.` is the build context: the current directory. Then `podman run -d` starts a container from the image in the background, `--name` names it, and `-p 8000:8000` publishes the port, meaning that connections to port 8000 on the host reach port 8000 in the container. Docker uses the same commands with `docker` as the prefix.

The distinction between `EXPOSE` and `-p` trips up many people. `EXPOSE` is documentation: it tells the next reader which port the program uses, but it does not open anything. Only publishing with `-p` (or `ports:` in a compose file, lesson 3) makes a container reachable from the host.

### CMD, ENTRYPOINT and the form you write them in

Two instructions decide what runs. `CMD` sets the default command, which anyone can replace on the `run` line. `ENTRYPOINT` sets a fixed program, and then `CMD` supplies its default arguments. For an ordinary application, `CMD` alone is enough.

Both can be written in two forms. The **exec form** is a JSON list, `CMD ["python3", "app.py"]`, and starts your program directly. The **shell form**, `CMD python3 app.py`, runs your command inside a shell. That has a consequence you will see when you stop a container: the engine sends a termination signal (`SIGTERM`) to the main process, and in shell form that process is the shell, which may not pass the signal on. The container then ignores the polite stop request and is killed after a timeout. Prefer the exec form. Its one catch is that no shell processes the line, so variables such as `$HOME` are not expanded unless you start a shell yourself.

### Variables, and keeping builds repeatable

`ENV` sets an environment variable that stays in the image and is present in every container. `ARG` sets a variable that exists only while building. Neither is a safe place for a password, a point lesson 5 returns to. Finally, pin the base image to a specific version tag, such as `python:3.12-slim`. The tag `latest` means "whatever is newest today", so a rebuild next month can quietly use a different Python and fail in ways nobody changed. Pinning the version you tested, and changing it on purpose when you upgrade, turns that surprise into a decision you can review.

### In practice

- A developer says the container works for them but not on the server. You compare `podman image inspect` output for the two images and find the server's was built from `latest` months ago.
- A build takes a long time to start and copies hundreds of megabytes. `ls -a` shows a `.git` folder and a data dump in the context. You add a `.containerignore` and the build starts at once.
- The app does not answer on the host. `podman ps` shows the port column empty: the run command had no `-p`.
- Docker rejects `docker build .` because the file is called `Containerfile`. You run `docker build -f Containerfile -t myapp:1.0 .`.

### Common mistakes

- Using `latest` as the base tag, then being unable to reproduce an old build.
- Copying the whole project, including `.git` and credentials, into the build context.
- Writing `CMD python3 app.py` (shell form) and then finding the container ignores `SIGTERM`.
- Expecting `EXPOSE` to open a port on the host.

### Key ideas

- An image is a packaged filesystem built from a text recipe, so the same application runs the same way everywhere.
- `FROM` picks the base, `COPY` and `RUN` add content, `USER` sets who runs it, and `CMD` or `ENTRYPOINT` sets the program.
- The build context is the directory you pass to the build. Keep unwanted files out with a `.containerignore`.
- `EXPOSE` documents a port. Only `-p` publishes it.
- Prefer the exec form of `CMD` so signals reach your program, and pin base image versions.

### Key terms

- **Containerfile / Dockerfile**: the text recipe for building an image.
- **Base image**: the image a recipe starts from with `FROM`.
- **Build context**: the directory sent to the builder.
- **CMD / ENTRYPOINT**: the default command and the fixed program a container runs.
- **Tag**: a label such as `1.0` that names a version of an image.

## Lesson 2: Layers and caching

You change one line in the `notes` source code and rebuild. The first time, the build took five minutes because it downloaded and installed every library. Now, with a one-line change, you expect it to be quick, and with the recipe from lesson 1 it is: two seconds. If the instructions were in a different order, it would again take five minutes. The difference is the way images are stored in layers and the way the builder reuses them, and understanding it lets you write recipes that rebuild fast and produce small images.

### Layers

Each instruction that changes the filesystem, such as `RUN` or `COPY`, records its changes as a **layer**: a read-only set of files stacked on the layers below it. The finished image is the stack. When a container starts, the engine adds one thin writable layer on top, which is where anything the container writes goes, and which disappears when the container is removed. Layers are identified by content, so two images that share a base, for example the same `python:3.12-slim`, store that base once on disk and download it once. That is why pulling a second application that uses the same base is fast.

### How the cache decides what to rebuild

The builder remembers each layer it has built. On the next build it walks the recipe from the top and asks, for each instruction, whether the instruction and everything before it are identical to last time. For a `COPY`, that includes the contents of the files copied. If so, it reuses the stored layer and prints that it did. The first instruction that differs is rebuilt, and then **every instruction after it is rebuilt too**, because their layers sit on top of a changed one.

Now look again at the recipe from lesson 1. `COPY requirements.txt .` and the `pip install` that follows come before `COPY . .`. When you edit `app.py`, the early layers are unchanged and come from the cache, only the final `COPY` and what follows are rebuilt, and the install is skipped. If you had written `COPY . .` first, any change to any file would invalidate that layer, and the dependency install after it would run every time. The rule is to **order instructions from least to most frequently changed**: base image, system packages, dependency files and their install, and only then your own source code.

### Layers never shrink

A layer records only what was added or changed in that step. A file deleted in a later layer is hidden from the finished filesystem but still occupies space in the earlier layer, and it still travels with the image. So this recipe does not make a small image:

```dockerfile
RUN apt-get update && apt-get install -y build-essential
RUN rm -rf /var/lib/apt/lists/*
```

The package lists were written in the first `RUN`, so the second removes them from view without reclaiming space. Clean up in the same instruction that creates the mess:

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends build-essential \
    && rm -rf /var/lib/apt/lists/*
```

The same reasoning is why a secret copied into one layer and deleted in the next is still in the image (lesson 5).

### Multi-stage builds

Compilers and build tools are needed to build a program but not to run it. A **multi-stage build** uses several `FROM` lines in one recipe: an early stage has the tools and produces the program, and the last stage starts from a small base and copies only the finished result. Here is one for a Go program:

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

The first stage, named `build` with `AS`, is large because it contains the Go toolchain. The second stage starts from a small Debian image and uses `COPY --from=build` to take just the compiled file. Only the last stage becomes the image, so the toolchain and source code never ship. `CGO_ENABLED=0` makes Go produce a binary that does not depend on the build image's C libraries, so it runs in the smaller final image. For an interpreted language such as Python the same pattern is used to build packages in one stage and copy the installed result.

### Inspecting and forcing a rebuild

To see how an image is made up, list its layers and their sizes, then its overall size:

```bash
podman history myapp:1.0
podman images myapp
```

`podman history` shows one line per layer with the instruction that created it, which is how you find the step that made the image large. If you suspect the cache is hiding a change, for example a base image that has been updated, build without it:

```bash
podman build --no-cache -t myapp:1.1 .
```

Use this deliberately and occasionally, because it throws away the speed benefit that the ordering of your recipe gives.

### In practice

- Builds of `notes` take five minutes after every small edit. The recipe has `COPY . .` before `pip install`. Moving the dependency lines above it brings rebuilds to seconds.
- An image is 1.4 GB. `podman history` shows a single layer of 1.1 GB from the line that installs compilers, so you move the build into a first stage and ship only the result.
- A base image received a security update but your build prints "Using cache" for every step. You run it with `--no-cache` once to pull a fresh copy of the layers.

### Common mistakes

- Putting `COPY . .` before the dependency install, so every code change reinstalls everything.
- Deleting a large file in a later `RUN` and expecting the image to shrink.
- Leaving compilers and package caches in the final image.
- Using `--no-cache` on every build and losing the speed benefit.

### Key ideas

- An image is a stack of read-only layers, one for each instruction that changes files, and a running container adds a writable layer on top.
- The cache reuses a layer only if the instruction, its inputs and everything above it are unchanged. The first change rebuilds all later steps.
- Put rarely changing steps first and your own source last.
- A deletion in a later layer does not reclaim space, so clean up in the same `RUN`.
- A multi-stage build keeps build tools out of the final image.

### Key terms

- **Layer**: one read-only filesystem change recorded by a build instruction.
- **Build cache**: stored layers reused when nothing before them has changed.
- **Multi-stage build**: a Containerfile with several `FROM` stages, keeping only the last.

## Lesson 3: Multi-container apps with compose

The `notes` application is useless without its database, and starting two containers with long `run` commands, each needing the right network, volume and password, is error-prone. If a colleague must repeat it, they will make a different mistake. A **compose file** solves this by describing the whole application in one YAML file that you keep in version control beside the code. One command then creates everything. This lesson shows how to read and write one, and the two classic traps: start order and secrets.

### What a compose file contains

A compose file, normally `compose.yaml`, has three main sections. `services` lists the containers that make up the application, and each service is the definition of one container (which can be run as several copies). `volumes` declares named storage that outlives containers. `networks` declares private networks, though compose makes a default one for the project if you do not.

Each service names an `image` to pull, or a `build` section to build one from a Containerfile. Around that it can set `ports` to publish, `environment` variables, `volumes` to attach, `restart` behaviour and `depends_on`. Here is `notes` with its PostgreSQL database:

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

The `web` service is built from the Containerfile in the current directory and publishes port 8000. The `db` service uses the official PostgreSQL image. The line `dbdata:/var/lib/postgresql/data` attaches the named volume `dbdata` where PostgreSQL keeps its files. The container itself is disposable, so you can remove and recreate it, and the data survives in the volume.

### Start order is not readiness

`depends_on` tells compose to start `db` before `web`. That is only about start order: a database container can be "running" for several seconds while PostgreSQL is still initialising and refusing connections, and a web application that connects immediately fails. The fix is in the file above. The `healthcheck` on `db` runs `pg_isready` every five seconds and marks the container healthy when the database answers. The `condition: service_healthy` in `web`'s `depends_on` then makes compose wait for that. Without both pieces, the application may work on a fast machine and fail on a slow one, which is a miserable kind of bug.

### Keeping the password out of the file

Passwords written into `compose.yaml` get committed into Git, and from there into everyone's clone. The file above uses `${DB_PASSWORD}` instead. Compose replaces it with a value from the shell environment or from a file named `.env` in the same directory. Keep the `.env` file out of version control by listing it in `.gitignore`. Compose also supports a `secrets` feature, which delivers values as files inside the container and is the better choice for anything serious. Either way, the rule is that the file in Git describes the structure, and the values come from somewhere else. This also lets the same compose file serve development, test and production with a different `.env` on each machine, so nobody edits the file for each environment and nobody accidentally ships the development password.

### Running it

Docker has compose built in as `docker compose`. Podman provides `podman compose`, which does not implement compose itself but passes the command to an installed compose provider such as `docker-compose` or `podman-compose`, so one of them must be installed. The files and commands are otherwise the same. Create the password file and run:

```bash
echo 'DB_PASSWORD=change-me-please' > .env
docker compose up -d
docker compose ps
docker compose logs web
docker compose down
```

`up -d` creates the network, volumes and containers, builds the image if needed, and starts them in the background. `ps` shows each service and its state, including health. `logs web` prints the output of one service, which is the first place to look when it will not start. `down` stops and removes the containers and the network, but leaves named volumes alone.

One habit belongs here: after you change the Containerfile or the application code, run `docker compose up -d --build` so the image is rebuilt. Compose reuses an image that already exists, so without `--build` a fix can appear to have no effect because the old image is still the one running. Check with `docker compose images` which image each service uses.

That last point deserves care. `docker compose down -v` also deletes the volumes, and with them the database. Treat `-v` like `rm -rf`. Keep database backups too, because a volume protects data from container recreation but not from deletion or disk failure. And when you want to change something, edit the compose file and run `up -d` again. Compose compares the file with what is running and recreates only the services that changed. Changes made by hand inside a running container are lost the next time it is recreated.

### In practice

- `web` crashes at start with "connection refused" and then works when restarted. The file had `depends_on: [db]` with no health check, so you add the `healthcheck` and the `condition`.
- A security review finds `POSTGRES_PASSWORD: secret123` in the repository. You switch to `${DB_PASSWORD}`, add `.env` to `.gitignore`, and change the password because it was exposed.
- A teammate tidies up with `docker compose down -v` and wipes the development database. You decide that restoring from a backup is part of the team's onboarding notes.

### Common mistakes

- Writing passwords straight into the compose file and committing it.
- Assuming `depends_on` waits until the database is ready.
- Running `docker compose down -v` and deleting the data volume by accident.
- Editing a running container by hand instead of changing the file and running `up -d` again.

### Key ideas

- A compose file describes an application's services, volumes and networks in one YAML file, and one command starts them all.
- `build` makes an image from a Containerfile, and `image` pulls one.
- `depends_on` only orders the start. A `healthcheck` with `condition: service_healthy` waits for readiness.
- Keep secrets out of the file, and use a `.env` file outside version control or the secrets feature.
- Named volumes keep data when containers are recreated, and `down -v` deletes them.

### Key terms

- **Compose file**: the YAML file that defines services, networks and volumes.
- **Service**: one container definition, possibly run as several copies.
- **Healthcheck**: a command that reports whether a container is ready.
- **Named volume**: storage managed by the engine that outlives any one container.

## Lesson 4: Container networking

In the `notes` application the web container must reach the database, and users must reach the web container, but nobody outside should reach the database. That is a networking question, and it has a short answer once you know three things: how containers get addresses, how they find each other, and what publishing a port really does. The same knowledge explains most "I can't connect" problems with containers.

### Private networks on one host

Each container engine creates a virtual network on the host called a **bridge network**. Containers attached to it get private addresses, for example in the `10.88.0.0/16` range on Podman's default network or `172.17.0.0/16` on Docker's default, and can talk to each other. To reach the internet they go out through the host, which rewrites the source address with NAT (network address translation), the same way your home router shares one public address. From outside the host, the private addresses cannot be reached at all. That is the baseline: containers are isolated, and connectivity is something you add deliberately. Because every project can get its own network, two unrelated applications on the same host cannot reach each other's databases unless you attach them to a shared network on purpose, which is a cheap and useful form of separation.

### How containers find each other

Addresses of containers change every time they are recreated, so you should never put one into a configuration file. Names do not change. On a **user-defined network**, the engine runs a small built-in DNS server, so a container can reach another by its service or container name. Docker's default bridge network does not do this: containers there can reach each other only by IP address, unless you use the legacy `--link` option. Docker's documentation says user-defined bridge networks are superior to the default one and recommends them.

Compose makes this easy because it creates a user-defined network for the project. In the file from lesson 3, the `web` container reaches the database at the host name `db`, which is why the setting `DB_HOST: db` works and no IP address appears anywhere. A related trap: inside a container, `localhost` means the container itself. A web application configured to find its database at `localhost` looks inside its own container and finds nothing. The same applies in reverse: to reach a service running on the host from inside a container you need the host's address or a special name your engine provides, not `localhost`.

### What publishing a port does

A container's port is reachable only by other containers on the same network until you **publish** it. `-p 8080:80` on the command line, or `ports: ["8080:80"]` in compose, maps port 8080 on the host to port 80 in the container, so a browser using the host's address reaches the container. Publish only what users need. In `notes`, only `web` has a `ports:` entry. The database has none, so only containers on the project's network can talk to it. If someone adds `ports: ["5432:5432"]` for convenience, PostgreSQL is suddenly listening on every interface of the host. If you must publish a port for local work, bind it to the loopback address: `127.0.0.1:5432:5432`.

Two host-level details matter. Rootless Podman cannot bind host ports below 1024 by default, because ordinary users cannot on Linux; publish a high port such as 8080, or change the `net.ipv4.ip_unprivileged_port_start` setting if you accept the consequences. And Docker adds its own firewall rules for published ports. Docker's documentation states that traffic to a published port is diverted before it reaches ufw's rules, so a `ufw deny` for that port does not block it. Inspect the real rules with `iptables -L` or `nft list ruleset` before you assume a port is closed, and publish on `127.0.0.1` or use a separate network when you need to hide a service.

### Looking at the network

When something cannot connect, check from the inside outwards:

```bash
docker network ls
docker network inspect myproject_default
docker compose exec web getent hosts db
ss -tlnp | grep -E '8000|5432'
curl -s http://localhost:8000/
```

`network ls` shows the networks, and `network inspect` lists the containers attached to one with their addresses. `compose exec web getent hosts db` runs a command inside the `web` container to prove that the name `db` resolves from where the application actually runs. `ss -tlnp` on the host shows which ports are listening, and `curl` tests the published port from outside the container.

To build the same layout without compose, create the network yourself and attach containers to it:

```bash
podman network create appnet
podman run -d --name db --network appnet -e POSTGRES_PASSWORD=change-me-please docker.io/library/postgres:16
podman run -d --name web --network appnet -p 8000:8000 myapp:1.0
```

Here `web` can reach `db` by name, and only `web` is published to the host.

### In practice

- `web` logs "could not connect to server at localhost". The setting was `DB_HOST: localhost`, so you change it to `db`.
- A security scan finds PostgreSQL open to the internet. The compose file published `5432`. You remove the `ports:` entry. The web container still works because it uses the project network.
- You run `ufw deny 8000` and the page is still reachable. This is the Docker firewall behaviour, so you change the published address to `127.0.0.1:8000` behind a reverse proxy.

### Common mistakes

- Using `localhost` inside a container to reach another container. Inside a container, `localhost` is itself.
- Publishing the database port to every interface for convenience.
- Relying on container IP addresses, which change when containers are recreated.
- Forgetting that published ports can bypass the host firewall tool.

### Key ideas

- Containers on a bridge network have private addresses and reach the outside through NAT.
- On a user-defined network (and in compose) containers resolve each other by name. Docker's default bridge does not offer this.
- A published port maps a host port to a container port. Unpublished ports are reachable only from the same network.
- Publish only what users need, and bind to `127.0.0.1` for local-only access.
- Check Docker's real firewall rules instead of assuming ufw blocks a published port.

### Key terms

- **Bridge network**: a private virtual network connecting containers on one host.
- **Published port**: a host port mapped to a container port.
- **Embedded DNS**: the name resolution built into user-defined container networks.
- **NAT**: rewriting addresses so private containers can share the host's address.

## Lesson 5: Image security

An image is software you ship. Everything inside it, including the base operating system's packages, your libraries and any mistakes in the recipe, goes into production with it. The `notes` image you built is only as safe as the weakest of those parts. The good news is that a few habits remove most of the risk: start small, run without root, never put secrets in, scan, and rebuild on a schedule.

### Start small and trusted

Every package in an image is something that can have a vulnerability, and something an attacker can use after getting in. A small base such as a `slim` variant or a minimal distribution image carries far fewer packages than a full operating system, so there is less to patch and less to abuse. Use images from sources you trust, such as the official library images or your distribution vendor, and be wary of an unknown image from a public registry, which can contain anything.

### Do not run as root

By default the process in a container runs as root, and root inside a container is more dangerous than it looks, because a flaw in the container runtime could carry that power to the host. Add a `USER` instruction, as the examples do, so the application runs as an ordinary user. You can reduce its powers further when you run it. `--read-only` makes the container's filesystem read-only, and `--tmpfs /tmp` gives it a writable temporary area. `--cap-drop=ALL` removes every Linux **capability**, the slices that make up root's powers, and `--security-opt no-new-privileges` stops a program from gaining more privileges than it started with. Start with all of them and add back only what a failing application needs, such as a capability to bind a low port.

**Rootless Podman** goes a step further. The whole container engine runs as an ordinary user, so even a successful break-out leaves an attacker with that user's rights, not root's.

### Secrets never belong in an image

An image keeps its history, and anyone who can pull it can read that history. A value set with `ENV` is stored in the image's configuration. A build argument passed with `ARG` is recorded in the history. A file added with `COPY` and removed in the next step is still in the earlier layer (lesson 2). So a password, key or token placed in a recipe is effectively published with the image. Pass secrets when the container runs, through the compose `secrets` feature, environment variables supplied at run time or a secrets manager. If one has ever been in an image, treat it as exposed and change it.

### Scan, pin and rebuild

A **scanner** such as Trivy or Grype compares the packages in an image with databases of known vulnerabilities and lists the matches with their severity. Scan in your build pipeline and before deployment:

```bash
trivy image myapp:1.0
podman history --no-trunc myapp:1.0
```

The second command prints each instruction in full, which is a quick way to check that nothing sensitive went into a layer. Scanning only finds known problems in what you shipped, so it must be paired with a way to fix them. Expect some findings that no fix exists for yet, or that concern code your application never runs, so triage by severity and by whether the vulnerable component is reachable, and record decisions to accept a finding instead of ignoring the report. A container does not patch itself: its packages are frozen at the moment of the build. The fix for a vulnerable package is to rebuild the image, which pulls a fixed base, and redeploy it. Rebuild regularly, for example weekly, even if your own code has not changed.

For strict control, pin the base by **digest**, a hash such as `image@sha256:...` that identifies exactly one image. A tag can be moved to point at a new image, whereas a digest cannot. Where your registry and tooling support it, verify signatures with a tool such as `cosign`, so that you run only images your team has signed.

### Check what you built

Run the hardened container and confirm each setting took effect:

```bash
podman run -d --name myapp --read-only --cap-drop=ALL \
  --security-opt no-new-privileges --tmpfs /tmp -p 8000:8000 myapp:1.0
podman inspect myapp --format '{{.HostConfig.ReadonlyRootfs}}'
podman exec myapp id
```

The `inspect` line prints `true` when the filesystem is read-only, and `id` shows the user inside the container, which should be the numeric user from the recipe and not `uid=0(root)`. If the application fails to start in this mode, read its error: it will usually name a path it cannot write to (give it a volume or tmpfs) or a privilege it needs. Fix exactly that one thing and keep the other restrictions, because the aim is the smallest set of permissions that works, not a return to the defaults. Doing this once for each application, and writing the working options into its compose file, means the hardened settings are applied on every deployment instead of depending on someone remembering them.

### In practice

- A scan of `notes` reports a critical flaw in an OpenSSL package from the base image. A fixed base image exists, so you rebuild and redeploy, and the next scan is clean.
- Reviewing `podman history --no-trunc` shows `ENV API_KEY=...` in an old image. You rotate the key and move it to a runtime secret.
- A new service is proposed from an image with no maintainer information. You ask the team to build it from an official base instead of running it unreviewed on a production host.

### Common mistakes

- Running the application as root because it is the default.
- Passing a password through `ARG` or `ENV`, then publishing the image.
- Never rebuilding, so months-old base images carry fixed but unpatched flaws.
- Pulling an unknown image from a public registry and running it on a production host.

### Key ideas

- Small, trusted base images have fewer packages to patch and abuse.
- Run as a non-root user and drop what you do not need: read-only filesystem, no capabilities, no new privileges. Rootless Podman limits a break-out to an ordinary user.
- Secrets in `ENV`, `ARG` or any layer are readable from the image, so supply them at run time.
- Scanners find known flaws, and the fix is to rebuild and redeploy, because containers do not patch themselves.
- Pin versions or digests, pull from trusted registries and verify signatures where possible.

### Key terms

- **Rootless container**: a container started by an ordinary user, not root.
- **Image scanner**: a tool that compares an image's packages with known vulnerabilities.
- **Digest**: a content hash that identifies exactly one image.
- **Capability**: one slice of root's powers that can be granted or dropped.
