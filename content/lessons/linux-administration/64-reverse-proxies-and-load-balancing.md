# Module 64: Reverse Proxies and Load Balancing

One server rarely stays enough. Traffic grows, a single process crashes, or you want to put TLS and routing rules in one place. A reverse proxy sits in front of your application servers and takes the requests for them. This module covers why you would add one, how to configure nginx and HAProxy as reverse proxies, how health checks keep traffic away from broken servers, and how TLS termination works. All addresses use private ranges.

## Lesson 1: Why proxy

A **forward proxy** speaks for clients going out to the internet. A **reverse proxy** speaks for servers: clients connect to the proxy, and the proxy connects to one or more **backend** servers.

### Key ideas
- A reverse proxy gives clients one stable address while the backends behind it change, restart or multiply.
- It can **load balance**: spread requests across several backends so no single one is overloaded, and so the service survives the loss of one.
- It can terminate TLS, cache static responses, compress output, add headers, enforce rate limits and hide the internal layout of your network.
- Common **balancing algorithms**: **round robin** (each backend in turn), **least connections** (the backend with the fewest active connections), and **source hashing** (the same client address goes to the same backend).
- A **layer 4** balancer forwards TCP connections without reading them. A **layer 7** balancer reads the HTTP request and can route by host name, path or header.
- If the proxy is the only one, it is itself a **single point of failure**. Module 75 covers making it highly available.

### In practice
- Check what already listens on the web ports before adding a proxy:

```bash
sudo ss -tlnp | grep -E ':(80|443|8080) '
```

- Start two simple backends for practice, one per terminal, each serving a different directory:

```bash
python3 -m http.server 8081 --bind 127.0.0.1
python3 -m http.server 8082 --bind 127.0.0.1
```

- Confirm each backend answers on its own before putting a proxy in front:

```bash
curl -sI http://127.0.0.1:8081/ | head -n 1
curl -sI http://127.0.0.1:8082/ | head -n 1
```

### Common mistakes
- Letting backends accept connections from the whole network. Bind them to localhost or a private address and firewall them so only the proxy can reach them.
- Forgetting that the backends now see the proxy's address, not the client's, unless the proxy passes it on in a header.
- Adding a proxy for one tiny site and creating more to maintain than it saves.

### Key terms
- **Reverse proxy**: a server that accepts client requests and forwards them to backends.
- **Backend**: a server that does the real work behind the proxy.
- **Load balancing**: spreading requests across several backends.
- **Single point of failure**: one component whose loss stops the whole service.

## Lesson 2: nginx as a reverse proxy

nginx is a web server that is also widely used as a reverse proxy. Its configuration lives in `/etc/nginx/`, and on Debian and Ubuntu, site files go in `/etc/nginx/sites-available/` with links in `sites-enabled/`. On RHEL-family systems, add files to `/etc/nginx/conf.d/` ending in `.conf`.

### Key ideas
- The `proxy_pass` directive inside a `location` block sends matching requests to a backend.
- A group of backends is defined with an `upstream` block, and `proxy_pass` points at its name.
- By default an `upstream` uses round robin. Add `least_conn;` to use least connections, or `ip_hash;` to keep a client on one backend.
- Pass the original details to the backend with `proxy_set_header`, such as `Host`, `X-Real-IP` and `X-Forwarded-For`.
- Always test the configuration with `nginx -t` before reloading. A reload applies it without dropping connections.
- On a system with SELinux enforcing (RHEL family), a proxy connecting to a backend port may be blocked until you allow it with `sudo setsebool -P httpd_can_network_connect 1`.

### In practice
- A small load-balanced configuration, saved as `/etc/nginx/conf.d/app.conf`:

```nginx
upstream app_backends {
    least_conn;
    server 127.0.0.1:8081;
    server 127.0.0.1:8082;
}

server {
    listen 80;
    server_name app.example.com;

    location / {
        proxy_pass http://app_backends;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

- Test, apply and try it:

```bash
sudo nginx -t
sudo systemctl reload nginx
curl -s -H 'Host: app.example.com' http://127.0.0.1/ | head
```

- Read the logs when something fails: `sudo tail -f /var/log/nginx/error.log`. A `502 Bad Gateway` means nginx could not get a valid answer from a backend.

### Common mistakes
- Putting a trailing slash on `proxy_pass` by accident. `proxy_pass http://app_backends/;` and `proxy_pass http://app_backends;` treat the request path differently when used with a `location` prefix.
- Reloading without running `nginx -t` first.
- Not setting the `Host` header, so the backend answers for the wrong site.

### Key terms
- **`proxy_pass`**: the nginx directive that forwards a request to a backend.
- **`upstream`**: an nginx block that names a group of backends.
- **`X-Forwarded-For`**: a header listing the client address and any proxies the request passed through.
- **502 Bad Gateway**: the proxy could not get a valid response from a backend.

## Lesson 3: HAProxy basics

HAProxy is a dedicated load balancer for TCP and HTTP. It is built for high connection counts and detailed statistics. Its configuration is `/etc/haproxy/haproxy.cfg`.

### Key ideas
- The file has a `global` section, a `defaults` section and then `frontend` and `backend` sections.
- A **frontend** says what to listen on. A **backend** lists the servers to send traffic to. `default_backend` connects them.
- `mode http` works at layer 7. `mode tcp` forwards raw connections, which suits databases and other non-HTTP services.
- The `balance` keyword picks the algorithm: `roundrobin`, `leastconn` or `source`.
- `server` lines name each backend with its address and options, such as `check` for health checks.
- Validate the file with `haproxy -c -f /etc/haproxy/haproxy.cfg` before reloading.

### In practice
- A minimal HTTP load balancer:

```haproxy
defaults
    mode http
    timeout connect 5s
    timeout client  30s
    timeout server  30s

frontend web_in
    bind *:80
    default_backend app_servers

backend app_servers
    balance roundrobin
    server app1 10.0.0.11:8080 check
    server app2 10.0.0.12:8080 check
```

- Check the file and apply it:

```bash
sudo haproxy -c -f /etc/haproxy/haproxy.cfg
sudo systemctl reload haproxy
```

- Try it from a client. With round robin, repeated requests alternate between backends:

```bash
for i in 1 2 3 4; do curl -s http://10.0.0.10/hostname; done
```

### Common mistakes
- Leaving out the `timeout` settings. HAProxy warns when they are missing, and defaults may not suit your service.
- Using `mode http` for a service that is not HTTP, so the balancer rejects the traffic as malformed.
- Running nginx and HAProxy both on port 80 on the same host without planning who owns the port.

### Key terms
- **Frontend**: the HAProxy section that accepts client connections.
- **Backend**: the HAProxy section that lists the servers to send traffic to.
- **`balance`**: the setting that chooses the balancing algorithm.
- **`mode tcp` / `mode http`**: whether HAProxy forwards raw connections or understands HTTP.

## Lesson 4: Health checks

A load balancer that keeps sending requests to a dead server makes the outage worse. A **health check** lets the proxy find out which backends are working and stop using the ones that are not.

{{visual:haproxy-health-check}}

### Key ideas
- A **passive** check watches real traffic. If a backend fails requests, it is marked down for a while. Open-source nginx does this with `max_fails` and `fail_timeout` on the `server` line.
- An **active** check sends its own test requests on a timer. HAProxy does this with the `check` keyword. Active checks in nginx are a feature of the commercial nginx Plus.
- A good check tests what matters. A TCP connect proves the port is open. An HTTP request to a path such as `/health` proves the application answers.
- Tune the timing: how often to check (`inter`), how many failures mark a server down (`fall`) and how many successes bring it back (`rise`).
- A server can be taken out of rotation on purpose for maintenance. In HAProxy, set it to drain so existing connections finish.

### In practice
- HAProxy with an HTTP health check on `/health`:

```haproxy
backend app_servers
    balance leastconn
    option httpchk GET /health
    http-check expect status 200
    server app1 10.0.0.11:8080 check inter 5s fall 3 rise 2
    server app2 10.0.0.12:8080 check inter 5s fall 3 rise 2
```

- nginx passive checks on the upstream:

```nginx
upstream app_backends {
    server 10.0.0.11:8080 max_fails=3 fail_timeout=30s;
    server 10.0.0.12:8080 max_fails=3 fail_timeout=30s;
}
```

- Test it by stopping one backend and watching traffic continue. On the backend run `sudo systemctl stop myapp`, then repeat `curl` against the proxy. Start the service again and confirm it rejoins.

### Common mistakes
- A health check that only tests the port. The process can be listening and still be unable to serve anything useful.
- A `/health` endpoint that is so heavy it loads the database on every check from every balancer.
- Setting `fall` to 1 so one slow response removes a healthy server.

### Key terms
- **Health check**: a test the proxy runs to decide whether a backend can receive traffic.
- **Active check**: the proxy sends its own test requests.
- **Passive check**: the proxy judges backends by how real requests went.
- **Draining**: letting existing connections finish while sending no new ones.

## Lesson 5: TLS termination

**TLS termination** means the proxy handles the encrypted connection with the client, decrypts it, and passes plain HTTP to the backends over the private network. You manage one certificate in one place instead of on every backend.

### Key ideas
- The certificate and its private key live on the proxy. Keep the private key readable only by root or the proxy's own user.
- A free certificate from Let's Encrypt can be obtained with `certbot`, and it renews automatically through a timer.
- Redirect port 80 to port 443 so clients end up on HTTPS.
- Backends then need to know the original scheme. Pass it in a header such as `X-Forwarded-Proto`.
- Terminating TLS means traffic between the proxy and the backends is unencrypted. That is acceptable on a trusted private network. Where it is not, re-encrypt to the backends.
- Disable old protocol versions. Allow TLS 1.2 and TLS 1.3 only.

### In practice
- nginx terminating TLS:

```nginx
server {
    listen 80;
    server_name app.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name app.example.com;

    ssl_certificate     /etc/letsencrypt/live/app.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.example.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;

    location / {
        proxy_pass http://app_backends;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

- HAProxy expects the certificate and key in one combined file:

```bash
sudo cat /etc/letsencrypt/live/app.example.com/fullchain.pem \
         /etc/letsencrypt/live/app.example.com/privkey.pem \
  | sudo tee /etc/haproxy/certs/app.pem > /dev/null
sudo chmod 600 /etc/haproxy/certs/app.pem
```

```haproxy
frontend web_in
    bind *:80
    bind *:443 ssl crt /etc/haproxy/certs/app.pem
    http-request redirect scheme https unless { ssl_fc }
    default_backend app_servers
```

- Check what a client sees:

```bash
openssl s_client -connect app.example.com:443 -servername app.example.com </dev/null 2>/dev/null | openssl x509 -noout -dates -subject
```

### Common mistakes
- Letting a certificate expire because renewal was never tested. Run `sudo certbot renew --dry-run`.
- Leaving the private key world-readable.
- Forgetting that HAProxy needs a reload to pick up a renewed certificate.

### Key terms
- **TLS termination**: ending the encrypted client connection at the proxy.
- **Certificate**: a signed document that ties a host name to a public key.
- **Let's Encrypt**: a free certificate authority that issues certificates automatically.
- **`X-Forwarded-Proto`**: a header telling the backend whether the client used HTTP or HTTPS.
