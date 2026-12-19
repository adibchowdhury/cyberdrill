# Module 58: Containers with Podman and Docker

A container runs an application in an isolated environment that carries its own libraries, while sharing the host's kernel. Containers start in seconds, behave the same on every server, and are now a normal way to deploy software. This module covers what containers are, how to run and build on them with Podman and Docker, and how to keep their data and network ports under control.

## Lesson 1: Containers vs VMs

A container is not a small virtual machine. It is a normal Linux process with restricted views of the system.

{{visual:container-namespaces-cgroups}}

### Key ideas
- A **virtual machine** runs its own kernel on emulated hardware, managed by a hypervisor. A **container** shares the host kernel, so it starts faster and uses less memory, but it is isolated less strongly.
- The kernel provides the isolation. **Namespaces** give a process its own view of process IDs, network, mounts, hostname and users. **Control groups (cgroups)** limit how much CPU, memory and I/O it can use.
- A container is started from an **image**, a read-only package of files and settings. The running copy is the container.
- **Docker** popularised containers and uses a background daemon, `dockerd`. **Podman** is daemonless: each container is a child of the command that started it, and its command line is almost the same as Docker's.
- Containers are meant to be disposable. Anything written inside the container is lost when it is removed, unless it is stored in a volume.
- Containers share the host kernel, so a Linux container needs a Linux kernel. A kernel vulnerability affects every container on the host.

### In practice
- Install one tool. On RHEL family: `sudo dnf install podman`. On Debian and Ubuntu: `sudo apt install podman`. Docker comes from Docker's own repository or the distribution's `docker.io` package.
- See the namespaces and process of a running container from the host:

```bash
podman run -d --name demo docker.io/library/nginx
podman top demo
ps aux | grep nginx
```

### Common mistakes
- Treating a container like a server, logging in to change settings by hand. Change the image and recreate instead.
- Believing containers are as isolated as VMs.
- Storing data inside the container's writable layer.
- Assuming Podman and Docker use the same storage. Images pulled with one are not visible to the other.

### Key terms
- **Container**: an isolated process started from an image.
- **Image**: the read-only template a container is created from.
- **Namespace**: a kernel feature giving a process its own view of a resource.
- **cgroup**: a kernel feature that limits resource use.

## Lesson 2: Running containers

The same handful of commands start, inspect, and remove containers, with `podman` or `docker` as the prefix.

### Key ideas
- `run` creates and starts a container. `-d` runs it in the background, `--name` names it, `-it` gives an interactive terminal, and `--rm` deletes it when it stops.
- `ps` lists running containers, and `ps -a` includes stopped ones.
- `logs` shows what the container wrote to standard output and error, and `exec` runs another command in a running container.
- `stop` asks the main process to finish, with `SIGTERM` and then `SIGKILL` after a timeout. `rm` deletes a stopped container.
- A container ends when its main process ends. A container that exits at once usually has a failing command.
- `--restart` policies (for Docker, such as `--restart unless-stopped`) restart containers after a failure or reboot. With Podman, run the container under systemd instead.
- Podman can generate systemd units, and the preferred way on current releases is a Quadlet file. The older `podman generate systemd` command is deprecated.

### In practice
- Run, inspect, and clean up:

```bash
podman run -d --name web -p 8080:80 docker.io/library/nginx
podman ps
podman logs web
podman exec -it web sh
podman stop web
podman rm web
```

- A throwaway interactive container:

```bash
podman run --rm -it docker.io/library/alpine sh
```

- On Docker, the same commands start with `docker` and need membership of the `docker` group or `sudo`.

### Common mistakes
- Forgetting `-d` and tying up the terminal.
- Running `podman rm` on a running container, which fails.
- Adding a user to the `docker` group without realising it is effectively root access on the host.
- Reusing a name that already exists, which causes a name conflict error.

### Key terms
- **run / exec**: start a new container, or run a command in an existing one.
- **Detached (-d)**: running in the background.
- **Main process**: the process whose exit ends the container.
- **Quadlet**: a systemd-based way to run Podman containers.

## Lesson 3: Images and registries

Images are stored in registries, built in layers and identified by name and tag.

### Key ideas
- An image name looks like `registry/namespace/name:tag`, for example `docker.io/library/nginx:1.27`. If no tag is given, Docker and Podman use `latest`, which can change over time.
- A **registry** stores images. Docker Hub is the public default for Docker. Others include Quay.io and GitHub Container Registry, and companies often run a private one.
- Podman can have several search registries. Use the full name, including the registry, to avoid pulling from an unexpected place.
- Images are made of read-only **layers**. Containers add a thin writable layer on top. Layers are shared between images, which saves disk space.
- A **Containerfile** (Podman) or **Dockerfile** lists the steps to build an image. Podman reads either name; `docker build` looks for a `Dockerfile` unless you pass `-f Containerfile`.
- Pin a version tag, or a digest such as `@sha256:...`, in anything that matters, so a rebuild gets the same image.
- Only pull images from sources you trust. An image can contain anything, including outdated or vulnerable software.

### In practice
- Pull, list and inspect images:

```bash
podman pull docker.io/library/nginx:1.27
podman images
podman image inspect nginx:1.27
```

- A small Containerfile:

```dockerfile
FROM docker.io/library/nginx:1.27
COPY index.html /usr/share/nginx/html/index.html
```

- Build, tag and run it:

```bash
podman build -t intranet:1.0 .
podman run -d --name intranet -p 8080:80 intranet:1.0
```

- Log in to a private registry and upload an image:

```bash
podman login registry.example.com
podman tag intranet:1.0 registry.example.com/web/intranet:1.0
podman push registry.example.com/web/intranet:1.0
```

### Common mistakes
- Using `latest` in production, so the application changes without warning.
- Putting secrets in the image, where they stay in its layers.
- Never removing old images and containers, which fills the disk. Use `podman system prune` carefully.
- Running images of unknown origin as root.

### Key terms
- **Registry**: a server that stores and distributes images.
- **Tag / digest**: a version label, and an exact content hash.
- **Layer**: a read-only part of an image.
- **Containerfile / Dockerfile**: the build instructions for an image.

## Lesson 4: Volumes and ports

Two things connect a container to the world: storage that survives it, and network ports that reach it.

### Key ideas
- A container's own files vanish when the container is removed. A **volume** is storage managed by the engine and kept outside the container. A **bind mount** maps a host directory into the container.
- Volumes are created with `volume create`, or automatically by name with `-v`. Use `-v name:/path` for a volume and `-v /host/path:/path` for a bind mount.
- On SELinux systems such as RHEL, a bind mount needs a label. Add `:Z` (private to this container) or `:z` (shared) to the mount, for example `-v /srv/data:/data:Z`.
- A container has its own network namespace. `-p host:container` **publishes** a container port on the host, such as `-p 8080:80`. Without it, outside machines cannot reach the service.
- Publishing opens a port on the host, so you may also need a firewall rule, for example `firewall-cmd --add-port=8080/tcp --permanent`. Docker adds its own firewall rules, which can make a published port reachable even when you did not expect it.
- Use `-e NAME=value` or `--env-file` to pass settings into the container.
- Containers on the same user-defined network can reach each other by name.

### In practice
- Run a web app with persistent data and a published port:

```bash
podman volume create appdata
podman run -d --name app -p 8080:80 \
  -v appdata:/usr/share/nginx/html:Z \
  -e SITE_ENV=production \
  docker.io/library/nginx:1.27
```

- Check that it works, that the volume persists, and where it is stored:

```bash
curl -I http://localhost:8080
podman volume inspect appdata
podman rm -f app
podman run -d --name app2 -p 8080:80 -v appdata:/usr/share/nginx/html:Z docker.io/library/nginx:1.27
```

### Common mistakes
- Leaving out `:Z` on SELinux, and getting "permission denied" inside the container.
- Publishing a port to all interfaces when it should be local only. Use `-p 127.0.0.1:8080:80`.
- Forgetting the firewall.
- Using an anonymous volume (no name given), which is removed with the container by `podman rm -v`, or losing a volume to a careless `podman volume prune`.

### Key terms
- **Volume**: persistent storage managed by the container engine.
- **Bind mount**: a host path mounted inside a container.
- **Published port (-p)**: a host port forwarded to a container port.
- **:Z / :z**: SELinux relabel options for mounts.

## Lesson 5: Rootless containers

A rootless container runs without root privileges on the host. If the process escapes, it has only the privileges of an ordinary user.

### Key ideas
- Podman runs rootless by default for a normal user. Docker can run in rootless mode too, but its standard install runs the daemon as root.
- Rootless containers use **user namespaces**. Root inside the container (UID 0) is mapped to your own user on the host, and other container users map to a range in `/etc/subuid` and `/etc/subgid`.
- Images and volumes for a rootless user live in that user's home directory, in `~/.local/share/containers`.
- A normal user cannot bind to ports below 1024 by default. Publish a high port such as 8080, or lower the `net.ipv4.ip_unprivileged_port_start` sysctl setting.
- To keep a rootless container running after logout and start it at boot, enable lingering with `loginctl enable-linger <user>` and run it as a systemd user service.
- Reduce risk further: use a non-root `USER` in the image, `--read-only`, `--cap-drop=ALL`, and add back only the capabilities needed.
- Never mount the Docker socket (`/var/run/docker.sock`) into a container. It gives that container control of the host.

### In practice
- Show that root inside the container is not root outside:

```bash
podman run --rm docker.io/library/alpine id
podman unshare cat /proc/self/uid_map
grep "$USER" /etc/subuid
```

- Run a restricted container:

```bash
podman run -d --name safe --read-only --cap-drop=ALL \
  --tmpfs /tmp --tmpfs /var/cache/nginx \
  -p 8080:8080 docker.io/nginxinc/nginx-unprivileged
```

- Keep a rootless service alive after logout:

```bash
loginctl enable-linger "$USER"
```

### Common mistakes
- Running containers as root "to make it work" instead of fixing a permission or port problem.
- Missing `subuid` and `subgid` entries, so rootless setup fails.
- Mixing up the users: containers started with `sudo podman` are separate from the ones started by your own user.
- Forgetting lingering, so the services stop at logout.

### Key terms
- **Rootless**: running containers without root privileges on the host.
- **User namespace**: a mapping between container user IDs and host user IDs.
- **subuid / subgid**: files that define the ID ranges a user may map.
- **Lingering**: keeping a user's services running without a login session.

## Lesson 6: Quadlet: running Podman containers as systemd units

A container started with `podman run` stops when the machine reboots and nobody is there to restart it. Quadlet lets you describe a container in a small unit-style file and have systemd run it like any other service, with ordering, restart policies and logs in the journal.

### Key ideas
- Quadlet is part of Podman (version 4.4 and later). You write a `.container` file, and a systemd generator turns it into a normal `.service` unit when systemd reloads. You never write the generated service yourself.
- Where the file goes decides who runs it. Rootless units for your own user go in `~/.config/containers/systemd/`. System-wide units run as root and go in `/etc/containers/systemd/`.
- A `.container` file has a `[Container]` section with keys such as `Image=`, `PublishPort=`, `Volume=`, `Environment=`, `ReadOnly=true` and `DropCapability=ALL`. The normal `[Unit]` and `[Service]` sections work beside it, so you can add `After=network-online.target` or `Restart=always`.
- Quadlet also reads `.volume`, `.network` and `.kube` files, so volumes and networks can be units that other containers depend on.
- Quadlet replaces the older `podman generate systemd` command, which is deprecated. The advantage is that the file stays readable and Podman keeps the generated unit up to date for you.
- A generated unit cannot be enabled with `systemctl enable`. Put an `[Install]` section with `WantedBy=` in the file instead, and the generator applies it.
- Rootless services stop at logout unless you enable lingering for that user (lesson 5).

### In practice
- Create a rootless web service in `~/.config/containers/systemd/web.container`:

```ini
[Unit]
Description=Demo web server
After=network-online.target

[Container]
Image=docker.io/nginxinc/nginx-unprivileged:stable
PublishPort=127.0.0.1:8080:8080
ReadOnly=true
DropCapability=ALL
Tmpfs=/tmp

[Service]
Restart=always

[Install]
WantedBy=default.target
```

- Load and start it. The service name is the file name with `.service`:

```bash
systemctl --user daemon-reload
systemctl --user start web.service
systemctl --user status web.service
journalctl --user -u web.service -n 20
```

- If the unit does not appear, ask the generator what it produced. The command's location varies by distribution, and on many systems it is:

```bash
/usr/lib/systemd/system-generators/podman-system-generator --user --dryrun
```

- Keep it running without a login session: `loginctl enable-linger "$USER"`.
- For a bind mount on an SELinux system, add the label option: `Volume=/srv/web:/usr/share/nginx/html:ro,Z`.

### Common mistakes
- Forgetting `systemctl --user daemon-reload` after editing the file, so systemd keeps using the old version.
- Running `systemctl enable web.service` and getting an error that the unit is generated. Use the `[Install]` section.
- Using `systemctl` without `--user` for a file in the user's directory, or the other way round.
- Putting the file in the wrong directory or giving it the wrong extension, so no service is generated.
- Starting the same container by hand with `podman run --name web` and then wondering why the unit fails with a name conflict.

### Key terms
- **Quadlet**: the Podman feature that turns unit-style files into systemd services.
- **`.container` file**: the file that describes one container for Quadlet.
- **Generator**: a systemd helper that creates unit files when systemd reloads.
- **Lingering**: keeping a user's services running without a login session.
