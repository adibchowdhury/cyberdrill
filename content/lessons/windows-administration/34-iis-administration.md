# Module 34: IIS Administration

**Internet Information Services (IIS)** is the web server built into Windows Server. Companies use it for intranet sites, internal tools, web apps and APIs, and a Windows administrator is often asked to install it, publish a site and keep it healthy. This module covers installing IIS, creating sites and bindings, isolating sites in application pools, turning on HTTPS with a certificate from your own CA (module 33), and reading the logs when something breaks.

## Lesson 1: Install IIS

Harborline's HR team has built a small internal website for booking meeting rooms. It is a folder of web pages, and someone needs to make those pages available to everyone in the company at `http://intranet.harborline.local`. The software that listens for browser requests and sends the right file back is a **web server**, and on Windows Server it is IIS. In this lesson you will learn how IIS is put together, what to install and what to leave out, how to confirm it works, and where its settings live.

### What a web server does

When someone types an address into a browser, the browser opens a network connection to the server, normally on TCP port 80 for HTTP or port 443 for HTTPS, and sends a **request**: "give me the page at this path". The web server finds the matching file or runs the program that produces the page, and sends back a **response** made of a **status code** (200 for success, 404 for not found and so on) and the content. Everything in this module is about controlling that exchange: which requests reach which site, who is allowed to answer them, and how to see what happened afterwards.

### The parts of IIS

IIS is not one program. It has a few cooperating pieces, and knowing their names helps when you read an error message. **HTTP.sys** is a driver in the Windows kernel that listens on the network. It receives requests, checks them for obvious problems, and holds them in a queue for the right site. The **World Wide Web Publishing Service**, shortened to **W3SVC**, is the Windows service that starts and manages the sites. Your own site code runs in separate **worker processes** called `w3wp.exe`, which you will meet in lesson 3. Because the pieces are separate, a crash in one site's code does not take down the part that listens on the network.

IIS is also **modular**. Everything it can do, from serving static files to compressing responses to checking Windows sign-ins, is a separate component that can be added or removed. This is also a security benefit: each component you do not install is code that cannot contain a flaw and cannot be attacked, and it also saves memory. That is the reason for the main rule of installing IIS: add what the site needs and nothing more.

### Roles and role services

In Windows Server terms, IIS is the **Web Server (IIS)** role, whose feature name is `Web-Server`. Inside the role are many **role services**, the individual components. The default selection gives you what a plain site needs: serving static content, default documents (the page shown when the address names a folder), directory browsing, HTTP error pages, logging and request filtering. You add others only for a reason. `Web-Asp-Net45` is for ASP.NET applications. `Web-Windows-Auth` lets the site sign users in with their domain accounts. `Web-Http-Redirect` sends visitors from one address to another. The management console, **IIS Manager**, is a separate piece called `Web-Mgmt-Console`, which the `-IncludeManagementTools` switch installs for you.

### What a fresh install gives you

A new installation creates one site named **Default Web Site**. Its files are in `C:\inetpub\wwwroot`, and it listens on port 80. Browsing to `http://localhost` on the server shows the IIS welcome page. It proves the server works, and on a production machine it should be replaced or stopped, because a welcome page tells outsiders what software you run and that nobody finished setting it up.

The pages you publish yourself belong in a folder of their own, not in `wwwroot`. Putting each site's files in its own folder, such as `C:\inetpub\intranet`, makes it clear which files belong to which site, lets you give each site its own permissions, and means that deleting or replacing one site cannot touch another. Lesson 2 shows how to point a new site at such a folder.

### Where the settings live

IIS keeps its configuration in text files in XML format, in `C:\Windows\System32\inetsrv\config`. The main one is `applicationHost.config`, which holds every site, binding and application pool. IIS Manager and PowerShell are just tools that edit these files for you. Knowing that has a practical benefit: before a big change, you can copy the folder as a backup, and if something breaks you can compare the file to the copy.

IIS also reads small `web.config` files that live inside a site's own folder. They hold settings that belong to that site, such as redirect rules or custom error pages, and they travel with the site's files when you copy the folder to another server. Settings in `web.config` apply to that site and below, while `applicationHost.config` applies to the whole server, so when a setting seems to be ignored, check both places.

### Reaching the server

A site that works on the server may still be unreachable for everyone else. Windows Firewall includes rules for web traffic called **World Wide Web Services (HTTP Traffic-In)** and its HTTPS equivalent, and they must be enabled for ports 80 and 443. Any firewall between the users and the server must allow the same ports. Test first from the server with `localhost`, and then from another computer, because those two tests fail for completely different reasons.

The two tests separate problems cleanly. If `localhost` works but another computer cannot connect, the cause is on the path between them: a firewall, a name that does not resolve, or a binding that listens on the wrong address. If `localhost` itself fails, the cause is on the server, in the service, the site or its files.

### In practice

- Install IIS with its management tools:

```powershell
Install-WindowsFeature -Name Web-Server -IncludeManagementTools
```

- Add role services you need, and list what is installed:

```powershell
Install-WindowsFeature -Name Web-Windows-Auth, Web-Http-Redirect
Get-WindowsFeature Web-* | Where-Object Installed
```

The first command adds Windows authentication and the redirect feature. The second lists every IIS feature that is installed, so you can compare it with what the site needs.

- Check that the service runs and test the default page from the server itself:

```powershell
Get-Service W3SVC
Invoke-WebRequest -Uri http://localhost -UseBasicParsing | Select-Object StatusCode
```

A `StatusCode` of 200 means IIS answered. A connection error means the service is stopped or the site is not bound to port 80.

- Open IIS Manager with `inetmgr`. The left pane shows the server with its **Application Pools** and **Sites**.
- IIS can also be managed with `appcmd.exe`, found in `C:\Windows\System32\inetsrv`, and with PowerShell. The `WebAdministration` module (`Import-Module WebAdministration`) is used in this module. There is also a newer `IISAdministration` module.

### Common mistakes

- Installing every role service "just in case", which adds attack surface and patching work for features nobody uses.
- Leaving the Default Web Site and its welcome page running on a production server.
- Testing only from the server itself, then finding that the firewall or DNS blocks real users.
- Editing `applicationHost.config` by hand without a backup.

### Key ideas

- A web server receives HTTP requests and returns responses made of a status code and content.
- IIS is made of HTTP.sys (listens), W3SVC (manages) and worker processes (run your code).
- IIS is modular, so install only the role services a site needs.
- A fresh install creates Default Web Site in `C:\inetpub\wwwroot` on port 80.
- All settings are XML files in `C:\Windows\System32\inetsrv\config`; back them up before big changes.

### Key terms

- **IIS**: Internet Information Services, the Windows web server.
- **Role service**: one optional component of the Web Server role.
- **HTTP.sys**: the kernel driver that receives HTTP requests.
- **W3SVC**: the World Wide Web Publishing Service, which manages sites.
- **IIS Manager (`inetmgr`)**: the graphical management console.
- **`applicationHost.config`**: the main IIS configuration file.

## Lesson 2: Sites and bindings

One server can run many websites at the same time. Harborline wants the room-booking site at `intranet.harborline.local` and a separate site for the warehouse at `warehouse.harborline.local`, both on one server with one IP address. How does IIS know which site a request is meant for? That is what bindings answer. In this lesson you will learn what a site is made of, how a binding sends a request to the right site, and what goes wrong when bindings overlap.

### What a site contains

A **site** in IIS is one website. It has a name, a **physical path**, which is the folder on disk holding its files, one or more **bindings**, and an **application pool**, which lesson 3 covers. It can also contain **applications** and **virtual directories**. A virtual directory maps a part of the web address, such as `/reports`, to a different folder on disk, and an application is a part of the site that can run in its own pool. For a first site you need none of these, so keep it simple.

### How a binding works

A **binding** is the rule that says "this site answers requests that look like this". It is made of up to four parts: a **protocol** (`http` or `https`), an **IP address** (by default "all unassigned", meaning any address the server owns), a **port** (80 for HTTP and 443 for HTTPS by default) and an optional **host name**, such as `intranet.harborline.local`.

The host name is what lets many sites share one IP address and port. A browser always includes the name it was asked to visit in a request header called `Host`. HTTP.sys reads that header and compares it with the bindings. A request for `intranet.harborline.local` goes to the site with that host name; a request for `warehouse.harborline.local` goes to the other. This is called a **host header** binding. Follow it in the diagram: the same IP address and port receive both requests, and the name inside the request decides where each one ends up.

{{visual:iis-host-header-bindings}}

### When bindings collide or miss

Two sites may not have the same combination of IP address, port and host name. If you try to start a second site with an identical binding, it fails with a binding conflict. The usual way this happens is when someone creates a second site on port 80 without a host name while the Default Web Site is already using port 80 with no host name.

The opposite problem is a request that matches no binding exactly. IIS then falls back to a site that has an open binding, meaning one with no host name, on that port. Often that is the Default Web Site, so a typing mistake in the address, or a DNS name that points at the server but has no binding, shows the wrong site's content. When a user reports "I see the wrong website", compare the exact name they typed with the bindings.

### Names, DNS and permissions

A binding only controls what IIS does with a request that has already arrived. Getting the request to the server in the first place is DNS. The name in the binding must resolve to the server's address, so create a DNS record for it, as module 29 showed, or the site will work only by IP address.

The site also needs permission to read its own files. The account that runs the site's code, which lesson 3 explains, must be allowed to read the physical path. Do not give that account write access to the content folder unless the site must save uploaded files, because a flaw in the site then becomes a way to change the site itself.

It helps to picture the whole journey of one request, because each step has its own way to fail. The user's computer asks DNS for the address of the name; the browser connects to that address and port; HTTP.sys on the server matches the request's host name against the bindings; the matching site's application pool runs the code; and the code reads files from the physical path. A DNS failure shows as "server not found", a firewall problem as a time-out, a missing binding as the wrong site or an error from IIS, and a permission problem as `403` or `500`. When a site misbehaves, ask which of these steps the symptom belongs to before changing anything.

Ports deserve one more note. A site can use any free port, but a site on a non-standard port such as 8080 makes users type it, as in `http://intranet.harborline.local:8080`. That is common for test sites and for apps behind a proxy, which lesson 6 covers. For pages meant for everyone, the standard ports are friendlier, with host names doing the work of telling sites apart.

### In practice

- Create the content folder with a test page, then create the site with a host name binding:

```powershell
Import-Module WebAdministration
New-Item -ItemType Directory -Path C:\inetpub\intranet -Force
Set-Content -Path C:\inetpub\intranet\index.html -Value "<h1>Harborline Intranet</h1>"
New-Website -Name "Intranet" -PhysicalPath "C:\inetpub\intranet" -Port 80 -HostHeader "intranet.harborline.local"
```

- List sites and bindings, and add or remove a binding:

```powershell
Get-Website
Get-WebBinding -Name "Intranet"
New-WebBinding -Name "Intranet" -Protocol http -Port 8080 -HostHeader "intranet.harborline.local"
Remove-WebBinding -Name "Intranet" -Protocol http -Port 8080 -HostHeader "intranet.harborline.local"
```

`Get-Website` shows each site with its state and physical path. `Get-WebBinding` shows the bindings of one site.

- Start and stop sites without deleting them:

```powershell
Stop-Website -Name "Default Web Site"
Start-Website -Name "Intranet"
```

- Add the DNS record and test the name. The DNS command runs on the DNS server, and the address is an example:

```powershell
Add-DnsServerResourceRecordA -ZoneName "harborline.local" -Name "intranet" -IPv4Address 10.20.0.50
Invoke-WebRequest -Uri http://intranet.harborline.local -UseBasicParsing
```

- To test a binding before the DNS record exists, send the host name yourself: `Invoke-WebRequest -Uri http://10.20.0.50 -Headers @{ Host = "intranet.harborline.local" } -UseBasicParsing`.

### Common mistakes

- Starting a second site on the same port with no host name, and getting a conflict with the Default Web Site.
- Creating the site but not the DNS record, so only the IP address works.
- Pointing the physical path at a folder the site's account cannot read, which produces a `403` or `500` error.
- Changing a binding and forgetting that bookmarks and links used the old one.

### Key ideas

- A site is a folder of files plus bindings, an application pool and optional applications.
- A binding is a protocol, IP address, port and optional host name.
- IIS uses the `Host` header of the request to choose among sites sharing an address and port.
- Identical bindings conflict; a request matching nothing falls back to a site with an open binding.
- DNS and file permissions are separate from bindings and must be set up too.

### Key terms

- **Site**: one website in IIS, with files, bindings and an application pool.
- **Binding**: the protocol, IP address, port and host name a site answers to.
- **Host header**: the host name the browser sends, used to pick the site.
- **Physical path**: the folder that holds a site's files.
- **Virtual directory**: a URL path mapped to a folder elsewhere.
- **`New-Website`**: the PowerShell command that creates a site.

## Lesson 3: Application pools

Suppose the warehouse site has a bug that makes it use more and more memory until it crashes. If every site on the server ran inside the same process, the crash would take the room-booking site down with it, and so would a security flaw that let an attacker run code. An **application pool** is IIS's answer. It is a boundary around one or more sites, with its own worker process, its own settings and its own identity. In this lesson you will learn what a pool controls, how pool identities keep a compromised site contained, and how recycling and time-outs affect the people using the site.

### What a pool is

Each pool starts a worker process, `w3wp.exe`, and the code for the sites in that pool runs inside it. Every site and application is assigned to exactly one pool. After installation there is a **DefaultAppPool**, and you create others. If a site in one pool crashes, only its own worker process stops, and IIS can start a fresh one, so sites in other pools carry on. A good habit is one pool per site, or per group of applications that really must share a fate.

### The identity of a pool

Every program on Windows runs as some account, and what the program can do depends on what that account may do. The pool's **identity** is the account its worker process runs as. The default, since IIS 7.5, is **ApplicationPoolIdentity**, a virtual account that Windows creates for each pool with the name `IIS AppPool\<pool name>`, for example `IIS AppPool\IntranetPool`. It needs no password and has very few rights. That is exactly what you want: if an attacker finds a flaw in the site and runs commands, they run as an account that can do almost nothing.

Because each pool has its own identity, you can give permissions precisely. To let the Intranet site read its folder, you grant `IIS AppPool\IntranetPool` read access to that folder only, and the warehouse site's identity gets nothing there. Older versions of IIS ran every pool as `Network Service`, and Microsoft's documentation explains the problem with that: many Windows services shared the same identity and could tamper with one another, so a flaw in one site's code reached further than it should. Running a pool as `LocalSystem` or another account with high rights is worse, because an attacker who exploits the site then holds those rights. When a site fails with "access denied", the fix is to grant the pool's identity the specific permission it lacks. Switching the pool to an administrator account makes the error disappear and makes the server far easier to take over. When a site must reach another server as a domain account, use a custom account, preferably a managed service account, which Windows can change the password for by itself, with only the rights that site needs.

### Runtime version

A pool also has a **.NET CLR version** setting that says which version of the .NET Framework its managed code uses, `v4.0` for classic ASP.NET applications, or **No Managed Code** for static sites and for modern .NET apps that bring their own runtime. Choosing No Managed Code for a plain HTML site avoids loading a runtime it does not use.

Choosing No Managed Code for a plain HTML site also makes it start faster and use less memory, which is why the setting is worth checking whenever you create a pool. If a site shows an error about the wrong framework version after you move it to a new pool, this setting is the first place to look.

### Recycling and idle time-out

Long-running programs slowly leak memory, so IIS **recycles** pools. Recycling means starting a new worker process and shutting down the old one once it has finished its current requests. By default this happens on a timer, every 1,740 minutes, which is 29 hours, and an administrator can also trigger it. Because the new process starts before the old one stops, a recycle should be invisible to users.

IIS also stops a worker process that has had no requests for a while. This **idle time-out** is 20 minutes by default, and the default action is to terminate the process. At the next request IIS starts a new one, so the first visitor after a quiet period waits a little longer. For a site that must always respond quickly you can set the time-out to zero to disable it.

### When a pool stops

IIS watches for pools that crash again and again. After too many failures in a short time, **rapid-fail protection** stops the pool, and every request to its sites gets `503 Service Unavailable`. A `503` therefore usually means "look at the pool", not "look at the site". The Windows Application and System event logs record why the pool failed, and the cause is often a changed password for the pool's account, a bad identity setting, or a crash in the site's own code.

### In practice

- Create a pool for the Intranet site, set it to No Managed Code, and assign the site to it:

```powershell
New-WebAppPool -Name "IntranetPool"
Set-ItemProperty -Path IIS:\AppPools\IntranetPool -Name managedRuntimeVersion -Value ""
Set-ItemProperty -Path IIS:\Sites\Intranet -Name applicationPool -Value "IntranetPool"
```

An empty `managedRuntimeVersion` means No Managed Code.

- Allow the pool's identity to read the site's folder:

```powershell
icacls C:\inetpub\intranet /grant "IIS AppPool\IntranetPool:(OI)(CI)RX"
```

`(OI)(CI)` makes the permission apply to files and subfolders, and `RX` means read and execute.

- See the pools and their state, and restart one:

```powershell
Get-ChildItem IIS:\AppPools
Get-WebAppPoolState -Name "IntranetPool"
Restart-WebAppPool -Name "IntranetPool"
```

- In IIS Manager, open **Application Pools**, select a pool and use **Advanced Settings** to see its identity, recycling and idle time-out.
- When a site returns `503`, check whether its pool is `Stopped`, read the System and Application event logs, fix the cause, then start it with `Start-WebAppPool -Name "IntranetPool"`.

### Common mistakes

- Putting every site in DefaultAppPool, so one failing site takes the others down.
- Running a pool as an administrator or `SYSTEM` to fix a permissions problem.
- Granting permissions to `Everyone` instead of to one pool's identity.
- Restarting the whole server, or running `iisreset`, when recycling one pool would do.

### Key ideas

- A pool is a worker process and settings shared by the sites assigned to it; a crash stays inside its pool.
- The default identity is a virtual account, `IIS AppPool\<name>`, with very few rights; grant it only what the site needs.
- Never solve a permission error by raising the pool's rights.
- IIS recycles pools every 29 hours by default and stops idle workers after 20 minutes.
- A `503` often means the pool has been stopped by rapid-fail protection.

### Key terms

- **Application pool**: an isolated worker process and settings for one or more sites.
- **`w3wp.exe`**: the IIS worker process that runs a pool.
- **ApplicationPoolIdentity**: the default virtual account, `IIS AppPool\<name>`.
- **Recycling**: replacing a pool's worker process on a schedule or on demand.
- **Idle time-out**: how long a worker process waits with no requests before it is shut down.
- **Rapid-fail protection**: the automatic stop of a pool that keeps crashing.

## Lesson 4: Configure HTTPS

An ordinary HTTP connection sends everything as readable text. Anyone who can see the network, such as someone on the same wireless network or a compromised device in between, can read a password typed into the site, or even change the page on its way to the user. **HTTPS** is HTTP carried inside an encrypted connection, so the data cannot be read or altered in transit, and the browser can check that it is talking to the real server. Even an internal site that handles sign-ins should use it. This lesson shows what HTTPS needs, how to bind a certificate to a site in IIS, and how to send HTTP visitors to HTTPS.

### What HTTPS adds

HTTPS uses **TLS** (Transport Layer Security). When the browser connects, the server presents a **certificate**, a document that says "this public key belongs to `intranet.harborline.local`" and is signed by a **certificate authority** (CA). The browser checks the signature, checks that the name on the certificate matches the name it asked for, and checks that the certificate has not expired. If all of that is correct, the two sides agree on keys and encrypt everything that follows. If any check fails, the browser shows a full-page warning, and users who get used to clicking through warnings become easy targets.

### What the certificate must contain

For IIS the certificate must be in the computer's **Personal** certificate store, `Cert:\LocalMachine\My`, and the server must hold its **private key**, because the key is what proves the server is who the certificate says. The certificate must have the site's name in its **Subject Alternative Name** (SAN) list and a **Server Authentication** purpose. Browsers match the name they typed against the SAN, so a certificate for `intranet.harborline.local` is not valid for `intranet` or for the server's IP address.

For an internal site, the right source is your own CA, which module 33 set up, using a web server template such as `Harborline Web`. Domain-joined computers already trust that CA, so there is no warning. A certificate from a CA the computer does not trust, including one you make yourself with a quick command, still shows the warning.

### The HTTPS binding

HTTPS is added to a site by a second binding with protocol `https`, port 443, usually a host name, and the certificate to use. This leads to a technical problem that **Server Name Indication** (SNI) solves. The TLS handshake happens before the browser sends the `Host` header, so without more help the server would have to choose a certificate before it knows which site is wanted. SNI lets the browser say the name it wants as part of the handshake. In IIS you turn it on with the **Require Server Name Indication** option on the binding. Then several HTTPS sites with different names can share one IP address and port 443, each with its own certificate. Without SNI, each HTTPS site needs its own IP address.

### How a visitor checks the result

A visitor sees HTTPS working as a padlock icon beside the address. Selecting it shows who the certificate was issued to, who issued it, and when it expires. As the administrator, you test from a browser on a different computer, using the same name users type, because a test from the server itself can succeed on the server's own trust settings while ordinary users get a warning. If the warning says the name does not match, the SAN list is wrong. If it says the issuer is not trusted, the computer does not trust your CA. If it says the certificate has expired, the date is the problem. Each message points to a different fix.

### What happens to port 80

Adding HTTPS does not remove the HTTP binding. Port 80 keeps answering, and users who type the plain address or follow an old link still arrive over HTTP and may sign in without protection. The usual answer is to **redirect** port 80 to HTTPS: the server replies with a redirect status pointing to the `https://` address, and the browser follows it.

IIS has no redirect configured by default. One way is the **HTTP Redirect** role service, applied to a site whose only job is to answer on port 80. Another is the **URL Rewrite** module, a separate download from Microsoft that is not part of a default IIS install, with a rule that redirects requests when HTTPS is off. Be careful not to put a redirect rule on a site that has both bindings, because the HTTPS request then matches the rule and is redirected to itself forever.

### Expiry

Certificates expire, usually after months or a year or two. A site with an expired certificate shows a warning to every user until it is replaced. Track expiry dates, and use auto-enrollment and renewal where your CA offers it, as module 33 explained.

A useful habit is to look up expiry dates before they become urgent. The certificate store shows each certificate's `NotAfter` date, and a short PowerShell command can list every certificate in `Cert:\LocalMachine\My` that expires within the next 30 days. When a replacement is installed, the HTTPS binding must be pointed at the new certificate, because a binding keeps using the certificate it was given until you change it. Renewing the certificate in the store does not by itself fix the site.

### In practice

- Request a certificate from the internal CA. This works on a domain-joined server that is allowed to enroll for the template:

```powershell
Get-Certificate -Template "HarborlineWeb" -DnsName "intranet.harborline.local" -CertStoreLocation Cert:\LocalMachine\My
```

- Find the certificate, add an HTTPS binding with SNI, and attach the certificate:

```powershell
$cert = Get-ChildItem Cert:\LocalMachine\My | Where-Object { $_.DnsNameList.Unicode -contains "intranet.harborline.local" } | Sort-Object NotAfter | Select-Object -Last 1
New-WebBinding -Name "Intranet" -Protocol https -Port 443 -HostHeader "intranet.harborline.local" -SslFlags 1
(Get-WebBinding -Name "Intranet" -Protocol https).AddSslCertificate($cert.Thumbprint, "My")
```

The first line picks the newest certificate for that name. `-SslFlags 1` turns on Require Server Name Indication.

- In IIS Manager the same steps are: select the site, choose **Bindings**, **Add**, set the type to **https**, enter the host name, tick **Require Server Name Indication**, and choose the certificate.
- Check the binding and test from the command line:

```powershell
Get-WebBinding -Name "Intranet"
Invoke-WebRequest -Uri https://intranet.harborline.local -UseBasicParsing | Select-Object StatusCode
```

- Set up one redirect and test that `http://intranet.harborline.local` ends on the HTTPS address.
- Open `https://intranet.harborline.local` in a browser on another domain-joined computer and look for the padlock. Select it to read the certificate and the chain behind it.

### Common mistakes

- Using a certificate whose SAN does not match the name typed in the browser.
- Installing the certificate without its private key, or in the Current User store instead of Local Machine.
- Forgetting to open port 443 in the firewall.
- Adding HTTPS and leaving HTTP open with no redirect, so users keep signing in over HTTP.
- Letting the certificate expire because nobody tracked the date.
- Putting a redirect rule on a site with both bindings, which causes an endless loop.

### Key ideas

- HTTPS is HTTP inside TLS; the certificate lets the browser check the server's identity.
- The certificate needs the site's name in its SAN, a Server Authentication purpose, and its private key in the Local Machine Personal store.
- An internal CA certificate is trusted by domain-joined computers; other certificates show a warning.
- Server Name Indication lets many HTTPS sites share one IP address and port 443.
- Port 80 still answers after HTTPS is added, so redirect it deliberately.

### Key terms

- **HTTPS / TLS**: HTTP carried over an encrypted, authenticated connection.
- **Server certificate**: the certificate a site uses to prove its identity.
- **Subject Alternative Name (SAN)**: the list of names a certificate is valid for.
- **SNI**: Server Name Indication, which lets many HTTPS names share one IP address and port.
- **Personal store**: `Cert:\LocalMachine\My`, where server certificates are kept.
- **URL Rewrite**: an optional IIS module that applies rules to URLs, including redirects.

## Lesson 5: IIS logging

On Monday morning a user from the warehouse says that the booking site "was broken on Friday afternoon". Nobody else noticed and nothing has changed since. You cannot reproduce it, so you need a record of what actually happened. IIS writes one line to a log file for every request it handles: who asked, for what, when, and what answer they got. In this lesson you will learn what a log line contains, how to read the status codes in it, where the files go, and how to keep them from filling the disk.

### What gets logged and where

By default IIS writes **W3C extended** logs. They are plain text, one file per site per day, with one line per request, and fields separated by spaces. The default folder is `C:\inetpub\logs\LogFiles`, with a subfolder for each site named `W3SVC` followed by the site's ID number, for example `W3SVC2`. Comment lines at the top of each file, starting with `#Fields:`, list the columns that follow. IIS starts a new file each day by default, or on another schedule that you can set: hourly, weekly, monthly or when the file reaches a size.

The fields you will use most are the date and time, the client's IP address (`c-ip`), the request method (`cs-method`, such as GET or POST), the path requested (`cs-uri-stem`) and any query string (`cs-uri-query`), the user name when the visitor signed in (`cs-username`), the server port, the browser (`cs(User-Agent)`), the status code (`sc-status`), the sub-status (`sc-substatus`), the Windows error code (`sc-win32-status`) and the time the request took in milliseconds (`time-taken`). Which fields are recorded can be changed in IIS Manager under **Logging** and **Select Fields**.

### Time in the log is UTC

In the W3C format, the time stamp of every record is in UTC, whatever the server's own time zone. This trips up many administrators. If the warehouse user says the failure happened at 3 p.m. on Friday and the server is on US Central time, you need to look near 9 p.m. UTC in winter. Convert first, then search.

Most people also remember a time only roughly ("around lunchtime"), so search a window of an hour or two on either side. If you run servers in several time zones, it is simplest to do all log reading in UTC and convert only when you talk to the user.

### Reading the status code

The `sc-status` field is the result of the request. The first digit tells you the family. A 2xx code means success, and 200 is a normal success. A 3xx code is a redirect, for example 301 or 302. A 4xx code means the client's request could not be satisfied: 401 means authentication is needed, 403 means access is forbidden, and 404 means the file is not there. A 5xx code means the server failed: 500 is an error in the site, and 503 means the service is unavailable, often because its pool has stopped.

The **sub-status** gives the exact reason within the family, written after a dot, such as `404.0` for a missing file or `403.14` for a folder with no default document where directory browsing is off. Combined with the Windows status code, it usually names the cause outright. When a request takes long, `time-taken` shows how many milliseconds IIS spent on it, which tells you whether the slowness is in the site or somewhere else.

### Failures that never reach the site log

Some requests fail before they reach a site, for example a malformed request, or a request for a site whose pool is stopped. HTTP.sys records these in separate **HTTPERR** logs, in `C:\Windows\System32\LogFiles\HTTPERR`. When a user reports an error and you find nothing in the site log, look there.

These logs are plain text too, and each line names the reason a request was dropped, such as an invalid header or a connection that ended before the request was complete. Many `503` errors for a site whose pool stopped appear here with the name of the pool, which is quicker than hunting through the Windows event logs. Make sure you know where both log folders are before an incident, not during one.

### Keeping logs under control

IIS never deletes old log files. A busy site writes a lot of data every day, and without a cleanup job the disk fills slowly until the day it is full. Decide how long you must keep logs, perhaps for 30 or 90 days depending on policy, archive or compress what you need, and delete the rest on a schedule. Move the log folder off the system drive, to a data volume, so that a flood of log data can never fill the drive that Windows runs from.

Logs also hold personal information: user names, IP addresses and the URLs people visit, which sometimes contain identifying data. Restrict the log folder to administrators and keep logs only as long as your policy allows.

### In practice

- Move a site's logs to another drive and set the rollover to daily:

```powershell
New-Item -ItemType Directory -Path D:\IISLogs -Force
Set-ItemProperty -Path IIS:\Sites\Intranet -Name logFile.directory -Value "D:\IISLogs"
Set-ItemProperty -Path IIS:\Sites\Intranet -Name logFile.period -Value "Daily"
```

The same settings are in IIS Manager under the site's **Logging** page.

- Find the site's ID, which gives you the subfolder name, and read the newest lines:

```powershell
(Get-Website -Name "Intranet").Id
Get-ChildItem D:\IISLogs -Recurse -Filter *.log | Sort-Object LastWriteTime | Select-Object -Last 1 | Get-Content -Tail 10
```

The folder for a site is `D:\IISLogs\W3SVC<ID>`.

- Show only the server errors:

```powershell
Select-String -Path D:\IISLogs\W3SVC*\*.log -Pattern " 500 | 503 "
```

- Delete logs older than 30 days. Run it with `-WhatIf` first, which shows what would be removed without removing it:

```powershell
Get-ChildItem D:\IISLogs -Recurse -Filter *.log | Where-Object LastWriteTime -lt (Get-Date).AddDays(-30) | Remove-Item -WhatIf
```

- A reliable order for troubleshooting: reproduce the problem, convert the reported time to UTC, find the request by time and client address, read its status and sub-status, then check the pool, file permissions and binding.

### Common mistakes

- Leaving logs on the system drive with no cleanup until the server runs out of space.
- Reading log times as local time when they are UTC.
- Leaving the log folder readable by everyone when it holds user names and addresses.
- Looking only at the site log when the failure is in the HTTPERR log.
- Turning logging off to save space and losing the evidence the next time something breaks.

### Key ideas

- IIS writes one W3C text log line per request, one file per site per day, in a `W3SVC<ID>` folder.
- Times in W3C logs are UTC.
- The status code and sub-status say what happened: 2xx success, 3xx redirect, 4xx client problem, 5xx server problem.
- Failures before the site is reached are in the HTTPERR logs.
- IIS never deletes logs, so plan retention, and protect them because they hold personal data.

### Key terms

- **W3C extended log**: the default IIS text log format, one line per request.
- **`W3SVC<ID>`**: the log folder for the site with that ID.
- **Status code and sub-status**: the HTTP result of a request, and extra detail about it.
- **UTC**: the time zone used for W3C log time stamps.
- **HTTPERR log**: the log for failures that happen before a request reaches a site.
- **Retention**: how long logs are kept before they are deleted.

## Lesson 6: Running apps behind a reverse proxy

Harborline's developers have written an order-tracking service with a modern framework. It is its own small web server that listens on a private port, `5000`, and it knows nothing about certificates, host names or Windows sign-in. Users should not have to type `:5000`, and nobody wants to open a new firewall port to the app. A **reverse proxy** solves it. IIS accepts the user's request on port 443, passes it to the app on the same machine, and returns the answer, so the app is reached only through IIS. This lesson explains how that works, how to set it up, and what changes for the app.

### What a reverse proxy is

A **proxy** stands between two parties and passes messages between them. A forward proxy sits in front of users and speaks on their behalf, for example to a website on the internet. A **reverse proxy** sits in front of servers. The user only ever talks to the proxy, and the proxy talks to one or more **back-end** servers that the user never sees. IIS gives you the HTTPS certificate, the site name, the logging you learned in lesson 5 and rules to filter requests, while the app stays on a private port that no firewall rule exposes.

### The two modules IIS needs

IIS does this with two add-on modules from Microsoft, neither installed by default. **URL Rewrite** lets you write rules that match a request's address and decide what to do with it. **Application Request Routing** (ARR) is the part that can send a request on to another server. A rule that rewrites to another address is not enough on its own: Microsoft's documentation notes that the reverse proxy function is disabled by default, so you must open ARR at the server level and tick **Enable proxy**. People who forget this wonder why a correct rule does nothing.

### The path of a request

Follow one request. The user's browser opens an HTTPS connection to `https://tracking.harborline.local/orders/12`. IIS ends the TLS connection with its certificate, and finds the site by host name. A rewrite rule matches the path and turns the address into `http://localhost:5000/orders/12`. ARR sends that to the app, receives the response, and passes it back to the browser. The app's reply never leaves the machine except through IIS. Only the connection to the user needs HTTPS, because the hop to `localhost` never crosses a network.

For this to be secure the app must be reachable only through the proxy. Configure it to listen on `localhost` (`127.0.0.1`) only, and do not create a firewall rule for its port. If the app listens on every address, users on the network can type `http://server:5000` and skip the certificate, the logs and every rule you set on the proxy.

### What the app can no longer see

The app now receives its requests from IIS, not from users, so the connection appears to come from `127.0.0.1`. To pass on the real information, a proxy adds headers: `X-Forwarded-For` carries the client's address, and `X-Forwarded-Proto` says whether the user came in over `http` or `https`. The app must be set to read these headers or its logs will show only `127.0.0.1`, and any link it builds may use the wrong scheme.

Trust must be limited. Anyone can send a header called `X-Forwarded-For` from their own browser, so the app should accept it only from the proxy's address. The same care applies to links: if the app builds web addresses from the `Host` header and IIS passes its own host name instead of the one the user typed, links inside the page point to the wrong place. Use the **Preserve host header** setting, or give the app its public name in its own configuration. For apps that write absolute links into their pages, URL Rewrite can also use outbound rules to change the links in the response before it goes back to the user.

### Time-outs and errors

A proxy adds a second place where a request can fail. ARR gives up waiting for the back-end after a **time-out**, 30 seconds by default, so a report that takes a minute fails at the proxy even though the app is still working. Raise the proxy's limit as well as the app's if long requests are legitimate. When the back-end is stopped or unreachable, the user sees an error produced by IIS, typically `502` or `503`, not by the app. Test the app directly on its own port before blaming IIS.

ASP.NET Core apps have a simpler option: the **ASP.NET Core Module**, installed with Microsoft's hosting bundle, lets IIS start and manage the app itself. It suits that one kind of app, while ARR works for anything that speaks HTTP.

### Security

Forward only to addresses that you write into the rule. A rule that builds the destination from something the user supplies lets outsiders use your server to reach internal systems. Microsoft also warns that outbound rules that insert request data into a page must encode it, because unencoded text can create cross-site scripting flaws.

Lastly, a reverse proxy collects the traffic for several apps in one place, which makes it a good spot to add protection later, such as request filtering, size limits or authentication, without changing any of the apps. The same fact makes it a high-value target, so patch it promptly, review its logs, and allow only administrators to change its rules.

### In practice

- Install **URL Rewrite** and **Application Request Routing** from Microsoft's IIS downloads, then reopen IIS Manager. At the server level you will see both features.
- Turn the proxy on, either in IIS Manager (server node, **Application Request Routing Cache**, **Server Proxy Settings**, **Enable proxy**) or with PowerShell:

```powershell
Set-WebConfigurationProperty -PSPath 'MACHINE/WEBROOT/APPHOST' -Filter 'system.webServer/proxy' -Name 'enabled' -Value 'True'
```

- Add a rule to the site's `web.config` that sends every request to the local app:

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

- Test the app directly first, then through IIS:

```powershell
Invoke-WebRequest http://localhost:5000/ -UseBasicParsing | Select-Object StatusCode
Invoke-WebRequest https://intranet.harborline.local/ -UseBasicParsing | Select-Object StatusCode
```

- Check that the app is not reachable around the proxy: it should bind to `localhost` in its own settings, and no firewall rule should exist for its port.
- To tell the app that the user came in over HTTPS, set the `X-Forwarded-Proto` header in a rule. IIS blocks new server variables until you list them as allowed under **View Server Variables** in URL Rewrite.
- When a user reports an error, work from the outside in: find the request in the IIS log by time and status, then look in the app's own log at the same time. A `502` or `503` with nothing in the app log means the request never reached it.

### Common mistakes

- Adding a rewrite rule but forgetting to **Enable proxy**, so requests fail or return errors.
- Leaving the app listening on all network addresses, so users can bypass HTTPS, logging and the proxy's rules.
- Trusting `X-Forwarded-For` from any client instead of only from the proxy.
- Broken links or redirect loops because the app thinks its address is `http://localhost:5000` and writes that into its pages.
- Raising the app's time-out but not the proxy's, so long requests still end at 30 seconds.
- Debugging only in IIS when the back-end process has stopped.

### Key ideas

- A reverse proxy takes requests for a back-end server and returns its answers, so users never reach the back-end directly.
- IIS needs URL Rewrite and Application Request Routing, and the proxy must be switched on with Enable proxy.
- The app should listen only on `localhost` so the proxy cannot be bypassed.
- The app sees the proxy as the client, so it needs `X-Forwarded-For` and `X-Forwarded-Proto`, trusted only from the proxy.
- Errors can now come from the proxy or the back-end, so check both.

### Key terms

- **Reverse proxy**: a server that accepts user requests and forwards them to a back-end server.
- **Back-end**: the app server behind the proxy, not reachable by users directly.
- **URL Rewrite**: the IIS module that matches requests and rewrites, redirects or blocks them.
- **Application Request Routing (ARR)**: the IIS module that forwards requests to another server.
- **`X-Forwarded-For` and `X-Forwarded-Proto`**: headers the proxy adds so the app knows the original client address and scheme.
- **Preserve host header**: a setting that sends the back-end the host name the user typed.
