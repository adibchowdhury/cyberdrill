# Module 34: IIS Administration

**Internet Information Services (IIS)** is the web server built into Windows Server. Companies use it for intranet sites, internal tools, web apps and APIs, and a Windows administrator is often asked to install it, publish a site and keep it healthy. This module covers installing IIS, creating sites and bindings, isolating sites in application pools, turning on HTTPS with a certificate from your own CA (module 33), and reading the logs when something breaks.

## Lesson 1: Install IIS

IIS is a server role made of many small **role services**. A basic site needs only a few of them, and every extra one you install is more code to patch and more attack surface, so install what the site needs and nothing more.

### Key ideas
- The role is **Web Server (IIS)**, with the feature name `Web-Server`. Installing it with default role services gives you static content, default documents, directory browsing, HTTP errors, request logging and request filtering.
- Role services are optional extras you add for a purpose, for example `Web-Asp-Net45` for ASP.NET apps, `Web-Windows-Auth` for sign-in with domain accounts and `Web-Http-Redirect` for redirects.
- The management console is **IIS Manager** (`inetmgr`). It is installed by `Web-Mgmt-Console`, or by the `-IncludeManagementTools` switch.
- IIS has two parts that do different jobs. The **HTTP.sys** kernel driver listens for requests on the network and hands them out. The **World Wide Web Publishing Service (W3SVC)** manages the sites. Your own code runs in **worker processes** (`w3wp.exe`), which you meet in lesson 3.
- A fresh install creates one site, **Default Web Site**, with its files in `C:\inetpub\wwwroot`, listening on port 80. Browsing to `http://localhost` on the server shows the IIS welcome page.
- Windows Firewall has built-in rules for web traffic (World Wide Web Services, ports 80 and 443). Check that they are enabled and that nothing between the visitors and the server blocks those ports.
- IIS settings live in XML files under `C:\Windows\System32\inetsrv\config`, mainly `applicationHost.config`. Tools such as IIS Manager and PowerShell edit those files. Back this folder up before big changes.

### In practice
- Install IIS with its management tools:

```powershell
Install-WindowsFeature -Name Web-Server -IncludeManagementTools
```

- Add role services you need, and see what is installed:

```powershell
Install-WindowsFeature -Name Web-Windows-Auth, Web-Http-Redirect
Get-WindowsFeature Web-* | Where-Object Installed
```

- Check the service and test the default page from the server itself:

```powershell
Get-Service W3SVC
Invoke-WebRequest -Uri http://localhost -UseBasicParsing | Select-Object StatusCode
```

A `StatusCode` of 200 means IIS answered.

- Open IIS Manager with `inetmgr`. The left pane shows the server, its **Application Pools** and its **Sites**.
- IIS also has command-line and scripting tools. `appcmd.exe` lives in `C:\Windows\System32\inetsrv`. PowerShell has the `WebAdministration` module (`Import-Module WebAdministration`) and the newer `IISAdministration` module. This module uses `WebAdministration`.

### Common mistakes
- Installing every role service "just in case". Install only what the site needs.
- Leaving the Default Web Site and its welcome page running on a production server.
- Testing only from the server itself, then finding that the firewall or DNS blocks real users.
- Editing `applicationHost.config` by hand without a backup.

### Key terms
- **IIS**: Internet Information Services, the Windows web server.
- **Role service**: one optional piece of the Web Server role.
- **HTTP.sys**: the kernel driver that receives HTTP requests.
- **W3SVC**: the World Wide Web Publishing Service.
- **IIS Manager (`inetmgr`)**: the graphical management console.
- **`applicationHost.config`**: the main IIS configuration file.

## Lesson 2: Sites and bindings

A **site** is one website: a folder of files plus the settings that say how requests reach it. A **binding** is the combination of protocol, IP address, port and (optionally) host name that a site answers to. One server can host many sites, as long as no two of them have the same binding.

{{visual:iis-host-header-bindings}}

### Key ideas
- A site has a name, a **physical path** (the folder holding its files), one or more bindings, and an application pool.
- A binding is made of the **protocol** (`http` or `https`), an **IP address** (all unassigned by default), a **port** (80 for HTTP and 443 for HTTPS by default) and an optional **host name**, such as `intranet.harborline.local`.
- With a host name in the binding, many sites can share one IP address and port. IIS reads the host name the browser sent and picks the matching site. This is called a **host header** binding.
- Two sites with the same IP, port and host name cannot both start. The second one fails with a binding conflict.
- A request that matches no binding goes to a site with an open binding on that port, which is often the Default Web Site. This is why a wrong host name can show the wrong site.
- The name in the binding must resolve to the server. Create a DNS record for it (module 29), or the site will work by IP address only.
- The site's files need permissions. The identity that runs the site must be able to read the folder (lesson 3). Do not give a web identity write access to the content folder unless the site must save files.
- A site can contain **applications** and **virtual directories**, which map URL paths such as `/reports` to other folders or their own application pools. For a first site, keep it simple.

### In practice
- Create the content folder, add a test page and create the site:

```powershell
Import-Module WebAdministration
New-Item -ItemType Directory -Path C:\inetpub\intranet -Force
Set-Content -Path C:\inetpub\intranet\index.html -Value "<h1>Harborline Intranet</h1>"
New-Website -Name "Intranet" -PhysicalPath "C:\inetpub\intranet" -Port 80 -HostHeader "intranet.harborline.local"
```

- List sites and their bindings, and add or remove a binding:

```powershell
Get-Website
Get-WebBinding -Name "Intranet"
New-WebBinding -Name "Intranet" -Protocol http -Port 8080 -HostHeader "intranet.harborline.local"
Remove-WebBinding -Name "Intranet" -Protocol http -Port 8080 -HostHeader "intranet.harborline.local"
```

- Start and stop a site without removing it:

```powershell
Stop-Website -Name "Default Web Site"
Start-Website -Name "Intranet"
```

- Add the DNS record so users can reach the name, then test it:

```powershell
Add-DnsServerResourceRecordA -ZoneName "harborline.local" -Name "intranet" -IPv4Address 10.20.0.50
Invoke-WebRequest -Uri http://intranet.harborline.local -UseBasicParsing
```

The DNS command runs on the DNS server (or with `-ComputerName`), and the address is an example.

- To test a binding before DNS exists, send the host name yourself: `Invoke-WebRequest -Uri http://10.20.0.50 -Headers @{ Host = "intranet.harborline.local" } -UseBasicParsing`.

### Common mistakes
- Starting a second site on the same port with no host name, and getting a conflict with the Default Web Site.
- Creating the site but not the DNS record, so only the IP address works.
- Pointing the physical path at a folder the web identity cannot read, which gives a `403` or `500` error.
- Changing bindings and forgetting that existing bookmarks and links used the old ones.

### Key terms
- **Site**: one website in IIS, with files, bindings and an application pool.
- **Binding**: the protocol, IP, port and host name a site answers to.
- **Host header**: the host name the browser sends, used to pick the site.
- **Physical path**: the folder that holds a site's files.
- **Virtual directory**: a URL path mapped to a folder elsewhere.
- **`New-Website`**: the PowerShell command to create a site.

## Lesson 3: Application pools

An **application pool** is a boundary around one or more sites. Each pool has its own worker process (`w3wp.exe`), its own settings and its own identity. If one site crashes or leaks memory, the pool stops, not the whole server and not other sites in other pools.

### Key ideas
- Every site and application is assigned to one pool. The **DefaultAppPool** exists after install, and other pools you create are separate.
- A good habit is one pool per site, or per group of apps that must share a fate. This gives you isolation and lets you give each site a different identity.
- The pool's **identity** is the account its worker process runs as. The default is **ApplicationPoolIdentity**, a virtual account named `IIS AppPool\<pool name>` (for example `IIS AppPool\IntranetPool`). It is created automatically, needs no password and has very few rights, which is what you want.
- Grant file permissions to that identity by name. Do not run a pool as an administrator or as `SYSTEM` to make a permissions problem go away.
- A pool that must reach other servers as a domain account can run as a **managed service account** or a domain user. Use the least privilege that works.
- The **.NET CLR version** setting says whether a pool runs .NET Framework (`v4.0`) or no managed code (`No Managed Code`). Modern .NET apps and static sites use **No Managed Code**.
- IIS **recycles** a pool from time to time by replacing its worker process, by default on a regular timer (every 1,740 minutes, which is 29 hours). Recycling clears memory leaks, and a clean recycle starts the new process before closing the old one.
- By default, a pool shuts down its worker process after **20 minutes** with no requests (**idle time-out**), and starts it again at the next request, so the first visitor after a quiet time waits a moment longer.
- A pool that fails too often in a short time is stopped automatically by **rapid-fail protection**. A site returns `503 Service Unavailable` when its pool is stopped.

### In practice
- Create a pool, set it to No Managed Code, and assign the site to it:

```powershell
New-WebAppPool -Name "IntranetPool"
Set-ItemProperty -Path IIS:\AppPools\IntranetPool -Name managedRuntimeVersion -Value ""
Set-ItemProperty -Path IIS:\Sites\Intranet -Name applicationPool -Value "IntranetPool"
```

- Let the pool's identity read the site's folder:

```powershell
icacls C:\inetpub\intranet /grant "IIS AppPool\IntranetPool:(OI)(CI)RX"
```

`(OI)(CI)` applies to files and subfolders, and `RX` means read and execute.

- See pools and their state, and control one:

```powershell
Get-ChildItem IIS:\AppPools
Get-WebAppPoolState -Name "IntranetPool"
Restart-WebAppPool -Name "IntranetPool"
```

- In IIS Manager, select **Application Pools**, then a pool, and use **Advanced Settings** to see identity, recycling and idle time-out. **Basic Settings** shows the runtime version.
- When a site returns `503`, check whether its pool is `Stopped`, read the Windows **System** and **Application** event logs for the cause (a changed password, a bad identity, a crash), fix it, then start the pool with `Start-WebAppPool -Name "IntranetPool"`.

### Common mistakes
- Putting every site in DefaultAppPool, so one bad site takes the others down.
- Running a pool as a local administrator to fix a permissions problem.
- Giving permissions to `Everyone` or to `IIS_IUSRS` on folders where only one site needs them.
- Restarting the whole server, or `iisreset`, when recycling one pool is enough.

### Key terms
- **Application pool**: an isolated worker process (and settings) for one or more sites.
- **`w3wp.exe`**: the IIS worker process that runs a pool.
- **ApplicationPoolIdentity**: the default virtual account, `IIS AppPool\<name>`.
- **Recycling**: replacing a pool's worker process on a schedule or on demand.
- **Idle time-out**: how long a pool waits with no requests before shutting down.
- **Rapid-fail protection**: automatic stop of a pool that keeps crashing.

## Lesson 4: Configure HTTPS

HTTP sends everything, including passwords, as readable text. **HTTPS** wraps the connection in TLS, which encrypts it and lets the browser check the server's identity with a certificate. Browsers warn on sign-in pages served over plain HTTP, and users learn to ignore warnings, so an internal site should use HTTPS too.

### Key ideas
- HTTPS needs a **server certificate** in the computer's **Personal** store (`Cert:\LocalMachine\My`) that has the site's name in its **Subject Alternative Name** and a **Server Authentication** purpose. The certificate's private key must be on the server.
- For an internal site, use a certificate from your internal CA (module 33), based on a template such as `Harborline Web`. Domain-joined computers already trust that CA. A certificate from a CA they do not trust still shows a warning.
- The HTTPS binding combines a protocol of `https`, a port (443 by default), usually a host name, and the certificate to use.
- **Server Name Indication (SNI)** lets several HTTPS sites with different names share one IP address and port 443. In IIS, this is the **Require Server Name Indication** option on the binding. Without it, each HTTPS site needs its own IP address, or the first certificate is used for all.
- Port 443 and port 80 are different bindings. After you add HTTPS, port 80 keeps working, so you should decide what it does. The usual answer is to **redirect** it to HTTPS.
- The redirect is not built in by default. It needs either the **HTTP Redirect** role service on a site whose only job is port 80, or the **URL Rewrite** module, which is a separate download from Microsoft and not part of a default install. Rewrite rules need that module installed first.
- Certificates expire. A site with an expired certificate shows a full-page warning, so track the dates and use auto-renewal where possible (module 33, lesson 4).
- Test with the same name that users type. A certificate for `intranet.harborline.local` does not cover `intranet` or the server's IP address.

### In practice
- Request a certificate from the internal CA. This works on a domain-joined server that is allowed to enroll for the template:

```powershell
Get-Certificate -Template "HarborlineWeb" -DnsName "intranet.harborline.local" -CertStoreLocation Cert:\LocalMachine\My
```

- Find it, then add an HTTPS binding with SNI and attach the certificate:

```powershell
$cert = Get-ChildItem Cert:\LocalMachine\My | Where-Object { $_.DnsNameList.Unicode -contains "intranet.harborline.local" } | Sort-Object NotAfter | Select-Object -Last 1
New-WebBinding -Name "Intranet" -Protocol https -Port 443 -HostHeader "intranet.harborline.local" -SslFlags 1
(Get-WebBinding -Name "Intranet" -Protocol https).AddSslCertificate($cert.Thumbprint, "My")
```

`-SslFlags 1` turns on **Require Server Name Indication**.

- In IIS Manager, the same steps are: select the site, **Bindings**, **Add**, type **https**, enter the host name, tick **Require Server Name Indication**, and choose the certificate from the **SSL certificate** list.
- Check the binding and test the connection:

```powershell
Get-WebBinding -Name "Intranet"
Invoke-WebRequest -Uri https://intranet.harborline.local -UseBasicParsing | Select-Object StatusCode
```

- For the redirect, one approach is to keep the site's port 80 binding on a separate site that has only a redirect to `https://intranet.harborline.local/`, using the HTTP Redirect feature in IIS Manager. Another is a URL Rewrite rule that matches requests where `{HTTPS}` is `off` and redirects them. Choose one, then test that `http://intranet.harborline.local` ends up on the HTTPS address.
- Open `https://intranet.harborline.local` in a browser on another domain-joined computer and look for the padlock. Select it to read the certificate and its chain.

### Common mistakes
- Using a certificate whose SAN does not match the name in the browser.
- Installing the certificate without its private key, or in the wrong store (the **Current User** store instead of **Local Machine**).
- Forgetting to open port 443 in the firewall.
- Adding HTTPS but leaving HTTP open with no redirect, so users keep signing in over HTTP.
- Letting the certificate expire because nobody tracked the date.
- Setting up a redirect on a site that has both bindings, which causes an endless redirect loop.

### Key terms
- **HTTPS / TLS**: HTTP carried over an encrypted, authenticated connection.
- **Server certificate**: the certificate a site uses to prove its identity.
- **SNI**: Server Name Indication, which lets many HTTPS names share one IP and port.
- **Personal store**: `Cert:\LocalMachine\My`, where server certificates are kept.
- **Redirect**: a reply that sends the browser to another address.
- **URL Rewrite**: an optional IIS module that applies rules to URLs.

## Lesson 5: IIS logging

When a user says "the site is broken", the log is where you find out what actually happened. IIS records every request it handles, so you can see who asked for what, when, and what answer they got.

### Key ideas
- IIS writes **W3C extended** log files by default, one file per site and per day. They are plain text, and each line is one request.
- The default folder is `C:\inetpub\logs\LogFiles`, with a subfolder per site named `W3SVC` plus the site's ID number. Each site can use its own folder, and you can move it, for example to a separate data disk, so logs cannot fill the system drive.
- A W3C log line holds fields such as `date`, `time`, `s-ip`, `cs-method` (GET, POST), `cs-uri-stem` (the path), `cs-uri-query`, `s-port`, `cs-username`, `c-ip` (the client address), `cs(User-Agent)`, `sc-status` (the HTTP status), `sc-substatus`, `sc-win32-status` and `time-taken` (milliseconds). The fields written are selectable.
- W3C logs record time in **UTC** by default. Remember this when you match a log to a time a user gives you in local time.
- The **status code** tells you the outcome: 200 success, 301 or 302 redirect, 401 authentication needed, 403 forbidden, 404 not found, 500 server error, 503 service unavailable.
- The **sub-status** gives more detail, for example `404.0` is a missing file and `403.14` is a folder with no default document and directory browsing off.
- IIS **does not delete old logs**. Without a cleanup job, logs slowly fill the disk. Plan how long to keep them, compress or archive them, and delete the rest.
- Failures that happen before a request reaches a site, such as a bad request or a stopped pool, are written to the **HTTPERR** logs in `C:\Windows\System32\LogFiles\HTTPERR`, not to the site log.
- Logs may contain user names, IP addresses and URLs that include personal or sensitive data. Protect the log folder and follow your retention policy.

### In practice
- Move a site's logs to another drive and set a daily rollover:

```powershell
New-Item -ItemType Directory -Path D:\IISLogs -Force
Set-ItemProperty -Path IIS:\Sites\Intranet -Name logFile.directory -Value "D:\IISLogs"
Set-ItemProperty -Path IIS:\Sites\Intranet -Name logFile.period -Value "Daily"
```

In IIS Manager, select the site and open **Logging** to see the same settings, and choose which fields to record.

- Find the site's ID and look at the newest log lines:

```powershell
(Get-Website -Name "Intranet").Id
Get-ChildItem D:\IISLogs -Recurse -Filter *.log | Sort-Object LastWriteTime | Select-Object -Last 1 | Get-Content -Tail 10
```

The log folder for a site is `D:\IISLogs\W3SVC<ID>`.

- Show only the errors:

```powershell
Select-String -Path D:\IISLogs\W3SVC*\*.log -Pattern " 500 | 503 "
```

- Delete logs older than 30 days (test with `-WhatIf` first):

```powershell
Get-ChildItem D:\IISLogs -Recurse -Filter *.log | Where-Object LastWriteTime -lt (Get-Date).AddDays(-30) | Remove-Item -WhatIf
```

- Troubleshoot in order: reproduce the problem, find the request in the log by time and client address, read its status and sub-status, then check the application pool, the file permissions, the binding and the event logs.

### Common mistakes
- Leaving logs on the system drive with no cleanup, until the server runs out of space.
- Reading log times as local time when they are in UTC.
- Giving the log folder to everyone, when it holds user names and addresses.
- Looking only at the site log when the problem is in the HTTPERR log.
- Turning logging off to "save space" and losing the evidence the next time something breaks.

### Key terms
- **W3C extended log**: the default IIS text log format, one line per request.
- **`W3SVC<ID>`**: the log folder for the site with that ID.
- **Status code / sub-status**: the HTTP result of a request, and extra detail about it.
- **UTC**: the time zone the W3C format uses by default.
- **HTTPERR log**: the log for failures before a request reaches a site.
- **Retention**: how long logs are kept before they are deleted.

## Lesson 6: Running apps behind a reverse proxy

Many modern apps (a Node.js service, a Python API, a .NET app running on its own web server) listen on a private port such as `5000` and are not meant to face users directly. A **reverse proxy** sits in front of them: users connect to IIS on port 443, IIS passes each request to the app, then returns the response. IIS adds the HTTPS certificate, the host name and the logging you already learned, and the app stays on a port that the firewall never opens to the network.

### Key ideas
- A reverse proxy accepts requests on behalf of a **back-end** server. The user only ever talks to the proxy. A forward proxy works the other way: it sits in front of users and speaks for them.
- IIS does this with two add-on modules: **URL Rewrite** (rules that match a request) and **Application Request Routing (ARR)** (the part that forwards a request to another server). Neither is installed by default; both are free downloads from Microsoft.
- ARR has a **server-level proxy switch**. Until you turn on **Enable proxy**, a rewrite rule that points at another server does nothing useful.
- The usual design: the public site has the HTTPS binding and certificate, a rewrite rule sends requests to `http://localhost:5000`, and the app listens only on the local address, so nobody can skip the proxy.
- The app sees requests that come from the proxy, not from users. To keep the real client address and scheme, the proxy adds headers such as `X-Forwarded-For` (the client address) and `X-Forwarded-Proto` (`http` or `https`). The app must be set to trust those headers from the proxy, and only from the proxy.
- By default IIS may send the back-end its own host name instead of the one the user typed. If the app builds links from the `Host` header, turn on **Preserve host header** or set the public host name in the app.
- The proxy has a **time-out** for the back-end (30 seconds by default in ARR). A slow report that takes longer fails at the proxy even though the app is still working.
- If the back-end is down or unreachable, the user sees an error from IIS, usually `502` or `503`, not from the app. Test the app directly on its port before you blame IIS.
- ASP.NET Core apps have another option: the **ASP.NET Core Module** (installed with the .NET Hosting Bundle) lets IIS start and manage the app itself, which is often simpler than ARR for that one case.

### In practice
- Install **URL Rewrite** and **Application Request Routing** from Microsoft's IIS downloads, then reopen IIS Manager. At the server level you will see **URL Rewrite** and **Application Request Routing Cache**.
- Turn the proxy on, in IIS Manager (server node, **Application Request Routing Cache**, **Server Proxy Settings**, **Enable proxy**) or with PowerShell:

```powershell
Set-WebConfigurationProperty -PSPath 'MACHINE/WEBROOT/APPHOST' -Filter 'system.webServer/proxy' -Name 'enabled' -Value 'True'
```

- Add a rule to the site's `web.config` that forwards every request to the local app:

```xml
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="ToApp" stopProcessing="true">
          <match url="(.*)" />
          <action type="Rewrite" url="http://localhost:5000/{R:1}" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

`{R:1}` is whatever the pattern in `match` captured, so `/orders/12` becomes `http://localhost:5000/orders/12`.

- Check that the app itself answers before testing through IIS, then test through IIS:

```powershell
Invoke-WebRequest http://localhost:5000/ -UseBasicParsing | Select-Object StatusCode
Invoke-WebRequest https://intranet.harborline.local/ -UseBasicParsing | Select-Object StatusCode
```

- Make sure the app is not reachable around the proxy: bind it to `localhost` (or `127.0.0.1`) in the app's own settings, and do not create a firewall rule for its port.
- To pass the original scheme on, add a server variable in a rule. IIS blocks new server variables until you list them as allowed in URL Rewrite (**View Server Variables**), then set `HTTP_X_FORWARDED_PROTO` to `https` in the rule.
- When a user reports an error, work from the outside in: reproduce it, find the request in the IIS log by time and status, then look at the app's own log for the same time. A `502` or `503` with no matching line in the app log means the request never reached it.
- Only use ARR for sites you control. Do not forward requests to any address a user supplies in the URL, because that lets attackers use your server to reach internal systems.

### Common mistakes
- Adding a rewrite rule but forgetting to turn on **Enable proxy**, so requests fail or return errors.
- Leaving the app listening on all network addresses, so users can reach it directly and bypass HTTPS, logging and any rules on the proxy.
- Trusting `X-Forwarded-For` from any client. Anyone can send that header; only trust it when it comes from your proxy.
- Redirect loops or broken links because the app thinks it is on `http://localhost:5000` and writes that into its pages.
- Raising the app's time-out but not the proxy's, so long requests still end at 30 seconds.
- Debugging only in IIS when the back-end process has stopped.

### Key terms
- **Reverse proxy**: a server that accepts user requests and forwards them to a back-end server.
- **Back-end**: the app server behind the proxy, not reachable by users directly.
- **URL Rewrite**: the IIS module that matches requests and rewrites, redirects or blocks them.
- **Application Request Routing (ARR)**: the IIS module that forwards a request to another server.
- **`X-Forwarded-For` / `X-Forwarded-Proto`**: headers the proxy adds so the app knows the original client address and scheme.
- **Preserve host header**: a setting that sends the back-end the host name the user typed.
