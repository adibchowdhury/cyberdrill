# Module 64: Reverse Proxies and Load Balancing

One server rarely stays enough. Traffic grows, a single process crashes, or you want TLS and routing rules in one place instead of on every machine. A reverse proxy sits in front of your application servers and takes the requests for them. This module follows one example: a web application called `app.example.com` that has outgrown a single server. You will see why a reverse proxy helps, how to configure nginx and HAProxy as reverse proxies and load balancers, how health checks keep traffic away from broken servers, and how TLS termination puts the encryption in one place. All addresses are private or documentation ranges.

## Lesson 1: Why proxy

Picture the application running on one server. Visitors type its name, their browsers connect to that server, and it answers. This works until the day it does not: the server needs a restart for an update and the site is down, a busy afternoon fills its CPU, or the process crashes at night. Adding a second server solves only part of the problem, because visitors would need to know which one to use. A reverse proxy fixes this by standing between the visitors and the servers. By the end of this lesson you will know what a reverse proxy is, what it can do for you, the main ways it chooses a backend, and what to prepare before installing one.

### Forward and reverse proxies

A **forward proxy** speaks for clients. A company might make all its staff browse through one proxy that filters and records traffic going out to the internet. The websites see the proxy, not the individual staff. A **reverse proxy** is the mirror image: it speaks for servers. Clients connect to the proxy, believing it is the website, and the proxy opens its own connection to one of the real servers, called **backends**, gets the answer and passes it back. The client never learns that the backends exist.

Take the example. The proxy listens on the public address `203.0.113.10` and the name `app.example.com` points to it. Behind it, two servers, `10.0.0.11` and `10.0.0.12`, run the application on port 8080 and are not reachable from the internet at all. A visitor makes a request, the proxy picks one backend, forwards the request, receives the response and sends it back. If the first server is stopped for an update, the proxy keeps using the second. The visitors see one stable address while the machines behind it change.

### What a reverse proxy can do

Because every request passes through one place, the proxy is a natural home for jobs that you would otherwise repeat on every backend:

- **Load balancing**, spreading requests across several backends so none is overloaded, and so the service survives the loss of one.
- **TLS termination**, handling the encrypted connection once (lesson 5).
- Caching static responses, compressing output, adding or removing headers, and limiting how fast one client can send requests.
- Hiding the internal layout of the network, since only the proxy is exposed.

The common thread is that a change made once on the proxy applies to every backend. Renewing a certificate, adding a security header or blocking one abusive address takes one edit instead of one edit per server, and a new backend needs no certificate or public address at all.

You do not need all of these at once. Many sites start with a single backend and a proxy purely for TLS and header handling, and add a second backend later with a few extra lines.

### How the proxy chooses a backend

The rule that picks a backend is the **balancing algorithm**. Three are common.

| Algorithm | How it chooses | Good for |
| --- | --- | --- |
| Round robin | Each backend in turn | Backends of similar power and requests of similar cost |
| Least connections | The backend with the fewest active connections | Requests of very different length, such as large downloads |
| Source hashing | The same client address always goes to the same backend | Applications that keep a visitor's session in the memory of one server |

Round robin is the simplest and a good default. Least connections adapts when one backend is slower or busier. Source hashing keeps a client on one backend but spreads load unevenly, for example when many users sit behind one office address, so prefer to make the application share its sessions instead when you can. Most proxies can also give a stronger backend a larger share with a weight, for example twice the requests for a machine with twice the CPUs, so the choice of algorithm is only half of the tuning.

### Layer 4 and layer 7

A proxy can work at two levels. A **layer 4** balancer sees only the TCP connection: it forwards the stream of bytes to a backend without reading it, which is fast and works for any protocol, including databases. A **layer 7** balancer reads the HTTP request, so it can route by host name or path, for example sending `/api/` to one group of servers and everything else to another, and it can add headers or change the response. The price is that it must understand the protocol. nginx and HAProxy can do both, and the lessons below show where the choice is made.

### The proxy as a new weak point

If every request goes through one proxy, the proxy itself becomes a **single point of failure**: when it stops, the whole service stops, however many backends are healthy. Treat it with the same care as the servers: monitor it, keep its configuration in version control and, for a service that must stay up, run two proxies. The high-availability module covers that. Even before that step, a single proxy is usually more reliable than it sounds, because it does little work per request and has no application code to crash, but you should know that it is the part everything else depends on.

### Preparing the backends

Two preparations are worth doing before you install anything. First, the backends should accept connections only from the proxy. Bind them to a private or local address and use the firewall from the firewall module to allow only the proxy's address. Second, the backends will no longer see the visitor's address, only the proxy's. If the application logs or checks addresses, the proxy has to pass the original address in a header, which the next lessons do. Finally, decide which names the visitors use. The DNS record for `app.example.com` should point at the proxy, never at a backend, or visitors will bypass it.

### In practice

- You check what already listens on the web ports before adding a proxy. Two programs cannot share a port, and a leftover Apache on port 80 is a common surprise:

```bash
sudo ss -tlnp | grep -E ':(80|443|8080) '
```

`ss -tlnp` lists listening TCP sockets with the owning process, and `grep` keeps only the ports of interest. No output means the ports are free.

- To practise without real applications, start two backends in separate terminals. Each serves a directory over HTTP on its own port:

```bash
python3 -m http.server 8081 --bind 127.0.0.1
python3 -m http.server 8082 --bind 127.0.0.1
```

- Confirm each answers on its own before putting a proxy in front. A line starting `HTTP/1.0 200 OK` means the backend works:

```bash
curl -sI http://127.0.0.1:8081/ | head -n 1
curl -sI http://127.0.0.1:8082/ | head -n 1
```

### Common mistakes

- Letting backends accept connections from the whole network. Bind them to localhost or a private address and firewall them so only the proxy can reach them.
- Forgetting that the backends now see the proxy's address, not the client's, unless the proxy passes it on in a header.
- Adding a proxy for one tiny site and creating more to maintain than it saves.

### Key ideas
- A reverse proxy accepts client requests and forwards them to backends, giving clients one stable address.
- It can load balance, terminate TLS, cache, compress and hide the internal network.
- Round robin, least connections and source hashing are the common ways to pick a backend.
- Layer 4 forwards connections unread; layer 7 reads HTTP and can route by host or path.
- The proxy is a single point of failure unless it is made redundant.

### Key terms
- **Reverse proxy**: a server that accepts client requests and forwards them to backends.
- **Backend**: a server that does the real work behind the proxy.
- **Load balancing**: spreading requests across several backends.
- **Balancing algorithm**: the rule that picks a backend for each request.
- **Single point of failure**: one component whose loss stops the whole service.

## Lesson 2: nginx as a reverse proxy

nginx is best known as a web server, and it is also one of the most widely used reverse proxies. If you worked through the web servers module you have already seen its configuration style, which is a set of nested blocks. This lesson turns it into a proxy for the two example backends: first one backend, then a group with load balancing. By the end you will be able to write the configuration, check it, apply it without dropping connections and read the error that means the backend is the problem.

### Where the configuration lives

The main file is `/etc/nginx/nginx.conf`. It loads further files, which is where your own configuration goes. On Debian and Ubuntu you write a site file in `/etc/nginx/sites-available/` and enable it with a link in `/etc/nginx/sites-enabled/`. On the RHEL family you put a file ending in `.conf` in `/etc/nginx/conf.d/`. Whichever layout your distribution uses, the effect is the same: the main file includes these extra files, so a file you add is read the next time nginx loads its configuration. A `server` block describes one site: the port it listens on, the names it answers to and what to do with requests. Inside it, a `location` block applies to requests whose path starts with a given prefix.

### Sending requests to one backend

The directive that makes nginx a proxy is `proxy_pass`. Inside a `location` block it names the backend to forward matching requests to:

```nginx
location / {
    proxy_pass http://127.0.0.1:8081;
}
```

With this, every request for `/` and below is passed to the application on port 8081. That alone works, but the backend would see unhelpful values. The proxy opens a new connection, so the backend's idea of the client address is the proxy, and by default nginx sets the `Host` header it sends to the name written in `proxy_pass` instead of the name the visitor used. With a plain address that is the backend's address, and with an `upstream` group it is the group's name, such as `app_backends`. An application that serves several sites by name, or builds links from the host name, would then answer wrongly. The fix is to set headers explicitly with `proxy_set_header`:

- `Host $host` sends the original host name.
- `X-Real-IP $remote_addr` carries the client's address.
- `X-Forwarded-For $proxy_add_x_forwarded_for` appends the client address to any list already present, so a chain of proxies leaves a trail.

### Balancing several backends

To use more than one backend, define a group with an `upstream` block and give its name to `proxy_pass`. Each `server` line inside is one backend. Without any setting, nginx uses round robin. Adding `least_conn;` switches to least connections, and `ip_hash;` keeps a client address on the same backend. A `weight=` option on a `server` line sends proportionally more requests to a stronger machine.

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

Save this as `/etc/nginx/conf.d/app.conf`. The `upstream` block sits outside the `server` block, because it defines a name that any site can use.

### The trailing slash in proxy_pass

One detail causes real trouble. If `proxy_pass` has no path after the address, nginx passes the request path unchanged. If it has a path, even a single `/`, nginx replaces the part of the request path that matched the `location` prefix with it. Consider `location /api/` and a request for `/api/users`:

| Directive | Path the backend receives |
| --- | --- |
| `proxy_pass http://app_backends;` | `/api/users` |
| `proxy_pass http://app_backends/;` | `/users` |

Neither is wrong, but they are different, so decide which one your application expects. Also note that when the target is an `upstream` name, it is the name that must match what you defined.

### Test, reload, try

Never apply a configuration you have not tested. `nginx -t` reads all the files and reports whether the syntax is valid. A reload then tells the running nginx to read the new configuration and start new worker processes, while the old ones finish their current requests, so no connection is dropped. A full restart is not needed for configuration changes.

```bash
sudo nginx -t
sudo systemctl reload nginx
curl -s -H 'Host: app.example.com' http://127.0.0.1/ | head
```

The `-H` option sends the host name that the `server_name` line matches, which lets you test before DNS exists. With round robin and two different backends, repeated requests show the answers alternating.

### When the backend fails

If nginx cannot get a valid answer from a backend, it tells the client `502 Bad Gateway`. A `504 Gateway Timeout` means the backend accepted the connection but did not answer in time. The reason is in `sudo tail -f /var/log/nginx/error.log`. A line such as `connect() failed (111: Connection refused) while connecting to upstream` means nothing is listening on the backend's port: the application is stopped, or the address or port in the configuration is wrong.

One more cause appears on systems with SELinux enforcing, which is the default on the RHEL family. SELinux can block nginx from connecting to a backend port. The error log then shows `Permission denied`, and the fix is a boolean: `sudo setsebool -P httpd_can_network_connect 1`, as the SELinux module explained for network connections from web servers.

### In practice

- You stop one backend while requests arrive. nginx quietly retries on the other backend, so clients still get `200`. The error log records the refused connection, which is how you find the failure, because the client saw nothing. If both backends are stopped, clients see `502`.
- After editing the file, `sudo nginx -t` prints `nginx: configuration file ... test is successful`, and only then do you reload. If it prints a line number and a message instead, nothing has changed on the running server.
- The application answers with a page for the wrong site. The backend's log shows `app_backends`, the name from `proxy_pass`, in the `Host` header instead of `app.example.com`. You add `proxy_set_header Host $host;` and reload.

### Common mistakes

- Putting a trailing slash on `proxy_pass` by accident. `proxy_pass http://app_backends/;` and `proxy_pass http://app_backends;` treat the request path differently when used with a `location` prefix.
- Reloading without running `nginx -t` first.
- Not setting the `Host` header, so the backend answers for the wrong site.

### Key ideas
- `proxy_pass` inside a `location` sends matching requests to a backend; an `upstream` block names a group.
- The default is round robin; `least_conn`, `ip_hash` and `weight` change how requests are spread.
- `proxy_set_header` passes `Host` and the client address to the backend.
- A path in `proxy_pass`, even `/`, replaces the matched `location` prefix.
- Test with `nginx -t`, apply with a reload, and read `error.log` when you see 502.

### Key terms
- **`proxy_pass`**: the nginx directive that forwards a request to a backend.
- **`upstream`**: an nginx block that names a group of backends.
- **`X-Forwarded-For`**: a header listing the client address and any proxies the request passed through.
- **502 Bad Gateway**: the proxy could not get a valid response from a backend.

## Lesson 3: HAProxy basics

nginx can balance load, but balancing is not what it was built for. HAProxy is a program that does only that: it is a dedicated load balancer for TCP and HTTP, designed for very large numbers of connections, with detailed statistics and fine control over how backends are checked and used. You will often find it in front of web servers, and in front of databases and other services that do not speak HTTP. This lesson builds the same two-backend service as the last lesson in HAProxy and explains how to read its configuration file.

### How the configuration is organised

Everything is in one file, `/etc/haproxy/haproxy.cfg`, divided into sections. A `global` section holds settings for the whole process, such as logging and the user it runs as. A `defaults` section holds settings that the sections below it inherit, so you do not repeat them. Then come the sections that describe traffic:

- A **frontend** says what to listen on: an address and port with `bind`, and where to send what arrives.
- A **backend** lists the servers that do the work and how to choose among them.
- `default_backend` inside a frontend names the backend that receives requests no other rule claimed.

The `global` and `defaults` sections are shared by everything that follows, so a timeout set in `defaults` applies to every frontend and backend unless one overrides it. This split is the key to reading HAProxy files: a request enters through a frontend and leaves through a backend, and rules in between decide which.

### Choosing the mode

The `mode` setting decides how deeply HAProxy looks at traffic. `mode http` works at layer 7: it parses requests, so it can route on host or path, add headers and make HTTP-aware health checks. `mode tcp` works at layer 4 and forwards the connection without reading it. Use `tcp` for a database, a mail server or anything else that is not HTTP. A common mistake is to leave `mode http` on a service that speaks something else, because HAProxy then rejects the traffic as malformed HTTP.

### A minimal HTTP load balancer

Here is the example service. The addresses are the private ones from lesson 1.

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

Read it from the bottom. The backend `app_servers` uses `balance roundrobin`, and its two `server` lines name each machine with a label (`app1`), an address and port, and the option `check`, which turns on health checks (the next lesson). The frontend `web_in` listens on port 80 on all addresses and passes everything to that backend. The `balance` keyword takes `roundrobin`, `leastconn` or `source`, which match the algorithms from lesson 1.

The three `timeout` lines matter. `timeout connect` is how long HAProxy waits to open a connection to a backend, and `timeout client` and `timeout server` are how long it waits when a client or a backend goes quiet. Without them HAProxy warns at startup, and with unsuitable ones slow clients tie up connections or slow requests get cut off. Choose values that match what your application normally does.

### Passing the client address

A backend would see the balancer's address as the client. In `mode http`, add the line `option forwardfor` to the `defaults` or the backend, and HAProxy adds an `X-Forwarded-For` header with the real client address, the same header that nginx passed in the previous lesson. Without it, every entry in the backend's access log shows the balancer's address, which makes it impossible to tell visitors apart, block an abusive one or understand where traffic comes from. If the backend must also know that the visitor used HTTPS, add a header for that as well, as lesson 5 shows.

### Validate, reload, try

As with nginx, never apply an untested file. `haproxy -c -f` parses the file and exits with status 0 if it is valid and non-zero if it is not; it prints a success message only when you add `-V`. Scripts should rely on the exit status. A reload starts a new process with the new configuration and lets the old one finish its connections, so visitors do not notice it. If the check fails, the old configuration keeps running, which is why you test first.

```bash
sudo haproxy -c -V -f /etc/haproxy/haproxy.cfg
sudo systemctl reload haproxy
```

To see the balancing, make the backends return something that identifies them, and repeat a request. With round robin, answers alternate between the backends:

```bash
for i in 1 2 3 4; do curl -s http://10.0.0.10/hostname; done
```

### Seeing what HAProxy is doing

A balancer you cannot see into is hard to trust. HAProxy can publish a statistics page that lists every frontend and backend, how many connections each has handled, and whether each server is up or down. Add a small section that listens only on the local address, so that the page is not exposed:

```haproxy
listen stats
    bind 127.0.0.1:8404
    stats enable
    stats uri /stats
    stats refresh 10s
```

`listen` is a shortcut that defines a frontend and a backend in one block. With this in place, `curl http://127.0.0.1:8404/stats` returns the page, and the colours and counters show which servers take traffic. Adding `option httplog` to `defaults` makes HAProxy write one log line per request, with timings and the status code, which is the first thing to read when users report slowness.

### Which to choose

For one or two sites that already use nginx as a web server, nginx as a proxy is simple and enough. HAProxy fits when the proxy's main job is to balance: many backends, very high connection counts, non-HTTP protocols or richer checks and statistics. Both can be used together, with HAProxy in front of several nginx servers, as long as someone decides which program owns port 80 on each host. Choose the tool your team can operate at three in the morning. A simple setup that people understand will fail less badly than a clever one that only its author can debug.

### In practice

- You write the file above and run `sudo haproxy -c -V -f /etc/haproxy/haproxy.cfg`. It prints `Configuration file is valid`, and you reload the service.
- A colleague wants to balance a PostgreSQL service on port 5432. You use `mode tcp` in that frontend and backend, since HAProxy cannot parse the database protocol as HTTP.
- You run the `curl` loop four times and see `app1`, `app2`, `app1`, `app2`, which confirms round robin works.

### Common mistakes

- Leaving out the `timeout` settings. HAProxy warns when they are missing, and defaults may not suit your service.
- Using `mode http` for a service that is not HTTP, so the balancer rejects the traffic as malformed.
- Running nginx and HAProxy both on port 80 on the same host without planning who owns the port.

### Key ideas
- A HAProxy file has `global`, `defaults`, and then `frontend` and `backend` sections.
- A frontend listens and routes; a backend lists servers and the `balance` algorithm.
- `mode http` reads HTTP; `mode tcp` forwards connections of any protocol.
- `server` lines carry the address and options such as `check`; `timeout` lines control waiting.
- Validate with `haproxy -c -f`, then reload.

### Key terms
- **Frontend**: the HAProxy section that accepts client connections.
- **Backend**: the HAProxy section that lists the servers to send traffic to.
- **`balance`**: the setting that chooses the balancing algorithm.
- **`mode tcp` / `mode http`**: whether HAProxy forwards raw connections or understands HTTP.

## Lesson 4: Health checks

A load balancer that keeps sending requests to a dead server makes an outage worse: one request in two fails, even though a healthy server is waiting. The balancer has to find out which backends work and stop using the others, without anyone telling it. A **health check** is how it finds out. By the end of this lesson you can set up both kinds of check in HAProxy and nginx, choose a check that tests something meaningful, and tune it so that it neither misses a failure nor reacts to a single slow answer.

### Passive and active checks

There are two ways to judge a backend. A **passive** check watches real traffic: if a backend refuses connections or fails to answer some requests, the proxy marks it as unavailable for a while and stops sending traffic there. It needs no extra requests, but it learns about a failure only because a real user's request hit it. An **active** check works on a timer: the proxy sends its own small test request to every backend, say every five seconds, whether or not users are around, and marks a backend down when the test fails. It finds failures before users do and sees a backend recover.

The two programs differ here. HAProxy does active checks with the `check` keyword on a `server` line. Open-source nginx does passive checks, set by `max_fails` and `fail_timeout` on its `server` lines; active checks are a feature of the commercial NGINX Plus.

### The diagram

The diagram shows HAProxy with two backends, `web1` and `web2`. Follow the two kinds of arrow. The blue arrows are client requests that HAProxy hands out. The amber arrows are the health checks, `GET /health`, that HAProxy sends to each backend on its own. Watch what happens when the application on `web2` stops: its checks start to fail, HAProxy marks it DOWN after the configured number of failures, and from then on all the client requests go to `web1`. When the application on `web2` returns, successful checks bring the server back, and requests are shared again.

{{visual:haproxy-health-check}}

### What a good check tests

A check is only as good as what it tests. A plain TCP check, which is HAProxy's default when `check` is present, succeeds if the port accepts a connection. That proves the process is running but not that the application works: a program stuck in a loop or unable to reach its database still accepts connections. An HTTP check requests a path such as `/health` and expects a good status, which proves the application answers. A good `/health` endpoint is cheap, since every balancer asks it every few seconds, and honest about what the application needs, so it reports failure when the application could not serve a real request. One that always returns `200` tests nothing, and one that runs a heavy database query for every check can itself cause a slowdown.

### Tuning the timing

Three settings control how quickly a decision is made:

| Setting | Meaning | HAProxy default |
| --- | --- | --- |
| `inter` | Time between checks | 2 seconds |
| `fall` | Consecutive failures before the server is marked down | 3 |
| `rise` | Consecutive successes before it is marked up again | 2 |

Short intervals and a low `fall` find failures quickly, but a `fall` of 1 means one slow answer takes a healthy server out of service. Long intervals are gentler but leave users on a dead server for longer. With `inter 5s fall 3`, a failed backend is detected after about fifteen seconds, which is a reasonable balance for many services. Also remember that the checks are made by every balancer, so ten balancers checking five servers every second is fifty requests a second of pure overhead.

### Configuring the checks

HAProxy with an HTTP check on `/health`:

```haproxy
backend app_servers
    balance leastconn
    option httpchk GET /health
    http-check expect status 200
    server app1 10.0.0.11:8080 check inter 5s fall 3 rise 2
    server app2 10.0.0.12:8080 check inter 5s fall 3 rise 2
```

`option httpchk GET /health` makes the check an HTTP request for that path, `http-check expect status 200` defines success as a `200` response, and `check inter 5s fall 3 rise 2` switches the checks on with the timing from the table. nginx's passive version goes on the `server` lines of the upstream:

```nginx
upstream app_backends {
    server 10.0.0.11:8080 max_fails=3 fail_timeout=30s;
    server 10.0.0.12:8080 max_fails=3 fail_timeout=30s;
}
```

Here, three failed attempts within 30 seconds mark the server unavailable for 30 seconds, after which nginx tries it again. By default nginx counts one failure (`max_fails=1`) and uses 10 seconds, so set these values on purpose.

### Removing a server on purpose

Health checks also help with planned work. Before updating a backend, you want the balancer to stop sending it new requests but let current ones finish. That is called **draining**. HAProxy supports it through its runtime API, a management socket that you enable with a `stats socket` line in the `global` section. The command `set server app_servers/app1 state drain` stops new requests to `app1` while existing ones finish, and `state ready` puts it back. Draining before a restart means no visitor sees an error because of your maintenance. The routine is short: drain the server, wait until its current connections have finished, update or restart it, check that its `/health` answers and put it back. Doing one backend at a time keeps the service up throughout.

### In practice

- You test failover by stopping the application on one backend, `sudo systemctl stop myapp`, and repeating `curl http://10.0.0.10/` against the balancer. Answers continue from the other server. After about `fall` times `inter`, the HAProxy statistics show the stopped server as DOWN.
- You start the service again. After `rise` successful checks, the server is marked UP and takes traffic again, which you confirm from the repeated `curl` answers.
- A health endpoint reports `200` while the database is unreachable. You change it so it opens one cheap database connection, and now a database outage removes the server from rotation instead of serving errors.

### Common mistakes

- A health check that only tests the port. The process can be listening and still be unable to serve anything useful.
- A `/health` endpoint that is so heavy it loads the database on every check from every balancer.
- Setting `fall` to 1 so one slow response removes a healthy server.

### Key ideas
- A passive check judges real traffic; an active check sends its own requests on a timer.
- HAProxy uses `check` for active checks; open-source nginx offers passive `max_fails` and `fail_timeout`.
- An HTTP check on `/health` proves more than an open port does.
- `inter`, `fall` and `rise` control how fast a server is removed and restored.
- Draining takes a server out of rotation without cutting existing connections.

### Key terms
- **Health check**: a test the proxy runs to decide whether a backend can receive traffic.
- **Active check**: the proxy sends its own test requests.
- **Passive check**: the proxy judges backends by how real requests went.
- **Draining**: letting existing connections finish while sending no new ones.

## Lesson 5: TLS termination

So far the example service speaks plain HTTP. Browsers warn about that, search engines prefer HTTPS, and anything typed into a form can be read on the way. With two backends the question is where to put the encryption. Putting it on each backend means two certificates to install and renew. **TLS termination** puts it on the proxy: the proxy holds the certificate, completes the encrypted connection with the visitor, decrypts the request and passes plain HTTP to the backends over the private network. By the end of this lesson you can get a certificate, configure both nginx and HAProxy to use it, redirect plain HTTP to HTTPS, and keep the certificate renewed.

### What the proxy needs

TLS needs two files that you met in the encryption and certificates module: a **certificate**, a signed document that ties the name `app.example.com` to a public key, and the matching **private key**. Both live on the proxy and nowhere else. The private key is the secret that proves the proxy is who it says, so it must be readable only by root or the proxy's own user.

A free certificate comes from **Let's Encrypt**, a certificate authority that issues certificates automatically. The usual client is `certbot`. Let's Encrypt must first confirm that you control the name, which it normally does by making a request to port 80 of the server, so port 80 must be reachable from the internet while you ask. For example, `sudo certbot certonly --standalone -d app.example.com` obtains a certificate if nothing else is using port 80, and `--nginx` or `--webroot` do the same through a running server. The files are written to `/etc/letsencrypt/live/app.example.com/`. Certificates are valid for a limited time (90 days at the time of writing; Let's Encrypt has announced that this will shrink to 45 days by 2028), so renewal has to be automatic: certbot installs a timer that renews them.

### nginx terminating TLS

The configuration below has two `server` blocks. The first answers on port 80 and redirects everything to the HTTPS address, so clients who type the plain address end up on the secure one. The second listens on port 443 with `ssl`, names the certificate and key, allows only TLS 1.2 and 1.3, and proxies to the backends.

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

`fullchain.pem` contains the server certificate followed by the intermediate certificates that browsers need to verify it, and `privkey.pem` is the private key. The `301` redirect is permanent, and `$request_uri` keeps the path the client asked for. The header `X-Forwarded-Proto` tells the backend that the visitor used HTTPS. This matters because the backend receives plain HTTP from the proxy: without the header, an application may build links with `http://` or refuse to set secure cookies. Disabling protocols older than TLS 1.2 matters too, since the older versions have known weaknesses.

### HAProxy terminating TLS

HAProxy wants the certificate chain and the key in one file, so you join them. The file contains a private key, so protect it:

```bash
sudo cat /etc/letsencrypt/live/app.example.com/fullchain.pem \
         /etc/letsencrypt/live/app.example.com/privkey.pem \
  | sudo tee /etc/haproxy/certs/app.pem > /dev/null
sudo chmod 600 /etc/haproxy/certs/app.pem
```

Joining the files is a step people forget, and HAProxy refuses to start with a certificate file that lacks the key. Then the frontend binds port 443 with `ssl crt` pointing at that file, and redirects port 80 traffic unless the connection already used TLS:

```haproxy
frontend web_in
    bind *:80
    bind *:443 ssl crt /etc/haproxy/certs/app.pem
    http-request redirect scheme https unless { ssl_fc }
    default_backend app_servers
```

The condition `{ ssl_fc }` is true when the client connection used SSL/TLS, so `unless { ssl_fc }` redirects only plain connections.

### Renewal is part of the setup

Certbot renews the files in `/etc/letsencrypt/live/` on its own, but the proxy keeps the old certificate in memory until you tell it otherwise, and HAProxy's combined file is a separate copy. Both problems have one solution: a **deploy hook**, a script that certbot runs after each successful renewal. For nginx the hook is `systemctl reload nginx`. For HAProxy it rebuilds the combined file and reloads the service. A hook can be given on the command line with `--deploy-hook`, or placed as an executable script in `/etc/letsencrypt/renewal-hooks/deploy/`. Without it, the site keeps serving the old certificate until it expires and browsers show a security error. Test the whole process before it matters: `sudo certbot renew --dry-run` simulates a renewal without changing anything.

### What termination means for security

Once the proxy decrypts the traffic, the leg between the proxy and the backends is plain HTTP. On a private network that only your servers share, this is a common and acceptable choice. If that network is shared with others, or rules require encryption everywhere, the proxy can encrypt again to the backends, using `proxy_pass https://...` in nginx or the `ssl` option on HAProxy `server` lines, with a certificate the proxy can verify. Whatever you choose, write it down, because the next person who reads the configuration needs to know that the plain-HTTP leg is deliberate and not an oversight.

### In practice

- You check what a visitor sees with `openssl s_client`. `-servername` sends the host name so the right certificate is chosen, and `openssl x509` prints its name and dates:

```bash
openssl s_client -connect app.example.com:443 -servername app.example.com </dev/null 2>/dev/null | openssl x509 -noout -dates -subject
```

The `notAfter` date tells you when the certificate expires.

- A user reports a certificate warning in the morning. `certbot renew --dry-run` passes, but the renewed certificate was never loaded. You add a deploy hook that reloads the proxy and run the hook once by hand.
- The application shows a login page that loops. It sees plain HTTP from the proxy and keeps redirecting to HTTPS. You add the `X-Forwarded-Proto` header and configure the application to trust it.

### Common mistakes

- Letting a certificate expire because renewal was never tested. Run `sudo certbot renew --dry-run`.
- Leaving the private key world-readable.
- Forgetting that HAProxy needs a reload to pick up a renewed certificate.

### Key ideas
- TLS termination ends the encrypted connection at the proxy, so one certificate serves all backends.
- The certificate and private key stay on the proxy, with the key readable only by its owner.
- Let's Encrypt and `certbot` issue free certificates and renew them on a timer; a deploy hook loads them into the proxy.
- Redirect port 80 to 443 and pass `X-Forwarded-Proto` so backends know the client used HTTPS.
- Allow only TLS 1.2 and 1.3; re-encrypt to the backends when the private network is not trusted.

### Key terms
- **TLS termination**: ending the encrypted client connection at the proxy.
- **Certificate**: a signed document that ties a host name to a public key.
- **Let's Encrypt**: a free certificate authority that issues certificates automatically.
- **Deploy hook**: a script certbot runs after a successful renewal.
- **`X-Forwarded-Proto`**: a header telling the backend whether the client used HTTP or HTTPS.
