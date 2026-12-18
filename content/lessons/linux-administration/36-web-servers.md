# Module 36: Web Servers

A web server answers HTTP requests with files or with output from an application. It is one of the most common jobs a Linux server does, and one of the most common tickets a junior administrator gets: "publish this site". This module teaches how a web server works, how to install nginx or Apache, how to host more than one site on a server, how to serve a site over HTTPS, and how to read the logs when something goes wrong.

## Lesson 1: How a web server works

A web server is a program that listens on a port, reads a request from a client and sends back a response.

### Key ideas
- A browser or `curl` opens a TCP connection to port **80** (HTTP) or **443** (HTTPS) and sends a **request**: a method such as `GET`, a path such as `/index.html`, and **headers** such as `Host`.
- The server sends a **response**: a **status code**, headers and a body. Codes you will see daily: `200` OK, `301` and `302` redirects, `403` forbidden, `404` not found, `500` server error and `502` bad gateway.
- A **static** site is plain files (HTML, CSS, images) that the server reads from disk. A **dynamic** site is built by an application, and the web server often passes requests to it. Passing requests on is called a **reverse proxy**.
- The folder the server reads files from is the **document root**. A request for `/about.html` is answered with `about.html` inside the document root.
- The two most common servers on Linux are **nginx** and **Apache HTTP Server**. Both are packages and both run as services under systemd. nginx is event-driven and is often used as a reverse proxy and for static files. Apache has a very large set of modules and is configured with `.conf` files, and optionally per-directory `.htaccess` files.
- Ports below 1024 are privileged, so the server starts as root to open port 80 or 443, then runs its worker processes as an unprivileged user: `www-data` on Debian and Ubuntu, `nginx` or `apache` on Red Hat family systems.
- The service name differs by distribution. Apache is `apache2` on Debian and Ubuntu, and `httpd` on RHEL and its relatives.

### In practice
- Make a request by hand and read the status line and headers:

```bash
curl -I http://localhost/
```

- Follow a redirect and show only the final status:

```bash
curl -sIL -o /dev/null -w '%{http_code} %{url_effective}\n' http://localhost/
```

- Check which process is listening on the web ports:

```bash
sudo ss -tlnp | grep -E ':(80|443)\b'
```

- Look at the response headers to learn which server answered, from the `Server:` line.

### Common mistakes
- Testing only from the server itself and forgetting that a firewall can still block other clients.
- Confusing "the service is running" with "the site works". A running server can still return `404` or `403`.
- Running two web servers on one machine without noticing, so the second one fails to start because port 80 is taken.
- Expecting the same service name and paths on every distribution.

### Key terms
- **HTTP**: the protocol a browser uses to ask a server for pages and files.
- **Document root**: the folder a web server reads site files from.
- **Status code**: the three-digit number in a response that says what happened.
- **Reverse proxy**: a server that passes client requests to another server and returns the answer.
- **Static site**: a site made only of files that are sent as they are.

## Lesson 2: Installing nginx or Apache

Installing a web server is one package and one service. The distribution decides the file locations.

### Key ideas
- On **Debian and Ubuntu** the packages are `nginx` and `apache2`. On **RHEL, Rocky and AlmaLinux** they are `nginx` and `httpd`. A Debian-family package usually starts the service as soon as it is installed. A Red Hat family package does not, so you enable and start it yourself.
- Main configuration files:
  - nginx: `/etc/nginx/nginx.conf`, which includes other files. On Debian and Ubuntu, site files live in `/etc/nginx/sites-available/` and are enabled by linking them into `/etc/nginx/sites-enabled/`. On Red Hat family systems they are `.conf` files in `/etc/nginx/conf.d/`.
  - Apache on Debian and Ubuntu: `/etc/apache2/apache2.conf`, with `sites-available/`, `sites-enabled/`, `mods-available/` and `mods-enabled/`, managed with `a2ensite`, `a2dissite`, `a2enmod` and `a2dismod`.
  - Apache on Red Hat family systems: `/etc/httpd/conf/httpd.conf` and `.conf` files in `/etc/httpd/conf.d/`.
- The default document root is `/var/www/html` for Apache on both families and for nginx on Debian and Ubuntu. nginx on Red Hat family systems defaults to `/usr/share/nginx/html`. For your own site, create a separate folder such as `/var/www/example` or `/srv/www/example`.
- **Always test the configuration before reloading it.** A syntax error in a reload is refused when you test first, so the running site stays up. Use `nginx -t` or `apachectl configtest` (`apache2ctl configtest` on Debian family).
- **Reload** applies new configuration without dropping connections. **Restart** stops and starts the service. Prefer `systemctl reload`.
- The web server's user needs permission to read the site files, and the folders above them need the execute bit so they can be entered. On a system with SELinux enforcing (the Red Hat default), files also need the right label, `httpd_sys_content_t`.
- Open the ports in the firewall, or clients outside the server cannot connect.

### In practice
- Install, enable and start nginx on Ubuntu or Debian:

```bash
sudo apt update
sudo apt install nginx
sudo systemctl enable --now nginx
```

- The same on a Red Hat family system, with the firewall opened and the label set:

```bash
sudo dnf install nginx
sudo systemctl enable --now nginx
sudo firewall-cmd --permanent --add-service=http --add-service=https
sudo firewall-cmd --reload
```

- Create a document root and a first page, readable by the server:

```bash
sudo mkdir -p /var/www/example
echo '<h1>It works</h1>' | sudo tee /var/www/example/index.html
sudo chmod -R o+rX /var/www/example
```

- On a system with SELinux, apply the correct label to a folder outside the default location:

```bash
sudo semanage fcontext -a -t httpd_sys_content_t '/srv/www(/.*)?'
sudo restorecon -Rv /srv/www
```

- Test, reload and check the service:

```bash
sudo nginx -t
sudo systemctl reload nginx
systemctl status nginx --no-pager
```

- On Ubuntu with `ufw`, allow web traffic with `sudo ufw allow 'Nginx Full'` (the profile opens ports 80 and 443), or `sudo ufw allow 80,443/tcp`.

### Common mistakes
- Editing configuration and restarting without running the test first.
- Putting files in a folder the web server user cannot read, which gives `403 Forbidden`.
- On SELinux systems, moving files with `mv` from a home directory and keeping the wrong label.
- Forgetting the firewall, so the page loads on the server but not from other machines.
- Installing both nginx and Apache with default settings and fighting over port 80.

### Key terms
- **Package**: software installed and updated through `apt` or `dnf`.
- **Reload**: apply new configuration without stopping the service.
- **`nginx -t`**: test the nginx configuration for errors.
- **`sites-available` and `sites-enabled`**: the Debian layout where a site is switched on by linking its file.
- **SELinux label**: the security context that decides whether a process may read a file.

## Lesson 3: Virtual hosts and server blocks

One server can host many sites. The server picks which site answers by looking at the name in the request.

### Key ideas
- In **name-based virtual hosting**, several sites share one IP address and port. The client sends the site name in the `Host` header (and, for HTTPS, in the TLS **SNI** field), and the server matches it against its configuration.
- nginx calls a site a **server block** and Apache calls it a **virtual host**. Both define a name, a document root and options.
- nginx directives you will use first: `listen`, `server_name`, `root`, `index` and `location`. A minimal site:

```nginx
server {
    listen 80;
    server_name www.example.test example.test;

    root /var/www/example;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
```

- The Apache equivalent is a `<VirtualHost>`:

```apache
<VirtualHost *:80>
    ServerName www.example.test
    ServerAlias example.test
    DocumentRoot /var/www/example

    <Directory /var/www/example>
        Require all granted
    </Directory>
</VirtualHost>
```

- If no name matches, the server uses a **default site**: in nginx, the first server block for that port or the one marked `default_server`; in Apache, the first virtual host loaded. Visitors who use the bare IP address or a wrong name see that default site, so make the default a plain page or an error, not a real site.
- On Debian and Ubuntu, nginx sites are enabled with a link and Apache sites with `a2ensite`. On Red Hat family systems, drop the file into `conf.d`.
- A name has to reach the server first. In a lab, point a name at the server with a line in `/etc/hosts`, or use `curl --resolve`, instead of a real DNS record. Use the reserved `.test` or `example.com` names for practice so you never collide with a real site.

### In practice
- Enable an nginx site on Ubuntu:

```bash
sudo nano /etc/nginx/sites-available/example
sudo ln -s /etc/nginx/sites-available/example /etc/nginx/sites-enabled/example
sudo nginx -t && sudo systemctl reload nginx
```

- Enable an Apache site on Ubuntu:

```bash
sudo a2ensite example.conf
sudo apache2ctl configtest && sudo systemctl reload apache2
```

- Test a site name without touching DNS:

```bash
curl --resolve www.example.test:80:127.0.0.1 http://www.example.test/
curl -H 'Host: www.example.test' http://127.0.0.1/
```

- Show the whole configuration nginx has loaded, including every included file:

```bash
sudo nginx -T | less
```

### Common mistakes
- Two blocks with the same `server_name` and port, which nginx warns about and then ignores one of.
- Forgetting `ServerName` or `server_name`, so the site only answers as the default.
- Writing the file in `sites-available` and forgetting to link or enable it.
- Using a real company domain in a lab and testing against the live site by accident.
- Leaving the stock "Welcome to nginx" page as the default site on a public server.

### Key terms
- **Virtual host**: one site defined inside a server that hosts several (Apache's term).
- **Server block**: the nginx name for one site.
- **`Host` header**: the request header that says which site the client wants.
- **SNI**: the TLS field that carries the site name before encryption starts.
- **Default site**: the site that answers when no name matches.

## Lesson 4: HTTPS with certificates and Let's Encrypt

HTTPS is HTTP inside TLS. It encrypts the traffic and lets the client check it is talking to the right server.

### Key ideas
- A **certificate** ties a public key to one or more names. A **certificate authority** (CA) signs it, and browsers trust a built-in list of CAs. The server also holds the matching **private key**, which must stay secret.
- The server sends its certificate and any **intermediate** certificates, called the **chain**. If the intermediates are missing, some clients report the site as untrusted. In files this means using the **full chain** file, not the bare certificate.
- **Let's Encrypt** is a free public CA. It issues certificates only after proving you control the name, usually through the **ACME** protocol with the `certbot` client. For the standard HTTP check the name must resolve in public DNS to your server, and port 80 must be reachable from the internet. A `.test` name or a private server cannot get a public certificate.
- Let's Encrypt certificates last 90 days and are renewed automatically. The `certbot` package installs a systemd timer or cron job for this, and `sudo certbot renew --dry-run` checks that renewal will work.
- For a lab or an internal service, you can create a **self-signed** certificate. It encrypts traffic but nobody trusts it by default, so browsers warn. For internal sites, many organisations run their own private CA instead.
- Certbot keeps its files in `/etc/letsencrypt/live/<name>/`: `fullchain.pem` (certificate plus chain) and `privkey.pem` (the key).
- A typical HTTPS server block listens on 443 with TLS, and a second block on port 80 sends everyone to HTTPS with a permanent redirect:

```nginx
server {
    listen 80;
    server_name www.example.test;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name www.example.test;

    ssl_certificate     /etc/ssl/example/fullchain.pem;
    ssl_certificate_key /etc/ssl/example/privkey.pem;

    root /var/www/example;
    index index.html;
}
```

- In Apache, enable the module with `a2enmod ssl` and use `SSLEngine on`, `SSLCertificateFile` and `SSLCertificateKeyFile` in a `<VirtualHost *:443>`. A port 80 host can use `Redirect permanent / https://www.example.test/`.

### In practice
- Get and install a certificate for a real public name on Ubuntu with nginx (certbot's nginx plugin edits the configuration for you):

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d www.example.com -d example.com
sudo certbot renew --dry-run
```

- Create a self-signed certificate for a lab name:

```bash
sudo mkdir -p /etc/ssl/example
sudo openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout /etc/ssl/example/privkey.pem -out /etc/ssl/example/fullchain.pem \
  -subj '/CN=www.example.test' -addext 'subjectAltName=DNS:www.example.test'
sudo chmod 600 /etc/ssl/example/privkey.pem
```

- Test the HTTPS site and the redirect. `-k` skips trust checks, which is only acceptable for a self-signed lab certificate:

```bash
curl -kI --resolve www.example.test:443:127.0.0.1 https://www.example.test/
curl -I  --resolve www.example.test:80:127.0.0.1  http://www.example.test/
```

- Inspect the certificate a server presents, including its dates:

```bash
openssl s_client -connect 127.0.0.1:443 -servername www.example.test </dev/null 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates
```

### Common mistakes
- Letting a certificate expire because renewal was never tested.
- Making the private key readable by everyone, or copying it into a ticket or a repository.
- Installing only the certificate and not the full chain.
- Requesting a certificate before the DNS record exists or while port 80 is blocked.
- Training users to click through certificate warnings, or using `curl -k` against a production site.
- Serving the same content on port 80 and 443 without a redirect, so users stay on plain HTTP.

### Key terms
- **TLS**: the protocol that encrypts HTTP and proves the server's identity.
- **Certificate authority**: an organisation that signs certificates that clients trust.
- **Private key**: the secret half of a certificate's key pair.
- **Chain**: the server certificate plus the intermediates that link it to a trusted root.
- **ACME**: the protocol Let's Encrypt uses to issue and renew certificates automatically.
- **Self-signed certificate**: a certificate signed by its own key, not by a trusted CA.

## Lesson 5: Reading access and error logs

When a site misbehaves, the web server's logs usually say why, and they say it in two places.

### Key ideas
- The **access log** has one line per request. The **error log** records problems: configuration errors, permission failures, missing files and failed connections to a back-end application.
- Default locations:
  - nginx: `/var/log/nginx/access.log` and `/var/log/nginx/error.log`.
  - Apache on Debian and Ubuntu: `/var/log/apache2/access.log` and `error.log`.
  - Apache on Red Hat family systems: `/var/log/httpd/access_log` and `error_log`.
- The common default access line (called the **combined** format) shows the client address, the time, the request, the status code, the size, the referrer and the user agent:

```text
203.0.113.25 - - [16/Dec/2026:12:10:41 +0000] "GET /about.html HTTP/1.1" 200 1532 "-" "Mozilla/5.0"
```

- In that format the status code is the ninth space-separated field, which makes quick counts with `awk` easy.
- The error log gives the reason for a failure. Two lines you will recognise: a `403` caused by permissions shows `Permission denied` and the file path, and a missing page shows `No such file or directory`. A `502 Bad Gateway` in a reverse proxy means the back end did not answer correctly, so look for `connect() failed` or `Connection refused`.
- Start-up failures never reach the site logs. For those, read the journal with `journalctl -u nginx` or `journalctl -u apache2`.
- On SELinux systems, a `403` with correct file permissions often points to a wrong label. The denial appears in `/var/log/audit/audit.log`.
- Logs are rotated by `logrotate`, so older logs are in compressed `.gz` files such as `access.log.2.gz`, readable with `zcat` or `zgrep`.
- Client addresses in logs can be personal data. Keep access to logs limited, and do not paste them in public.

### In practice
- Watch requests arrive while you test:

```bash
sudo tail -f /var/log/nginx/access.log /var/log/nginx/error.log
```

- Count responses by status code:

```bash
sudo awk '{print $9}' /var/log/nginx/access.log | sort | uniq -c | sort -rn
```

- Find the most requested paths and the pages returning `404`:

```bash
sudo awk '{print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head
sudo awk '$9 == 404 {print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head
```

- Read the last errors, and the service's own messages after a failed reload:

```bash
sudo tail -n 20 /var/log/nginx/error.log
sudo journalctl -u nginx --since '10 minutes ago' --no-pager
```

- Search the compressed older logs:

```bash
sudo zgrep ' 500 ' /var/log/nginx/access.log.*.gz
```

### Common mistakes
- Reading only the access log, which says that a request failed but not why.
- Ignoring a growing log until the disk fills, when rotation is not working.
- Using `awk` field numbers on a custom log format without checking the format first.
- Treating all `404` lines as attacks. Many are broken links or browsers asking for `favicon.ico`.
- Restarting the service over and over without reading the error that explains the failure.

### Key terms
- **Access log**: a record of every request the server handled.
- **Error log**: a record of problems the server met.
- **Combined format**: the standard access log line layout with referrer and user agent.
- **Log rotation**: moving old logs aside, compressing them and deleting the oldest on a schedule.
- **502 Bad Gateway**: a proxy's response when the server behind it fails.

## Lesson 6: Tuning workers and connections and reading 502 and 504 errors

A web server that works for one visitor can fail under load. Tuning means matching the server's limits to the hardware, and reading 502 and 504 errors means knowing which part of the chain broke.

### Key ideas
- nginx uses a small number of **worker processes**, each handling many connections with an event loop. `worker_processes auto;` starts one per CPU core, which is a good default.
- The most connections nginx can hold is roughly `worker_processes` multiplied by `worker_connections`. When nginx proxies, every client connection also uses a connection to the backend, so the practical number of clients is lower.
- Each connection uses a file descriptor, so the limits `worker_rlimit_nofile` (nginx) and `LimitNOFILE` (systemd) must be high enough. The message `worker_connections are not enough` or `Too many open files` in the error log points here.
- **Keepalive** reuses a connection for several requests. A short `keepalive_timeout` frees connections quickly, and a long one saves handshakes. Keepalive to a backend (`keepalive` in an `upstream` block) reduces connection set-up cost.
- Apache chooses a model with its **MPM** (multi-processing module). `event` is the usual choice. Its limits include `ServerLimit`, `ThreadsPerChild` and `MaxRequestWorkers`. When all workers are busy, new requests wait and then time out.
- A **502 Bad Gateway** means the proxy got no valid response from the backend: the backend is down, refused the connection, crashed, or answered with something invalid.
- A **504 Gateway Timeout** means the backend did not answer within the proxy's time limit. It is usually slow, overloaded or stuck, not stopped.
- A **503 Service Unavailable** often means the server is overloaded or has no healthy backend.
- The error log gives the cause, and the access log gives the status codes. Start with both, around the time of the failure.
- Raising a timeout hides a slow backend. Find out why it is slow first.

### In practice
- Check how many cores the server has and what the current nginx limits are:

```bash
nproc
grep -E 'worker_processes|worker_connections|worker_rlimit_nofile' /etc/nginx/nginx.conf
```

- A starting point for the main context of `nginx.conf` (these are numbers to adjust and measure, not rules):

```bash
worker_processes auto;
worker_rlimit_nofile 65535;

events {
    worker_connections 4096;
}

http {
    keepalive_timeout 30s;
}
```

- Check the configuration and reload without dropping connections:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

- Compare the limit nginx is running with against what you set. Look at a worker process:

```bash
cat /proc/$(pgrep -f 'nginx: worker' | head -1)/limits | grep 'open files'
```

- Count the status codes in the access log to see how common 502 and 504 errors are:

```bash
sudo awk '{print $9}' /var/log/nginx/access.log | sort | uniq -c | sort -rn
```

- Find the cause of a 502 in the error log. Typical lines are `connect() failed (111: Connection refused)` (nothing listening) and `upstream prematurely closed connection` (backend crashed):

```bash
sudo grep -E 'upstream|connect\(\)' /var/log/nginx/error.log | tail -20
```

- Check whether the backend is actually running and listening:

```bash
sudo ss -tlnp | grep -E ':8080|:9000'
systemctl status app.service
```

- Find a 504 by looking at timeouts in the error log (`upstream timed out`), then at how long the backend takes. This `curl` format shows the time to the first byte:

```bash
curl -s -o /dev/null -w 'ttfb=%{time_starttransfer}s total=%{time_total}s\n' http://127.0.0.1:8080/slow-page
```

- Set proxy timeouts only after you understand the delay. These are nginx's defaults of 60 seconds, written out:

```bash
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_connect_timeout 60s;
    proxy_read_timeout 60s;
}
```

- On Apache with the event MPM, check the worker limit when requests queue. The error log mentions `server reached MaxRequestWorkers setting`:

```bash
sudo grep -i MaxRequestWorkers /var/log/apache2/error.log /var/log/httpd/error_log 2>/dev/null
```

### Common mistakes
- Setting `worker_connections` very high without raising the file descriptor limit.
- Raising `proxy_read_timeout` to stop 504 errors when the backend query is simply too slow.
- Reading a 502 as a web server fault when the backend has crashed or is not listening.
- Forgetting that with SELinux enforcing, nginx may be blocked from connecting to a backend port. On RHEL-family systems check `sudo ausearch -m avc -ts recent` and the `httpd_can_network_connect` boolean.
- Changing several limits at once, so you cannot tell which one helped.
- Tuning without a load test or real figures from the logs.

### Key terms
- **Worker process**: an nginx process that handles client connections.
- **worker_connections**: the maximum connections each nginx worker can hold open.
- **Keepalive**: reusing one connection for several requests.
- **MPM**: Apache's multi-processing module, which sets how it handles concurrent requests.
- **502 Bad Gateway**: the proxy received no valid response from the backend.
- **504 Gateway Timeout**: the proxy gave up waiting for the backend.
- **Upstream**: the backend server a proxy forwards requests to.
