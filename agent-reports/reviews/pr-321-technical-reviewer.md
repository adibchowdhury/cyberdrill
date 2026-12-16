[technical-reviewer] verdict: CHANGES NEEDED
commit: 94104578cb26fb2d2141651699db7d4d8da2edde

- content/lessons/linux-administration/52-containers-with-podman-and-docker.md, lesson 5 In practice: image `docker.io/library/nginxinc/nginx-unprivileged` does not exist. The image is `docker.io/nginxinc/nginx-unprivileged` (the library/ namespace is for official images only). Fix the name.
- Same example: `--read-only` with nginx-unprivileged fails at start because nginx writes its PID file and temp dirs under /tmp and /var/cache/nginx. Add `--tmpfs /tmp` (and a writable /var/cache/nginx), or choose a simpler example that will run.
- Lesson 3 Key ideas: 'Both tools read either name' is wrong for Docker. `docker build` looks for Dockerfile only unless you pass `-f Containerfile`; Podman reads both. Say that.
- Everything else (namespaces/cgroups, run/exec/logs flags, :Z/:z, -p, subuid/subgid, linger, Quadlet replacing podman generate systemd) is correct; titles and sections match the JSON.
