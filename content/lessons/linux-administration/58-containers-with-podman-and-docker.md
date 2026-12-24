# Module 58: Containers with Podman and Docker

A container runs an application in an isolated environment that carries its own libraries, while sharing the host's kernel. Containers start in seconds, behave the same on every server, and are now a normal way to deploy software. This module covers what containers are, how to run and build on them with Podman and Docker, and how to keep their data and network ports under control.

## Lesson 1: Containers vs VMs

Imagine you must run two applications on one server. The first needs an old version of a library, and the second needs the newest. Installed side by side, they fight over the same files. You could give each its own virtual machine, but a virtual machine boots a whole operating system, takes minutes to start and reserves gigabytes of memory before the application does any work. Containers are the lighter answer. By the end of this lesson you should be able to explain what a container really is, how it differs from a virtual machine, which kernel features create the isolation, and what the difference means for security.

### A container is a process with a restricted view

A container is not a small virtual machine. It is a normal Linux process, started like any other, that has been given a restricted view of the system. The process sees its own file system, its own list of processes and its own network, and it believes it is alone on the machine. In reality it is one process among many on the host, and you can see it in `ps` output on the host like any other.

This is the key contrast with a **virtual machine**. A virtual machine runs its own complete kernel on emulated hardware, managed by a program called a hypervisor. That gives strong separation, but each VM carries the cost of a whole operating system. A **container** shares the host's kernel, so it starts in a fraction of a second and uses only the memory the application itself needs. The price is that the isolation is thinner, because the kernel is shared.

| | Virtual machine | Container |
| --- | --- | --- |
| Kernel | Its own | Shared with the host |
| Start time | Tens of seconds to minutes | Usually under a second |
| Overhead | A full operating system | Only the application and its libraries |
| Isolation | Strong, at hardware level | Weaker, enforced by the kernel |

### How the kernel creates the isolation

Two kernel features do the work. **Namespaces** give a process its own view of a resource. There is a namespace for process IDs (so the container's first process is PID 1 inside it), one for the network (so it has its own interfaces and ports), one for mounts (its own file system tree), one for the hostname and one for users. A process inside a container cannot see processes or interfaces that belong to other namespaces.

Namespaces control what a process can see. **Control groups**, called **cgroups**, control how much it can use. A cgroup can cap the CPU time, the memory and the disk I/O of a group of processes, so that one runaway container cannot starve its neighbours. Follow the diagram below to see how both fit around a single application process: the namespaces form the walls it can see, and the cgroup is the budget it must stay within.

{{visual:container-namespaces-cgroups}}

### Images and containers

A container is started from an **image**, a read-only package that holds the application's files, its libraries and some settings, such as the command to run. The image is the template, and the running copy is the container. You can start many containers from one image, and each gets its own thin writable layer on top, which is why they do not interfere with each other.

Containers are meant to be disposable. Anything the application writes into its own file system is lost when the container is removed. Anything worth keeping must be stored in a volume, which lesson 4 covers. This disposability is a feature: to change a container, you change the image and replace it, rather than logging in to repair it.

### Docker and Podman

**Docker** made containers popular. It works through a background service, the daemon `dockerd`, which runs as root; the `docker` command is a client that asks the daemon to do the work. **Podman** takes a different approach. It is **daemonless**: each container is a child of the command that started it, and no central root service sits in the middle. Its command line is deliberately almost identical to Docker's, so most `docker` commands work if you replace the name with `podman`. This module uses Podman, and notes where Docker differs.

### What shared kernel means for security

Because containers share the kernel, they inherit its weaknesses. A flaw in the Linux kernel that lets a process escape its restrictions affects every container on that host, which is not true of separate VMs. A Linux container also needs a Linux kernel, so it cannot run directly on another kind of operating system. For most workloads the isolation is good enough, but you should not treat a container as a security boundary against a determined attacker. Later lessons show how to reduce the risk with rootless containers and dropped privileges.

### In practice

Install one tool. On the RHEL family, use `sudo dnf install podman`. On Debian and Ubuntu, use `sudo apt install podman`. Docker comes from Docker's own repository or the distribution's `docker.io` package.

See the container as an ordinary process from the host:

```bash
podman run -d --name demo docker.io/library/nginx
podman top demo
ps aux | grep nginx
```

`podman run -d` starts an nginx container in the background and names it `demo`. `podman top` lists the processes running inside it. The `ps` command on the host shows the same nginx processes, which proves that the container is not a separate machine.

### Common mistakes

- Treating a container like a server, logging in to change settings by hand. Change the image and recreate instead.
- Believing containers are as isolated as VMs.
- Storing data inside the container's writable layer.
- Assuming Podman and Docker use the same storage. Images pulled with one are not visible to the other.

### Key ideas

- A virtual machine runs its own kernel; a container shares the host kernel, so it is lighter and less isolated.
- Namespaces control what a process can see, and cgroups control how much it can use.
- A container is started from an image; the image is the read-only template.
- Docker uses a root daemon, while Podman is daemonless with a nearly identical command line.
- Containers are disposable, so data belongs in volumes, and a kernel flaw affects every container on the host.

### Key terms

- **Container**: an isolated process started from an image.
- **Image**: the read-only template a container is created from.
- **Namespace**: a kernel feature giving a process its own view of a resource.
- **cgroup**: a kernel feature that limits resource use.

## Lesson 2: Running containers

Knowing what a container is does not yet let you use one. Day to day, you will start containers, check whether they are healthy, read what they said, step inside to investigate, and remove them when finished. A handful of commands cover all of that, and they are the same for `podman` and `docker`. By the end of this lesson you should be able to run a container in the background, inspect it, get a shell in it, stop and remove it, and make it survive a reboot.

### Starting a container

The command that creates and starts a container is `run`. In its simplest form you give it an image name, and it runs the command the image defines. A few options change how. `-d` (detached) runs the container in the background, so your terminal is free. `--name` gives it a name you can use later, instead of the random one the engine picks. `-it` attaches an interactive terminal, which you need for a shell. `--rm` deletes the container automatically when it stops, which suits one-off jobs.

A container lives exactly as long as its **main process**, the command the image starts. When that process exits, the container stops. This explains a common puzzle. If you start a container and it exits immediately, its main process failed or finished at once, often because the command was wrong, a configuration file was missing, or the image was built to run a short task and not a server. A plain operating system image such as Alpine with no command has nothing to keep it running, so it exits straight away unless you gave it a shell with `-it`.

Notice that the main process decides everything. If you start a container with `-d` and a shell as its command, the shell has no terminal to read from and exits at once, so the container stops. If you start nginx, which stays in the foreground serving requests, the container keeps running. This is why images for servers are built to run their service in the foreground and not as a background daemon: the container manager watches the main process, and when it goes away, the container is finished.

### Looking at what is running

`ps` lists the running containers, and `ps -a` also shows stopped ones, with the reason they stopped. When something is wrong, `logs` is the first place to look. It shows whatever the main process wrote to standard output and standard error, which is where containerised applications are expected to write their logs. To investigate from the inside, `exec` runs another command in a container that is already running. `podman exec -it web sh` opens a shell in the container called `web`, so you can look at its files and test its network.

Use `exec` to look around and to run tools, but remember lesson 1: changes you make inside a running container are lost when it is replaced, so do not rely on them.

### Stopping and removing

`stop` asks the container's main process to finish by sending `SIGTERM`, the polite signal that lets a program close files and finish requests. If the process has not exited after a timeout (ten seconds by default), the engine sends `SIGKILL`, which ends it immediately. `rm` then deletes a stopped container. Running `rm` on a container that is still running fails; stop it first, or add `-f` to force the removal.

A stopped container still exists and still uses a little disk, and its name stays reserved. That is why starting a second container with a name you used before fails with a name conflict until you remove the old one.

Here is a short troubleshooting story that ties these commands together. A colleague says the web container "keeps dying". You run `podman ps -a` and see that `web` exited two minutes ago with a non-zero code. You run `podman logs web` and read the last lines, which say that nginx could not open a configuration file. Now you know the main process failed at startup because of a missing file, not because of the container engine. You fix the image or the mounted file, remove the old container with `podman rm web`, and run it again. Reading the state, then the logs, then acting is the habit to build.

### Surviving a reboot

By default a container does not come back after a failure or a reboot. Docker has restart policies for this, such as `--restart unless-stopped`, which tells the daemon to restart the container whenever it stops, unless you stopped it yourself. Podman has no daemon to do this, so the recommended approach is to let systemd run the container as a service. On current releases the preferred way to describe that is a Quadlet file, which lesson 6 covers. The older `podman generate systemd` command still exists but is deprecated.

### In practice

Run, inspect and clean up a web server:

```bash
podman run -d --name web -p 8080:80 docker.io/library/nginx
podman ps
podman logs web
podman exec -it web sh
podman stop web
podman rm web
```

The first command starts nginx in the background, named `web`, and makes it reachable on port 8080 of the host (lesson 4 explains `-p`). `podman ps` confirms it is running, and `podman logs web` shows nginx's startup messages and each request it served. `podman exec -it web sh` opens a shell inside it, which you leave with `exit`. The last two commands stop the container and delete it.

A throwaway interactive container, removed as soon as you leave:

```bash
podman run --rm -it docker.io/library/alpine sh
```

On Docker the same commands begin with `docker`, and your user needs membership of the `docker` group or `sudo`.

### Common mistakes

- Forgetting `-d` and tying up the terminal.
- Running `podman rm` on a running container, which fails.
- Adding a user to the `docker` group without realising it is effectively root access on the host.
- Reusing a name that already exists, which causes a name conflict error.

### Key ideas

- `run` creates and starts a container; `-d`, `--name`, `-it` and `--rm` change how.
- A container lasts as long as its main process, so a container that exits at once usually has a failing command.
- `ps`, `logs` and `exec` show state, output and the inside of a container.
- `stop` sends `SIGTERM` and then `SIGKILL`; `rm` deletes a stopped container.
- Restart after reboot uses Docker restart policies, or systemd (Quadlet) with Podman.

### Key terms

- **run / exec**: start a new container, or run a command in an existing one.
- **Detached (-d)**: running in the background.
- **Main process**: the process whose exit ends the container.
- **Quadlet**: a systemd-based way to run Podman containers.

## Lesson 3: Images and registries

Every `run` command names an image, and that image has to come from somewhere. Where it comes from, how it was built and which version you get all matter for reliability and security. If you run `nginx` today and again next month and silently receive different software, an application that worked can break with no change on your side. This lesson explains how images are named, where they are stored, how they are built, and how to make a build repeatable. By the end you should be able to read an image name, pull and inspect an image, write a simple Containerfile and push an image to a private registry.

### Reading an image name

An image name has up to four parts: `registry/namespace/name:tag`. In `docker.io/library/nginx:1.27`, the registry is `docker.io` (Docker Hub), the namespace is `library` (the area for official images), the name is `nginx` and the tag is `1.27`. The tag is a label for a version. If you give no tag, Docker and Podman use `latest`, which is only a default name, not a promise of the newest or the best. Whoever maintains the image moves `latest` whenever they like, so what you receive can change over time.

A **registry** is a server that stores and distributes images. Docker Hub is the public default for Docker. Others include Quay.io and GitHub Container Registry, and companies often run a private one for their own images. Podman can be configured with several search registries, so a short name such as `nginx` may be looked up in more than one place. Write the full name, including the registry, so that you know where the image came from.

### Layers

An image is not one large file. It is a stack of read-only **layers**, each recording the files added or changed by one build step. A container adds a thin writable layer on top. Layers are shared: if ten images start from the same base, the base layers are stored once on disk and downloaded once. This also explains why pulling an updated image is usually quick, because only the changed layers are fetched.

You can see the layers for yourself with `podman history`, which lists each step that made the image, its size and the command that created it. A layer that adds a large file you later deleted still counts toward the image size, because deleting in a later layer only hides the file. This is why build files are written to install and clean up in the same step.

### Building your own image

A **Containerfile** (the Podman name) or **Dockerfile** (the Docker name) is a text file that lists the build steps. Podman reads either file name. `docker build` looks for a `Dockerfile` unless you pass `-f Containerfile`. The simplest file has two lines. `FROM` names the base image to start with, and `COPY` adds files from your directory. Each instruction creates a layer. Running `build -t name:tag .` reads the file in the current directory and produces a tagged image.

Once built, you can run the image locally, or share it. To share, you log in to a registry with `login`, give the image a name that includes the registry with `tag`, and upload it with `push`. Other machines can then `pull` it by that name.

To see the difference in practice, imagine a team that builds its application image from `FROM nginx` with no tag. It works for months. One day the maintainers publish a new major version of the base image that changes the default configuration directory, and the next build produces an image that serves nothing, although nobody changed the Containerfile. With `FROM docker.io/library/nginx:1.27`, the build is the same every time, and moving to a newer version becomes a deliberate change that you test first. For the strongest guarantee, `podman image inspect` shows the digest of an image you have tested, and you can write that digest in the `FROM` line.

Layers also affect build speed. When you rebuild, the engine reuses every unchanged layer from its cache up to the first step that changed. Put the instructions that rarely change, such as installing packages, near the top, and the ones that change often, such as copying your own source files, near the bottom, so most rebuilds finish in seconds.

### Making builds repeatable and safe

Two habits matter in anything that is not a throwaway test. First, pin versions. Use a specific tag such as `1.27`, or, for exact repeatability, a **digest**, which is a hash of the image's content written like `@sha256:...`. A digest can never point to different content, whereas a tag can be moved. Second, only pull images from sources you trust. An image can contain anything, including outdated or vulnerable software, so prefer official images and your own registry, and never put secrets in an image: they stay in its layers even if a later step deletes the file.

### In practice

Pull, list and inspect images:

```bash
podman pull docker.io/library/nginx:1.27
podman images
podman image inspect nginx:1.27
```

`podman pull` downloads the image. `podman images` lists what is stored locally, with sizes and tags. `podman image inspect` prints details such as the layers, the default command and the exposed ports.

A small Containerfile that serves your own page:

```dockerfile
FROM docker.io/library/nginx:1.27
COPY index.html /usr/share/nginx/html/index.html
```

Build, tag and run it:

```bash
podman build -t intranet:1.0 .
podman run -d --name intranet -p 8080:80 intranet:1.0
```

Log in to a private registry and upload the image:

```bash
podman login registry.example.com
podman tag intranet:1.0 registry.example.com/web/intranet:1.0
podman push registry.example.com/web/intranet:1.0
```

`podman tag` adds a second name to the same image, this time including the registry and namespace the push needs.

### Common mistakes

- Using `latest` in production, so the application changes without warning.
- Putting secrets in the image, where they stay in its layers.
- Never removing old images and containers, which fills the disk. Use `podman system prune` carefully.
- Running images of unknown origin as root.

### Key ideas

- An image name is `registry/namespace/name:tag`; with no tag, `latest` is used, and it can change.
- A registry stores and distributes images.
- Images are stacks of read-only layers, shared between images, with a thin writable layer added by each container.
- A Containerfile or Dockerfile lists build steps, and `build`, `tag`, `push` and `pull` move images around.
- Pin tags or digests, and only use images from sources you trust.

### Key terms

- **Registry**: a server that stores and distributes images.
- **Tag / digest**: a version label, and an exact content hash.
- **Layer**: a read-only part of an image.
- **Containerfile / Dockerfile**: the build instructions for an image.

## Lesson 4: Volumes and ports

A container on its own is sealed in two ways. Its files vanish when it is removed, and nothing outside can reach it. An application that cannot keep data or accept connections is not much use, so two features open the container up in a controlled way: storage that outlives it, and network ports that reach it. By the end of this lesson you should be able to keep data across container replacements, publish a port safely, pass settings to an application, and fix the most common SELinux and firewall surprises.

### Keeping data with volumes and bind mounts

Think of a database container. If the database writes its files inside the container, then upgrading to a newer image, which means removing the container and starting another, deletes all the data. The fix is to store the data outside the container. There are two ways.

A **volume** is storage managed by the container engine. You ask for one by name, the engine keeps it in its own area, and any container can mount it. A **bind mount** instead maps a directory you choose on the host into the container. Volumes are tidier and portable; bind mounts are convenient when you want to edit files on the host, such as a configuration file or a web page. In the `-v` option, a name before the colon makes a volume (`-v appdata:/data`), and a path starting with a slash makes a bind mount (`-v /srv/data:/data`).

On systems that use SELinux, such as RHEL, a bind mount often fails with "permission denied" even though the file permissions look right. SELinux labels every file, and a host directory does not carry the label that containers are allowed to use. Adding `:Z` to the mount, for example `-v /srv/data:/data:Z`, tells Podman to relabel the directory for this container alone. Use `:z` instead when several containers must share it.

### Reaching a container through published ports

Every container has its own network namespace, which you met in lesson 1. A web server listening on port 80 inside the container is listening on the container's own network, not on the host's. To reach it from outside, you **publish** the port with `-p host:container`. With `-p 8080:80`, connections to port 8080 on the host are forwarded to port 80 in the container. Without `-p`, only other containers can reach the service.

Publishing opens a port on the host, so think about who should be able to connect. By default it listens on every interface. If the service is only for local use, publish it on the loopback address, as in `-p 127.0.0.1:8080:80`. You may also need a firewall rule, such as `firewall-cmd --add-port=8080/tcp --permanent` on a system using firewalld. Docker deserves a warning here: it adds its own firewall rules, so a port you published can be reachable from outside even when your own firewall rules appear to block it. Check from another machine rather than trusting the rule list.

A common mistake when meeting volumes for the first time is to test persistence in the wrong order. Create the volume, start a container that writes a file into it, remove that container, start a different one that mounts the same volume, and look for the file. If it is there, the data survived the container's death. If the volume was anonymous, or you removed it with the container, the file is gone, and that is the moment to learn the difference, in a test and not in production.

### Passing settings and connecting containers

Applications read settings from environment variables, and `-e NAME=value` sets one for the container, while `--env-file` loads several from a file. This is better than changing files inside the image, because the same image can run in test and production with different settings. Do not use plain environment variables for highly sensitive secrets if other users can run `inspect` on the container, since they appear in its configuration.

Containers on the same user-defined network can reach each other by container name, so an application container can connect to a database container called `db` without knowing an IP address. You create a network with `network create` and attach containers to it with `--network`.

Environment variables and networks also help you avoid a trap: hard-coding an IP address of another container. Container addresses are assigned when it starts and change when it is replaced. If the application contacts `db` by name on a shared network, replacing the database container with a newer image does not require touching the application, because the name keeps working.

### In practice

Run a web app with persistent data and a published port:

```bash
podman volume create appdata
podman run -d --name app -p 8080:80 \
  -v appdata:/usr/share/nginx/html:Z \
  -e SITE_ENV=production \
  docker.io/library/nginx:1.27
```

This creates a named volume, mounts it where nginx keeps its pages, publishes port 8080, and sets one environment variable. The `:Z` is harmless on a volume and needed on a bind mount.

Check that it works, then prove the data persists after the container is gone:

```bash
curl -I http://localhost:8080
podman volume inspect appdata
podman rm -f app
podman run -d --name app2 -p 8080:80 -v appdata:/usr/share/nginx/html:Z docker.io/library/nginx:1.27
```

`curl -I` fetches only the response headers, so an `HTTP/1.1 200 OK` line means the server answered. `podman volume inspect` shows where the engine stores the data. After removing `app`, the new container `app2` mounts the same volume and sees the same files.

### Common mistakes

- Leaving out `:Z` on SELinux, and getting "permission denied" inside the container.
- Publishing a port to all interfaces when it should be local only. Use `-p 127.0.0.1:8080:80`.
- Forgetting the firewall.
- Using an anonymous volume (no name given), which is removed with the container by `podman rm -v`, or losing a volume to a careless `podman volume prune`.

### Key ideas

- A container's own files vanish when it is removed; volumes and bind mounts keep data outside it.
- `-v name:/path` makes a volume, and `-v /host/path:/path` a bind mount.
- On SELinux systems, bind mounts need `:Z` or `:z`.
- `-p host:container` publishes a port; limit it to `127.0.0.1` when only local access is needed, and check the firewall.
- `-e` and `--env-file` pass settings, and containers on one user-defined network reach each other by name.

### Key terms

- **Volume**: persistent storage managed by the container engine.
- **Bind mount**: a host path mounted inside a container.
- **Published port (-p)**: a host port forwarded to a container port.
- **:Z / :z**: SELinux relabel options for mounts.

## Lesson 5: Rootless containers

When a container runs as root and its process breaks out of the isolation, the attacker has root on the host and everything is lost. The best defence is to make sure the process was never powerful in the first place. A rootless container runs without root privileges on the host, so a process that escapes has only the rights of an ordinary user. By the end of this lesson you should be able to explain how root inside a container maps to an ordinary user outside, deal with the practical limits of rootless mode, and apply further restrictions to a container.

### Root inside, nobody outside

Podman runs rootless by default when an ordinary user runs it. Docker's standard install runs its daemon as root, although it also has a rootless mode. The trick that makes rootless containers work is the **user namespace**. Inside the container, the process believes it is root, with user ID 0, and can install packages and write to the files it owns. On the host, that same process is just your own user. The kernel translates the IDs between the two views.

Other users inside the container, such as the `www-data` account that nginx may use, need host IDs too. They map to a range of IDs reserved for you in `/etc/subuid` and `/etc/subgid`. Each line in those files names a user and the range they may use. If your user has no entry, rootless containers that need more than one ID fail to start, which is one of the first things to check on a new system.

### Where things live and what you cannot do

A rootless user's images, containers and volumes live in that user's home directory, in `~/.local/share/containers`. They are separate from anything root has pulled. This surprises people who run `sudo podman ps` and do not see the containers they started as themselves: they are two different sets.

Rootless mode has practical limits. A normal user cannot bind to ports below 1024 by default, so a rootless web server cannot publish port 80 directly. Either publish a high port such as 8080 and put a proxy in front, or lower the `net.ipv4.ip_unprivileged_port_start` sysctl setting if you accept the consequences for the whole host. And containers stop when the user logs out, because the systemd user session ends. Run `loginctl enable-linger <user>` to keep that user's services running without a login, and start the container as a systemd user service, as lesson 6 shows.

### Reducing the risk further

Rootless is one layer, not the whole defence. Several more options narrow what the process can do. Make the image run as a non-root `USER`, so that even inside the container the application is not UID 0. Use `--read-only` so the container cannot change its own files, and give it small writable areas with `--tmpfs` where it must write. Use `--cap-drop=ALL` to remove every Linux capability, the small pieces into which root's power is divided, and add back only those the application truly needs.

One rule has no exceptions. Never mount the Docker socket, `/var/run/docker.sock`, into a container. Whoever can talk to that socket can ask the root daemon to start any container with any mount, so access to it is equivalent to root on the host.

Consider the practical effect on files. A rootless container that writes to a bind-mounted directory creates files that, on the host, belong to your own user, or to a user in your `subuid` range, rather than to the real root. That is usually what you want, but it explains a frequent puzzle: a file written by `www-data` inside the container may appear on the host owned by a high number such as 100033, which is the mapped ID. If you need to inspect or clean those files from the host, `podman unshare` opens a shell in the container's user namespace, where the same files appear with the IDs the container sees.

It helps to be honest about what each layer of protection stops. Rootless mode limits the damage from an escape, because the escaped process is no longer root on the host. Dropping capabilities and a read-only file system make an escape harder to attempt in the first place, because the process cannot change its environment or use privileged calls. None of these replaces patching: a kernel flaw may still be exploitable, so keep the host updated, as lesson 1 explained.

### In practice

Show that root inside the container is not root outside:

```bash
podman run --rm docker.io/library/alpine id
podman unshare cat /proc/self/uid_map
grep "$USER" /etc/subuid
```

The first command prints `uid=0(root)`, because inside the container the process is root. `podman unshare` opens the same user namespace and `uid_map` shows the translation: inside ID 0 maps to your own user ID on the host, and the following lines map other IDs onto your `subuid` range, which the last command lists.

Run a restricted container:

```bash
podman run -d --name safe --read-only --cap-drop=ALL \
  --tmpfs /tmp --tmpfs /var/cache/nginx \
  -p 8080:8080 docker.io/nginxinc/nginx-unprivileged
```

This image is built to run as an ordinary user and to listen on port 8080, so it works with the read-only file system, no capabilities, and temporary writable folders. Podman also mounts temporary file systems on `/tmp` and a few other paths by default when `--read-only` is used (the `--read-only-tmpfs` option, on by default), so `--tmpfs /tmp` only makes that explicit; `/var/cache/nginx` is the folder nginx really needs.

Keep a rootless service alive after logout:

```bash
loginctl enable-linger "$USER"
```

### Common mistakes

- Running containers as root "to make it work" instead of fixing a permission or port problem.
- Missing `subuid` and `subgid` entries, so rootless setup fails.
- Mixing up the users: containers started with `sudo podman` are separate from the ones started by your own user.
- Forgetting lingering, so the services stop at logout.

### Key ideas

- Rootless containers use user namespaces so that root inside is an ordinary user on the host.
- `/etc/subuid` and `/etc/subgid` define the ID ranges a user may map.
- Rootless data lives in the user's home, and ports below 1024 are not available by default.
- Lingering keeps a user's services running after logout.
- Add non-root `USER`, `--read-only` and `--cap-drop=ALL`, and never mount the Docker socket.

### Key terms

- **Rootless**: running containers without root privileges on the host.
- **User namespace**: a mapping between container user IDs and host user IDs.
- **subuid / subgid**: files that define the ID ranges a user may map.
- **Lingering**: keeping a user's services running without a login session.

## Lesson 6: Quadlet: running Podman containers as systemd units

A container started with `podman run` stops when the machine reboots, and nobody is there to restart it. A production service needs to start at boot, restart after a crash, start after the network is up, and write its logs where administrators already look. Linux already has a tool that does all of this, which is systemd. Quadlet lets you describe a container in a small unit-style file and have systemd run it like any other service. By the end of this lesson you should be able to write a `.container` file, start and inspect the service, and diagnose why a unit does not appear.

### What Quadlet does

Quadlet is part of Podman, from version 4.4. You write a `.container` file that looks like a systemd unit, with an extra `[Container]` section that describes the container. A systemd **generator**, a helper that runs whenever systemd reloads its configuration, reads the file and creates a normal `.service` unit for you. You never write that generated service by hand. This replaces the older `podman generate systemd` command, which is deprecated. The advantage is that your file stays short and readable, and Podman keeps the generated unit up to date when it improves.

The location of the file decides who runs the container. A rootless unit for your own user goes in `~/.config/containers/systemd/`. A system-wide unit, which runs as root, goes in `/etc/containers/systemd/`. The extension decides what Quadlet does with the file: `.container` for a container, and also `.volume`, `.network` and `.kube` files, so volumes and networks can be units that containers depend on.

### What goes in the file

The `[Container]` section uses keys that match the options you already know from `podman run`. `Image=` names the image, `PublishPort=` publishes a port, `Volume=` mounts storage, `Environment=` sets a variable, `ReadOnly=true` makes the file system read-only and `DropCapability=ALL` removes capabilities. The ordinary `[Unit]` and `[Service]` sections work beside it, so you can add `After=network-online.target` to wait for the network or `Restart=always` to restart after a failure.

Enabling is different from a normal unit. A generated unit cannot be enabled with `systemctl enable`, because its file is not in the usual place. Instead, put an `[Install]` section with `WantedBy=` in the file, and the generator applies it. For a user unit, `WantedBy=default.target` means that it starts with the user's session, and with lingering enabled (lesson 5) that means at boot.

Think of the file as the single place that describes the service. If you later want the container to wait for a database, you add a `[Unit]` line saying it starts after the database's service. If you want a memory limit, you add the matching key. If you want to move the service to another server, you copy one file and reload systemd. Compared with a long `podman run` command saved in a shell history or a script, the file is easier to review, store in Git alongside the rest of your infrastructure code, and hand over to a colleague.

### Starting it and finding problems

After creating or editing the file, run `systemctl --user daemon-reload` (without `--user` for a system unit). That makes systemd run the generator, which produces the service. The service name is the file name with `.service`, so `web.container` becomes `web.service`. From then on it behaves like any service: `start`, `status` and `journalctl` all work, and the container's output goes to the journal.

When the service does not appear, the cause is almost always in the file: the wrong directory, the wrong extension or a mistake in a key. You can ask the generator what it would produce, using its `--dryrun` option, and read the errors it prints. A second common cause is a leftover container of the same name, started by hand with `podman run --name web`, which makes the unit fail with a name conflict. Remove the manual container so that systemd is the only one managing it.

Quadlet also changes how you update. To move to a newer image, you edit the `Image=` line to the new tag, run `systemctl --user daemon-reload`, and restart the service. Systemd stops the old container, and starts a new one from the new image with the same ports, volumes and settings. Because everything is in the file, the result is the same each time, and if the new version misbehaves you change the tag back and restart. If the new image is not stored on the host yet, Podman pulls it when the service starts.

### In practice

Create a rootless web service in `~/.config/containers/systemd/web.container`:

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

The file runs the unprivileged nginx image, publishes it only on the loopback address, makes it read-only with no capabilities and a temporary `/tmp`, restarts it if it fails, and starts it with the user's session.

Load and start it. The service name is the file name with `.service`:

```bash
systemctl --user daemon-reload
systemctl --user start web.service
systemctl --user status web.service
journalctl --user -u web.service -n 20
```

If the unit does not appear, ask the generator what it produced. The command's location varies by distribution, and on many systems it is:

```bash
/usr/lib/systemd/system-generators/podman-system-generator --user --dryrun
```

Keep it running without a login session with `loginctl enable-linger "$USER"`. For a bind mount on an SELinux system, add the label option: `Volume=/srv/web:/usr/share/nginx/html:ro,Z`.

### Common mistakes

- Forgetting `systemctl --user daemon-reload` after editing the file, so systemd keeps using the old version.
- Running `systemctl enable web.service` and getting an error that the unit is generated. Use the `[Install]` section.
- Using `systemctl` without `--user` for a file in the user's directory, or the other way round.
- Putting the file in the wrong directory or giving it the wrong extension, so no service is generated.
- Starting the same container by hand with `podman run --name web` and then wondering why the unit fails with a name conflict.

### Key ideas

- Quadlet turns a `.container` file into a normal systemd service, using a generator at reload.
- User files go in `~/.config/containers/systemd/`, system files in `/etc/containers/systemd/`.
- The `[Container]` section holds keys such as `Image=`, `PublishPort=` and `Volume=`; `[Unit]`, `[Service]` and `[Install]` work as usual.
- Enable with `WantedBy=` in `[Install]`, and run `daemon-reload` after every edit.
- Rootless services need lingering to survive logout.

### Key terms

- **Quadlet**: the Podman feature that turns unit-style files into systemd services.
- **`.container` file**: the file that describes one container for Quadlet.
- **Generator**: a systemd helper that creates unit files when systemd reloads.
- **Lingering**: keeping a user's services running without a login session.
