# Module 36: Web Servers

A web server answers HTTP requests with files or with output from an application. It is one of the most common jobs a Linux server does, and one of the most common tickets a junior administrator gets: "publish this site". This module teaches how a web server works, how to install nginx or Apache, how to host more than one site on a server, how to serve a site over HTTPS, and how to read the logs when something goes wrong.

## Lesson 1: How a web server works

Almost everything you do in a browser starts with a program on a distant computer that answers a request. That program is a web server, and on Linux it is one of the most common jobs a machine does. Before you install or tune one, you need a clear picture of what actually travels between the browser and the server, because every later problem, from a missing page to a certificate warning, is a problem at some step of that conversation. By the end of this lesson you will be able to describe a request and a response, tell static sites from dynamic ones, name the two main Linux web servers, and test a server by hand.

### What happens when you open a page

Suppose you type `http://www.example.test/about.html` into a browser. The browser first turns the name into an IP address, then opens a TCP connection to that address. The port is **80** for plain HTTP and **443** for HTTPS, unless the address says otherwise. Over the connection it sends a **request**. The request has a method, which says what the client wants to do (`GET` means "give me this"), a path (`/about.html`), and **headers**, which are extra lines of information. One header, `Host: www.example.test`, names the site the client wants. Later in this module you will see why that header matters so much.

The web server reads the request, decides what to do, and sends back a **response**. A response has a **status code**, headers, and a body. The status code is a three-digit number that tells the client what happened, and you will meet a handful of them daily. `200` means success, and the body holds the page. `301` and `302` are redirects, telling the client to ask somewhere else. `403` means the server understood but refuses, usually because of file permissions. `404` means nothing exists at that path. `500` means the server or its application failed, and `502` means a server in the middle got a bad answer from the one behind it. The first digit gives the family: 2 for success, 3 for redirects, 4 for a mistake by the client, 5 for a failure on the server.

### Static and dynamic sites

A **static** site is made of ready-made files: HTML pages, stylesheets, images. When a request comes in, the server finds the file on disk and sends it unchanged. The folder it reads from is called the **document root**. If the document root is `/var/www/example`, then a request for `/about.html` is answered with the file `/var/www/example/about.html`, and a request for `/` is answered with that folder's default file, usually `index.html`.

A **dynamic** site builds each page when it is asked for. A shop shows your basket; a wiki shows the latest edit. A program written in Python, PHP, Java or another language does that work. The web server usually does not run that program itself. It forwards the request to it and passes the answer back to the visitor, which makes it a **reverse proxy**: a server that stands in front of another server, accepts requests on its behalf and returns the reply. Reverse proxying is why one web server can sit in front of many applications, and also why a failing application shows up as an error on the web server, which lesson 6 explains.

### nginx and Apache

Two programs serve most Linux websites. **nginx** (pronounced "engine x") is event-driven: a few worker processes each handle thousands of connections at once, which makes it efficient for static files and as a reverse proxy. **Apache HTTP Server** has a long history and a very large set of modules that add features, and it can read per-directory `.htaccess` files so that individual folders carry their own settings. Both are ordinary packages, both run as services under systemd, and both are configured with text files. Many sites run nginx in front and Apache or an application behind it. You will see both in this module, because you will meet both at work.

### Ports, privileges and users

Ports below 1024 are **privileged**: only root may open them. A web server therefore starts as root, opens port 80 and 443, and then hands the work to **worker processes** running as an ordinary account with few rights. That account is `www-data` on Debian and Ubuntu, and `nginx` or `apache` on Red Hat family systems. If an attacker takes over a worker through a flaw in the site, they gain only that account's rights, not root's. It also explains an everyday problem: the workers can only serve files that account is allowed to read.

Names differ between distributions, and this causes many mistakes. Apache's package and service are called `apache2` on Debian and Ubuntu and `httpd` on Red Hat, Rocky and AlmaLinux. File locations differ too, as lesson 2 shows. When a guide's commands do not work, check which family it was written for.

### Testing with curl

You do not need a browser to test a web server. The command `curl` makes a request and prints the answer. `curl -I http://localhost/` sends a request asking for headers only and prints the status line and headers, which tells you the status code and which program answered (the `Server:` header). Testing from the server itself proves the server works. It does not prove that other machines can reach it, because a firewall may still block port 80, so test from another machine as well.

### In practice

- Make a request by hand and read the status line and headers:

```bash
curl -I http://localhost/
```

The first line, for example `HTTP/1.1 200 OK`, is the verdict; the `Server:` line names the program.

- Follow a redirect and show only the final status:

```bash
curl -sIL -o /dev/null -w '%{http_code} %{url_effective}\n' http://localhost/
```

`-L` follows redirects, `-s` silences the progress meter, and `-w` prints the final code and URL.

- Check which process is listening on the web ports:

```bash
sudo ss -tlnp | grep -E ':(80|443)\b'
```

If nothing is listed, no server is running. If two programs fight for port 80, the second one fails to start.

### Common mistakes

- Testing only from the server itself and forgetting that a firewall can still block other clients.
- Confusing "the service is running" with "the site works". A running server can still return `404` or `403`.
- Running two web servers on one machine without noticing, so the second one fails to start because port 80 is taken.
- Expecting the same service name and paths on every distribution.

### Key ideas

- A request has a method, a path and headers; a response has a status code, headers and a body.
- Status code families: 2 success, 3 redirect, 4 client mistake, 5 server failure.
- Static sites serve files from the document root; dynamic sites are built by an application, often behind a reverse proxy.
- nginx and Apache are the two main servers; both run as systemd services.
- The server opens privileged ports as root, then serves as an unprivileged user.
- `curl -I` is the quickest test; test from another machine too.

### Key terms

- **HTTP**: the protocol a browser uses to ask a server for pages and files.
- **Document root**: the folder a web server reads site files from.
- **Status code**: the three-digit number in a response that says what happened.
- **Reverse proxy**: a server that passes client requests to another server and returns the answer.
- **Static site**: a site made only of files that are sent as they are.

## Lesson 2: Installing nginx or Apache

Installing a web server is one package and one service. What takes care is everything around it: knowing where the files are on your distribution, testing a change before it goes live, and letting the server read the site and clients reach it. This lesson walks through installation and the first working page on both Debian-family and Red Hat-family systems, and explains the habits that stop a small edit from taking a site down.

### Packages and services on the two families

On **Debian and Ubuntu** the packages are `nginx` and `apache2`, installed with `apt`. On **RHEL, Rocky Linux and AlmaLinux** they are `nginx` and `httpd`, installed with `dnf`. There is one behaviour difference to remember: a Debian-family package starts the service as soon as it is installed, while a Red Hat-family package does not. On Red Hat you enable and start it yourself with `systemctl enable --now`, where `enable` makes it start at every boot and `--now` starts it immediately. Afterwards, `systemctl status nginx` should say `active (running)`; if it does not, the last log lines shown with it usually name the problem. `apt` and `dnf` also keep the package up to date with security fixes, so a web server installed from the distribution is patched with the rest of the system.

### Where the configuration lives

Both servers read a main file that pulls in others, and the layout differs by family. For nginx the main file is `/etc/nginx/nginx.conf`. On Debian and Ubuntu, each site gets a file in `/etc/nginx/sites-available/` and is switched on by linking it into `/etc/nginx/sites-enabled/`, so you can disable a site by removing the link and keep the file. On Red Hat family systems nginx sites are `.conf` files in `/etc/nginx/conf.d/`.

Apache on Debian and Ubuntu uses `/etc/apache2/apache2.conf` with `sites-available/`, `sites-enabled/`, `mods-available/` and `mods-enabled/`. Four helper commands manage the links for you: `a2ensite` and `a2dissite` enable and disable a site, and `a2enmod` and `a2dismod` do the same for modules. On Red Hat family systems Apache uses `/etc/httpd/conf/httpd.conf` and `.conf` files in `/etc/httpd/conf.d/`.

Apache's default document root is `/var/www/html` on both families, and nginx uses the same folder on Debian and Ubuntu. nginx on Red Hat family systems defaults to `/usr/share/nginx/html`. For a real site, make your own folder, such as `/var/www/example` or `/srv/www/example`, so that package updates never touch your files and each site is kept apart. Remember the path you choose, because the same folder must appear in the server's configuration (`root` or `DocumentRoot`), in the file permissions and, on SELinux systems, in the label rules.

### Test before you reload

A web server reads its configuration when it starts or is told to reload. If you edit the file and the new text has an error, a restart can leave you with a stopped server and an outage. Always test first: `nginx -t` for nginx, and `apachectl configtest` for Apache (`apache2ctl configtest` on Debian family). The test parses the files and reports any mistake, with the file and line number, without touching the running server. Only when it says the syntax is valid do you apply the change.

Applying has two forms. **Reload** (`systemctl reload nginx`) starts new worker processes with the new configuration while the old ones finish their current requests, so no visitor is dropped. **Restart** stops the service and starts it again, which breaks connections. Prefer reload whenever the change is only configuration.

### Letting the server read the files, and letting clients reach it

Two problems cause most "it installed but the page fails" tickets. The first is permission. The worker account must be able to read every file in the site, and to enter every folder on the path, which requires the execute bit on the folders. A file in a folder the worker cannot enter returns `403 Forbidden`. On systems with **SELinux** enforcing, the default on Red Hat family systems, every file also carries a security label, and web content must be labelled `httpd_sys_content_t`. A file moved with `mv` from a home directory keeps its old label, and the server cannot read it even though the permissions look right. `restorecon` resets labels to the policy's default for that location.

The second problem is the firewall. The server may answer on the machine itself and still be unreachable from elsewhere because ports 80 and 443 are closed. Open them in whichever firewall you use, as the commands below show. A good habit is to finish every install with three checks in this order: `nginx -t` passes, `curl -I http://localhost/` returns `200` on the server, and the same `curl` works from a second machine. If the second works and the third fails, the problem is the firewall or the network, not the web server, and you can stop reading configuration files.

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

### Key ideas

- Package names: `nginx` and `apache2` on Debian and Ubuntu, `nginx` and `httpd` on Red Hat family systems; Debian starts the service on install, Red Hat does not.
- Debian uses `sites-available` and `sites-enabled` (and `a2ensite`); Red Hat uses `conf.d`.
- Test with `nginx -t` or `apachectl configtest` before every reload; reload keeps connections, restart drops them.
- The worker account must read the files and enter every folder on the path; SELinux needs the `httpd_sys_content_t` label.
- Open ports 80 and 443 in the firewall or outside clients cannot connect.

### Key terms
- **Package**: software installed and updated through `apt` or `dnf`.
- **Reload**: apply new configuration without stopping the service.
- **`nginx -t`**: test the nginx configuration for errors.
- **`sites-available` and `sites-enabled`**: the Debian layout where a site is switched on by linking its file.
- **SELinux label**: the security context that decides whether a process may read a file.

## Lesson 3: Virtual hosts and server blocks

A single server rarely hosts a single site. The same machine may serve `example.test` for the shop, `blog.example.test` for the blog and an internal status page, all on one IP address and one port. This lesson explains how the server decides which site should answer a request, how to define sites in nginx and Apache, and how to test names without touching DNS.

### How the server picks a site

All of these sites receive their traffic on the same address, `192.168.10.20`, port 80, so the address and port cannot tell them apart. What differs is the name the visitor typed. A browser puts it in the `Host` header of every request. For HTTPS the name is also sent in a field of the TLS handshake called **SNI** (server name indication), because the server needs the name before it has decrypted anything. Choosing a site by this name is called **name-based virtual hosting**. The server compares the name with each site's configured names and uses the matching site's settings.

nginx calls one site a **server block**. Apache calls it a **virtual host**. Either way, it defines the names the site answers to, where its files are and any special rules.

### A site in nginx

This is a minimal nginx server block for a static site:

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

`listen` names the port. `server_name` lists the names that select this block. `root` is the document root and `index` the file to serve for a folder. `location /` applies to every path, and `try_files` tells nginx to look for a file with exactly that name, then a folder, and to answer `404` if neither exists. Both names in `server_name` must be listed, because `example.test` and `www.example.test` are different names to the server, and a visitor who types the one you forgot will be sent to the default site instead.

### The same site in Apache

The Apache version is a `<VirtualHost>` section:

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

`ServerName` is the main name and `ServerAlias` adds others. `DocumentRoot` is the folder. The `<Directory>` section is a permission: Apache refuses to serve a folder unless it is granted, and `Require all granted` is what grants it. Without that grant, Apache answers `403 Forbidden` even when the files exist and their permissions are correct, which is a frequent surprise for people used to nginx. Each virtual host also needs its own `ErrorLog` and `CustomLog` lines if you want separate logs per site, which makes problems far easier to trace when five sites share one machine.

### What happens when no name matches

A request can arrive with a name no site claims: a visitor typing the bare IP address, a wrong or old name, or a scanner. The server must still answer, so it uses a **default site**. In nginx that is the first server block for that port, or the one marked `default_server` on its `listen` line. In Apache it is the first virtual host loaded. This matters for security and tidiness. If the default is your real application, every wrong name shows it; if it is the stock "Welcome" page, it advertises an unconfigured server. Make the default a deliberately plain page or an error response.

### Enabling a site

On Debian and Ubuntu, nginx sites are enabled by linking the file from `sites-available` into `sites-enabled`, and Apache sites with `a2ensite`. On Red Hat family systems you drop the file into `conf.d` and reload. Whatever the method, the cycle is the same: write the file, test the configuration, reload, and request the site. If the test reports a duplicate or conflicting name, fix that before reloading; two blocks with the same `server_name` on one port are a conflict, and nginx reports it as a warning and uses only one of them, which is easy to miss and a hard problem to find later. After the reload, request each name in turn and check that every one returns its own content, since a block that is never reached looks exactly like a site that works.

### Testing a name without DNS

A new site's name usually has no DNS record yet, or it points at the old server. You can still test it. `curl --resolve www.example.test:80:127.0.0.1 http://www.example.test/` tells curl to treat that name as that address for one request, and `curl -H 'Host: www.example.test' http://127.0.0.1/` sends the header by hand. Adding a line to `/etc/hosts` does the same for the whole machine. For practice, use names reserved for testing, such as `.test` or `example.com`, so a typo never sends you to someone else's live website. Remember to remove test entries from `/etc/hosts` afterwards; a forgotten line can make a real site seem broken from one machine only, and that kind of fault takes a long time to find. Using `curl --resolve` leaves nothing behind, which is why it is the better habit.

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

### Key ideas

- Name-based virtual hosting picks the site from the `Host` header (and SNI for HTTPS).
- nginx calls a site a server block; Apache calls it a virtual host.
- `server_name`/`ServerName` choose the site; `root`/`DocumentRoot` locate its files.
- A request matching no name goes to the default site, which should be a plain page or an error.
- Enable a site, test, reload, then check it with `curl --resolve` or a `Host` header.

### Key terms
- **Virtual host**: one site defined inside a server that hosts several (Apache's term).
- **Server block**: the nginx name for one site.
- **`Host` header**: the request header that says which site the client wants.
- **SNI**: the TLS field that carries the site name before encryption starts.
- **Default site**: the site that answers when no name matches.

## Lesson 4: HTTPS with certificates and Let's Encrypt

Plain HTTP sends everything as readable text, including passwords and session cookies, to anyone on the path between the visitor and the server. It also lets an impostor pretend to be the site. HTTPS fixes both problems by wrapping HTTP in TLS, and a site without it is flagged by browsers as not secure. This lesson explains what a certificate proves, how to get a free one from Let's Encrypt, how to configure nginx and Apache to use it, and how to avoid the expiry that takes sites down.

### What a certificate does

Encryption alone is not enough. If you encrypt a conversation with an impostor, it is still an impostor. A **certificate** solves the identity part: it is a signed statement that a particular public key belongs to a particular name, such as `www.example.test`. The server keeps the matching **private key** secret and uses it to prove, during the TLS handshake, that it really owns the certificate. The browser then uses keys derived in the handshake to encrypt the traffic.

Why does the browser believe the statement? Because a **certificate authority** (CA) signed it. Browsers and operating systems carry a built-in list of CAs they trust. A CA signs only after checking that the requester controls the name. Usually the CA's own signing key is not used directly but through an **intermediate** certificate, so the server sends a **chain**: its own certificate plus the intermediates that connect it to a trusted root. If the intermediates are missing, some clients cannot build the path and report the site as untrusted, even though others work. This is why server software wants the **full chain** file, not the bare certificate.

### Getting a free certificate

**Let's Encrypt** is a public CA that issues certificates for free and automatically, using the **ACME** protocol. Software on your server, usually `certbot`, asks for a certificate and proves control of the name. In the common HTTP method, Let's Encrypt asks for a small file at a path under `/.well-known/acme-challenge/` on your site, so the name must resolve in public DNS to your server and port 80 must be reachable from the internet. That has consequences. A `.test` name, a private server or a machine behind a closed port 80 cannot get a public certificate this way, and a wildcard certificate needs a different method (a DNS record) instead.

Certificates from Let's Encrypt are short-lived: 90 days by default, with an opt-in six-day option for sites that can renew that often. The Let's Encrypt documentation recommends renewing a 90-day certificate every 60 days. The short life is deliberate: it forces automation, so nobody has to remember a date. Certbot installs a systemd timer or cron job that renews the certificate when it is close to expiring. `sudo certbot renew --dry-run` tests the renewal process without changing anything, and you should run it once after setting up, because a renewal that silently fails turns into an expired-certificate outage weeks later.

### Certificates for labs and internal sites

For a lab name you can create a **self-signed** certificate, one signed by its own key. It encrypts traffic, but nobody trusts it, so browsers warn. That is fine for learning and for testing configuration. For internal company sites, organisations usually run a private CA and install its root on their computers, so the certificates are trusted inside without involving the public internet. The warning matters: users who learn to click through certificate warnings cannot notice a real attack, so never ask staff to ignore one, and fix the cause by installing the private CA's root certificate.

### Wiring it into the server

Certbot stores its files in `/etc/letsencrypt/live/<name>/`: `fullchain.pem` (certificate plus intermediates) and `privkey.pem` (the private key). In nginx, a typical setup has two blocks. The one on port 80 sends every visitor to HTTPS with a permanent redirect, and the one on port 443 serves the site with TLS:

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

The `301` tells browsers and search engines the move is permanent. Without the redirect, visitors who type the plain address stay on unencrypted HTTP. In Apache, enable the module with `a2enmod ssl`, then use `SSLEngine on`, `SSLCertificateFile` and `SSLCertificateKeyFile` inside a `<VirtualHost *:443>`, and `Redirect permanent / https://www.example.test/` in the port 80 host.

### Looking after the private key

The private key is the one file in this lesson that must stay secret. It should be readable only by root (mode `600`), and never copied into a ticket, an email or a repository. Anyone holding it can impersonate your site until the certificate expires, so if it leaks you must get a new certificate with a new key. Check who can read the key file with `ls -l`, and remember that backups and configuration repositories can copy it somewhere less safe than the server. A certificate, by contrast, is public: the server hands it to every visitor.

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

### Key ideas

- A certificate binds a public key to a name and is signed by a CA the client trusts; the server proves ownership with its private key.
- Serve the full chain, not just the certificate.
- Let's Encrypt issues free certificates by ACME; the HTTP method needs public DNS and port 80.
- Certificates are short-lived, so automate renewal and test it with `certbot renew --dry-run`.
- Redirect port 80 to HTTPS and keep the private key readable only by root.

### Key terms
- **TLS**: the protocol that encrypts HTTP and proves the server's identity.
- **Certificate authority**: an organisation that signs certificates that clients trust.
- **Private key**: the secret half of a certificate's key pair.
- **Chain**: the server certificate plus the intermediates that link it to a trusted root.
- **ACME**: the protocol Let's Encrypt uses to issue and renew certificates automatically.
- **Self-signed certificate**: a certificate signed by its own key, not by a trusted CA.

## Lesson 5: Reading access and error logs

When a site misbehaves, the server almost always writes down why. The skill is knowing which file to open and what a line means. A web server keeps two logs with different jobs, and most wasted hours come from reading only one of them. In this lesson you will learn what each log records, how to read an access line field by field, how to turn a large log into counts, and where to look when the server will not even start.

### Two logs, two questions

The **access log** has one line for every request the server handled. It answers "who asked for what, and what did the server say?". The **error log** records problems: configuration errors, files that could not be read, back-end applications that did not answer. It answers "why did that go wrong?". A status code of `500` in the access log tells you something failed; only the error log tells you what.

The default locations are `/var/log/nginx/access.log` and `/var/log/nginx/error.log` for nginx; `/var/log/apache2/access.log` and `error.log` for Apache on Debian and Ubuntu; and `/var/log/httpd/access_log` and `error_log` for Apache on Red Hat family systems. Settings in the site's configuration can move them, so check `access_log` or `CustomLog` if a file is missing.

### Reading one access line

The usual layout is called the **combined** format:

```text
203.0.113.25 - - [16/Dec/2026:12:10:41 +0000] "GET /about.html HTTP/1.1" 200 1532 "-" "Mozilla/5.0"
```

Read from left to right: the client's address (`203.0.113.25`), two fields for identity that are normally `-`, the time, the request in quotes (method, path and protocol), the status code (`200`), the size of the response in bytes (`1532`), the referrer (the page that linked here, `-` if none) and the user agent, which names the browser or tool. Because fields are separated by spaces, the status code is the ninth field and the path the seventh. That is why a one-line `awk` command can total them, as the examples below do. `sort | uniq -c | sort -rn` then counts the identical values and puts the commonest first, so one pipeline turns thousands of lines into a short table of status codes or paths. Reading such a table is the fastest way to see whether errors are a few broken links or a failing application. The positions only hold for this format. If the site uses a custom `log_format`, look at the definition before trusting a field number.

### Reading the error log

An error line includes the time, a severity, and a message. A few you will recognise quickly: `Permission denied` with a file path explains a `403`, because the worker account cannot read that file. `No such file or directory` explains a `404` for a path you expected to exist. For a site behind a reverse proxy, `connect() failed (111: Connection refused)` or `upstream prematurely closed connection` explain a `502`: the application was not listening, or crashed while answering.

The error log is where you begin whenever an access line shows a `4xx` or `5xx` you did not expect. Match the times, find the error lines from that second, and the cause is often written in the line.

### When the server will not start

If the service never starts, or a reload fails, there are no requests to log, and the site logs may show nothing. The reason is written by systemd instead: `journalctl -u nginx` for nginx and `journalctl -u apache2` (`httpd` on Red Hat) for Apache. A typical cause there is `Address already in use`, meaning something else holds port 80, or a configuration mistake the test command would have caught. `systemctl status nginx` shows the last few lines of that output, and `journalctl -u nginx -n 50 --no-pager` shows more. If the journal says `bind() to 0.0.0.0:80 failed`, run `ss -tlnp` to find which program already owns the port.

### SELinux and rotated logs

On a Red Hat family system, a `403` with correct file permissions often means a wrong SELinux label. The denial is recorded in `/var/log/audit/audit.log`, not in the web server's own logs. Logs also do not grow forever: `logrotate` renames the current file on a schedule, compresses older ones and deletes the oldest. That is why last week's requests are in files like `access.log.2.gz`, which `zcat` and `zgrep` can read without unpacking. If a log fills the disk, rotation is not working.

Client addresses can identify a person. Keep logs readable only by the people who need them, do not paste raw lines into public forums or tickets, and follow your organisation's retention rules. Logs are also worth reading for their own sake: after a new site goes live, a quick look at the access log shows whether real visitors are getting `200` responses, which crawlers are visiting, and whether any page is returning errors nobody has reported yet.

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

### Key ideas

- The access log records every request; the error log records why things failed.
- In the combined format the status is field 9 and the path field 7.
- A `403` usually shows `Permission denied`; a `404` shows `No such file or directory`; a `502` shows a failed connection to the backend.
- Start-up failures are in `journalctl -u`; SELinux denials are in `audit.log`.
- Rotated logs are compressed; read them with `zcat` and `zgrep`, and treat logs as personal data.

### Key terms
- **Access log**: a record of every request the server handled.
- **Error log**: a record of problems the server met.
- **Combined format**: the standard access log line layout with referrer and user agent.
- **Log rotation**: moving old logs aside, compressing them and deleting the oldest on a schedule.
- **502 Bad Gateway**: a proxy's response when the server behind it fails.

## Lesson 6: Tuning workers and connections and reading 502 and 504 errors

A server that serves one visitor perfectly can fail when a thousand arrive at once, and an application behind it can fail in ways that appear as web server errors. This lesson covers both halves: how nginx and Apache decide how many requests to handle at once and what limits you may need to raise, and how to tell a `502`, a `503` and a `504` apart and follow each to its cause. The skill is measuring first, changing one thing, and measuring again.

### How nginx handles many connections

nginx runs a **master process** that reads the configuration and starts a number of **worker processes**. Each worker handles many connections at the same time with an event loop, working on whichever connection has data ready instead of dedicating a process to each. `worker_processes auto;` starts one worker per CPU core, which is the sensible setting; the built-in default is 1. `nproc` shows how many cores there are.

How many connections each worker may hold is `worker_connections`, set in the `events` block; the built-in default is 512. Multiply it by the number of workers for an upper bound. That bound is lower than it looks when nginx acts as a reverse proxy, because every visitor then uses one connection to the visitor and another to the backend.

### The file descriptor limit

On Linux every open connection uses a **file descriptor**, and each process has a limit on how many it may hold. nginx cannot use more connections than that limit allows: the nginx documentation says the number of connections "cannot exceed the current limit on the maximum number of open files". If you raise `worker_connections` without raising the limit, the extra capacity never appears, and when descriptors or connection slots run out, the error log shows messages such as `Too many open files` or `worker_connections are not enough` and visitors are refused. Two settings need to match the number you choose: `worker_rlimit_nofile` in nginx, and `LimitNOFILE` in the systemd unit for the service. A common mistake is to raise one and forget the other. To confirm what a running worker really has, read its limits from `/proc`, as shown below.

### Keepalive

Opening a TCP connection (and TLS on top of it) costs round trips. **Keepalive** lets a client reuse one connection for several requests. `keepalive_timeout` sets how long an idle connection stays open: a long value saves set-up work but occupies slots, a short one frees them quickly. nginx can also keep connections open to a backend (`keepalive` inside an `upstream` block), which saves the cost of opening a new backend connection for every request. Do not set the timeout very high on a busy server, because idle clients then occupy connection slots that new visitors need.

### The Apache equivalent

Apache handles concurrency through its **MPM**, the multi-processing module. The `event` MPM is the usual choice and uses processes with threads. Its main limit is `MaxRequestWorkers`, the total number of requests it will serve at once (default 400 with the default `ServerLimit` of 16 processes of 25 threads each). When every worker is busy, new connections wait in a queue, and when it is full or too slow, visitors see time-outs. The error log usually carries a message about reaching `MaxRequestWorkers`. Raising it also raises memory use, so check the server's memory first.

### Reading 502, 503 and 504

When nginx or Apache acts as a reverse proxy, three errors point at the application behind it and are often mistaken for faults of the web server itself. A **502 Bad Gateway** means the proxy did not receive a valid response: the backend is stopped, refused the connection, crashed in the middle of the answer, or sent something invalid. A **504 Gateway Timeout** means the proxy waited its full time limit and the backend never replied; it is slow or stuck, not stopped. For nginx the limits are `proxy_connect_timeout` and `proxy_read_timeout`, 60 seconds each by default. A **503 Service Unavailable** usually means the server is overloaded or has no healthy backend to send to.

The method is the same each time. Look at the access log for the status codes and times. Look at the error log at those times: `Connection refused` points to a backend that is not listening, `upstream timed out` points to slowness. Then go to the backend: is the service running, is it listening on the expected port, and how long does a request take? Raising a timeout to make the 504 disappear only hides a slow backend, and visitors still wait.

Tuning numbers copied from the internet were measured on someone else's hardware. Look at the figures from your own logs and, if you can, a load test. Change one setting at a time and note the old value, so you can tell which change helped. After each change, repeat the same measurement, for example the count of `502` and `504` lines in the access log for the same period of the day, and compare. If a change made no difference, put it back; every unneeded setting is one more thing the next administrator has to understand.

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

- On Apache with the event MPM, check the worker limit when requests queue. The error log usually carries a warning that mentions `MaxRequestWorkers`:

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

### Key ideas

- nginx uses `worker_processes auto` and a `worker_connections` limit per worker; the file descriptor limits must be raised to match.
- Keepalive reuses connections; Apache's capacity is set by its MPM and `MaxRequestWorkers`.
- 502 means no valid answer from the backend, 504 means the backend was too slow, 503 usually means overload.
- Read both logs at the time of the error, then check whether the backend runs, listens and how long it takes.
- Do not raise timeouts to hide a slow backend; change one setting at a time and measure.

### Key terms
- **Worker process**: an nginx process that handles client connections.
- **worker_connections**: the maximum connections each nginx worker can hold open.
- **Keepalive**: reusing one connection for several requests.
- **MPM**: Apache's multi-processing module, which sets how it handles concurrent requests.
- **502 Bad Gateway**: the proxy received no valid response from the backend.
- **504 Gateway Timeout**: the proxy gave up waiting for the backend.
- **Upstream**: the backend server a proxy forwards requests to.
