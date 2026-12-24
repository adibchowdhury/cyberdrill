# Module 35: Remote Desktop Services

**Remote Desktop Services (RDS)** lets many users each open their own desktop session on a shared Windows Server from anywhere, over the **Remote Desktop Protocol (RDP)**. Companies use it to give remote staff a managed desktop, to run a legacy application that is hard to install on every laptop, and to keep data in the data centre instead of on a home PC. This module covers the RDS roles and how they fit together, session hosts and collections, the connection broker, RD Gateway for safe access from the internet, RDS licensing, and how Azure Virtual Desktop and Windows 365 compare. One example runs through it: Harborline, a company whose staff need to work from home.

## Lesson 1: Remote Desktop Services roles

Harborline's remote staff use a finance application that only runs well on a server in the office, next to its database. Today the staff either drive in or ask IT to install the application on their home laptops, which never works for long. The company wants each person to sign in from home, see a desktop that runs on a Harborline server, and have nothing sensitive stored on the home computer. Remote Desktop Services is the Windows Server answer to that problem. By the end of this lesson you should be able to name each RDS role, say what it does, and choose which servers to put the roles on.

### The idea: many desktops on one server

A normal Windows desktop runs on the computer in front of you. With RDS, the programs run on a server, and your computer only shows the screen and sends back your keystrokes and mouse movements. The conversation between your computer and the server uses the **Remote Desktop Protocol (RDP)**, which by default travels over TCP port 3389. The program on your side is the Remote Desktop client, which exists for Windows, macOS, iOS and Android, and there is also a version that runs in a web browser.

Windows Server can serve many people at the same time because each person gets a separate **session**: a private desktop with its own signed-in user, its own running programs and its own settings. Ten staff connected to one server means ten sessions on that server, which share its processor, memory and disk but cannot see each other's work. This is different from the plain Remote Desktop feature that administrators switch on to manage a server. Windows Server allows two administrative RDP sessions without any extra role, which is enough for two admins and nothing more. Once ordinary users need desktops, you install RDS and buy licences for it.

### The roles and what each one does

RDS is not one program but a set of **role services**, and each one solves one part of the problem. Learning them as a story is easier than memorising a list.

The **Remote Desktop Session Host** (RD Session Host) is where the work happens. It is the server that runs the sessions: every user who connects gets a session here and runs their applications here. When Harborline's finance application is installed, it is installed on the session host.

If Harborline has two or three session hosts, someone has to decide which one a user lands on. That is the **Remote Desktop Connection Broker**. It keeps a list of every session on every host. When a user connects, the broker either sends them back to the session they already have or picks a host with room for a new one.

Users also need to find out what they are allowed to open. **Remote Desktop Web Access** (RD Web Access) is a web page, normally at `https://<server>/RDWeb`, where the user signs in and sees tiles for the desktops and applications they may use. Clicking a tile starts the Remote Desktop client with the right settings.

All of this works inside the office. For staff at home, the company must not open the RDP port to the whole internet, because that is one of the most attacked doors a server can have. The **Remote Desktop Gateway** (RD Gateway) solves this by carrying RDP inside ordinary HTTPS on port 443. Lesson 4 covers it in detail.

Finally, using RDS needs **client access licences** (CALs), and the **Remote Desktop Licensing** role (RD Licensing) is the server that stores them and gives them out. Lesson 5 covers licensing. There is also a **Remote Desktop Virtualization Host** role, which runs full virtual desktops on Hyper-V; this module sticks to session-based desktops.

Read the roles as the chain a connection follows: the user opens RD Web Access, the broker picks a session host, the session host runs the desktop, and the licence server confirms the user may connect. Seeing it as one chain also tells you where to look when something fails: a user who cannot see their desktop tile points to Web Access or the broker, while one who connects and is then thrown out points to licensing or the session host.

### Quick Start, standard deployments and where each role goes

A **deployment** is the set of RDS roles that work together, with the servers they run on. In Server Manager you create one with **Add Roles and Features**, then **Remote Desktop Services installation**, which offers two modes. **Quick Start** installs the broker, Web Access and one session host on a single server and creates a first collection, which suits a lab or a very small office. **Standard deployment** lets you choose a separate server for each role, which is how you plan anything larger. Both modes need the servers to be joined to an Active Directory domain.

For Harborline's 40 remote staff, a sensible first design is one server `HQ-RDS01` holding the broker, Web Access and session host, a second server `HQ-GW01` in the perimeter network holding RD Gateway, and the licensing role on `HQ-RDS01`. As the company grows, the session host is the first thing to multiply, because it is the role that uses the processor and memory. Putting everything on one server is easy, but it also means one failure takes every session down, so larger companies separate the roles and add hosts.

### In practice

- Create a basic deployment from the broker, in an elevated PowerShell window:

```powershell
New-RDSessionDeployment -ConnectionBroker "hq-rds01.harborline.local" `
    -WebAccessServer "hq-rds01.harborline.local" `
    -SessionHost "hq-rds01.harborline.local"
```

`New-RDSessionDeployment` installs the three roles on the servers you name and restarts them. You can run the same wizard in Server Manager instead.

- Check which roles are in the deployment and on which servers:

```powershell
Get-RDServer -ConnectionBroker "hq-rds01.harborline.local"
```

The output lists one row per server and role, for example `hq-rds01.harborline.local` with `RDS-CONNECTION-BROKER`, `RDS-WEB-ACCESS` and `RDS-RD-SERVER`.

- In Server Manager, open **Remote Desktop Services** in the left pane. The **Overview** page shows the deployment as a diagram of roles and servers, and its tasks add or remove them.
- Plan before you install: how many users, which applications, which server holds each role, and how users will reach the deployment from outside the office.

### Common mistakes

- Installing the roles on a server that is not joined to the domain.
- Putting everything on one server for a large user count, so one failure takes every session down.
- Thinking RDS is the same as the two free administrative sessions, then finding that a third user is refused.
- Forgetting that RDS needs licences (lesson 5) before users can rely on it.

### Key ideas

- RDS runs desktops and apps on a server; users only see the screen over RDP.
- Each role does one job: session host runs sessions, broker routes users, Web Access lists what users may open, Gateway carries RDP over HTTPS, Licensing issues CALs.
- Quick Start puts several roles on one server; a standard deployment spreads them out.
- The two administrative sessions are not RDS.

### Key terms

- **RDS**: Remote Desktop Services, the Windows Server role family for shared remote desktops.
- **RDP**: Remote Desktop Protocol, the protocol a Remote Desktop client uses (TCP 3389 by default).
- **Session**: one user's private desktop on a server.
- **Deployment**: the RDS roles and servers that work together.
- **Role service**: one part of RDS, such as the session host or the gateway.
- **Quick Start**: the single-server deployment option.

## Lesson 2: Session hosts

Harborline now has the roles installed, but staff cannot use anything yet, because nothing has been published to them. This lesson is about the session host and about **collections**, the way you group hosts and decide which desktops and apps users see. The session host is a shared server, so a few settings decide whether 40 people have a pleasant day or whether one person's mistake slows everyone down.

### What a session host does and how sessions behave

Each person who connects to the session host gets a session. Windows creates it when the user signs in, loads their profile, starts their desktop and keeps everything running until they sign out. Because many sessions share one machine, the host needs processor, memory and disk for the busiest hour of the day, not the average one. If Harborline's finance application needs about 1 GB of memory per user, 40 users need around 40 GB for that application alone, plus Windows itself and whatever else people open.

A session has a state. It is **active** while the user is working. If the user closes the Remote Desktop window, or their Wi-Fi drops, without choosing sign out, the session becomes **disconnected**: the programs keep running on the server and the memory stays used, waiting for the user to come back. That is useful, because the person reconnects and finds everything as they left it. It is also a cost, since a hundred forgotten disconnected sessions can fill a server. The answer is limits: you tell Windows to end a disconnected session after, say, 60 minutes, and an idle one after 120. The limits are set on the collection.

### Collections: grouping hosts and users

A **session collection** is a group of one or more identical session hosts that publish the same desktop or the same apps to the same people. Users see the collection as a tile in RD Web Access. Microsoft recommends building the hosts in a larger collection from one base image, so that they are the same, because a user may land on any of them.

A collection decides several things. It names the **user group** allowed to connect: Harborline creates a security group `RemoteStaff` and gives only that group access. Behind the scenes, RDS adds the group to the local **Remote Desktop Users** group on the session hosts, so you do not edit it by hand. It also sets the limits above, and it can store each user's profile on a file share using **user profile disks**: a small virtual disk per user, kept on the share, that is attached to whichever host the user lands on. Without it, a user who is sent to a different host would find an empty profile. The share and its permissions must exist first, as taught in module 31.

### Desktops, RemoteApp and installing applications

A collection can publish a whole desktop, individual applications, or both. A **RemoteApp** publishes one program, such as the finance application, so that it opens in its own window on the user's own computer, looking like a local program even though it runs on the server. This is often better than a full desktop: the user does not see a second Start menu, and you expose less.

Whichever you publish, install the applications on the session host before users connect, and install them for all users. A program installed only for the administrator who set the host up will not exist for anyone else. For a small deployment you can install straight onto the hosts; for a larger one, build one image with all the applications and create each host from it, so that every host in the collection matches.

Finally, the collection can be **pooled**, where many users share each host, or **personal**, where each user is assigned one host of their own. Pooled is cheaper, and users must sign in with non-administrative accounts. Personal suits users who need administrator rights or their own installed software, but it needs more servers.

A practical way to choose is to ask what the users need. Harborline's finance staff only run one application and a browser, so a pooled collection with a RemoteApp is enough and keeps costs down. A developer who installs tools and restarts the machine would need a personal desktop, because in a pooled session a restart or an installation would hit everyone else. When you are unsure, start pooled, watch the memory and processor use for a week, and adjust the number of hosts from what you see rather than from a guess.

### In practice

- Create a collection from the broker:

```powershell
New-RDSessionCollection -CollectionName "RemoteStaff Desktop" `
    -SessionHost "hq-rds01.harborline.local" `
    -ConnectionBroker "hq-rds01.harborline.local"
```

- Allow only one group to connect and set session limits (limits are in minutes):

```powershell
Set-RDSessionCollectionConfiguration -CollectionName "RemoteStaff Desktop" `
    -ConnectionBroker "hq-rds01.harborline.local" `
    -UserGroup "HARBORLINE\RemoteStaff" `
    -DisconnectedSessionLimitMin 60 `
    -IdleSessionLimitMin 120
```

- Publish an application as a RemoteApp (the path is an example):

```powershell
New-RDRemoteApp -CollectionName "RemoteStaff Desktop" `
    -DisplayName "Notepad" -FilePath "C:\Windows\System32\notepad.exe" `
    -ConnectionBroker "hq-rds01.harborline.local"
```

- See who is connected and sign out a stuck session:

```powershell
Get-RDUserSession -ConnectionBroker "hq-rds01.harborline.local"
Invoke-RDUserLogoff -HostServer "hq-rds01.harborline.local" -UnifiedSessionID 3
```

`Get-RDUserSession` shows the user, host, session state and ID. `Invoke-RDUserLogoff` ends the session and closes the user's programs, so unsaved work is lost. Send a message first with `Send-RDUserMessage` if the user is still there.

- Before you maintain a host, drain it so new users go elsewhere: `Set-RDSessionHost -SessionHost <name> -NewConnectionAllowed No -ConnectionBroker <broker>`.

### Common mistakes

- Letting disconnected sessions run forever, so memory fills up with sessions nobody uses.
- Installing an application for one user only, or after users are already connected.
- Giving "Domain Users" access when only a small group needs it.
- Signing a user out without warning, and losing their unsaved work.

### Key ideas

- A session host runs one private session per user, so size it for the busiest hour.
- Disconnected sessions keep running; limits end them.
- A collection groups identical hosts, the allowed user group, limits and profile storage.
- RemoteApp publishes a single program instead of a whole desktop.
- Install applications for all users, before users connect.

### Key terms

- **Session host**: the server that runs user sessions.
- **Collection**: a group of session hosts that publish the same desktop or apps.
- **RemoteApp**: a single application published from a session host.
- **Disconnected session**: a session still running after the user left without signing out.
- **User profile disk**: a per-user virtual disk on a file share that holds a profile.
- **Pooled and personal collection**: many users sharing hosts, or one host per user.

## Lesson 3: The connection broker

With one session host, nobody needs to decide where a user goes. Harborline now adds a second one, `HQ-RDS02`, because 40 users are too many for one machine. Suddenly a question appears: when Aisha from accounts connects at 9 a.m., which host gets her, and what happens at 9:15 when her home Wi-Fi drops and she connects again? The **Remote Desktop Connection Broker** answers both.

### What the broker keeps track of

The broker holds the live list of every session in the deployment: which user, on which host, in what state. That list is what makes two things possible. The first is **load balancing**: for a new session, the broker looks at the hosts in the collection and sends the user to one with room, so the 40 users spread across both servers. The second is **reconnection**. When Aisha's Wi-Fi drops, her session is disconnected but still alive on `HQ-RDS02`. When she connects again, the broker finds her entry in its list and sends her to `HQ-RDS02`, not to the lightly loaded `HQ-RDS01`. She gets her open spreadsheet back instead of an empty desktop.

This is why you should not try to balance hosts with DNS round robin when a broker exists. Microsoft states that using DNS round robin to session hosts is not supported when the broker is enabled, since DNS would send Aisha to a random host, ignoring the session list. Clients always go to the broker, and the broker redirects them.

The broker also keeps the deployment's settings: which collections exist, who may connect and which certificates each role uses. It stores them in a database, which by default is the Windows Internal Database on the broker itself.

One consequence is that the broker is a dependency of every connection. If the broker service stops, sessions that are already running carry on, because they are talking directly to their hosts, but nobody can start a new session or reconnect to an old one. Keep that in mind when you plan updates: restarting the broker in the middle of the working day is felt by every user who happens to be connecting or reconnecting at that moment.

### How a connection flows through the broker

A user opens RD Web Access or the Remote Desktop app, signs in and clicks the tile. The client contacts the broker, asking for that collection. The broker checks whether the user already has a session. If yes, it redirects the client to that host. If not, it chooses a host and redirects there. The client then talks directly to the session host over RDP. In other words, the broker is a signpost, not a pipe: once the user is on a host, the broker is not carrying their traffic.

For this to work smoothly, every session host must be added to the **deployment** first, and only then to a collection. A host that is not in the deployment is invisible to the broker. The broker finds hosts by their DNS names, so a host whose name cannot be resolved cannot be added.

### Certificates and high availability

Two practical topics decide whether the broker works well in real life. The first is certificates. RDP connections, RD Web Access and the broker's single sign-on all use certificates, and the client must trust them. A self-signed certificate is fine for a lab, but each user would see a security warning, and training users to click through warnings is a security problem of its own. Microsoft says a released service needs a certificate from a trusted authority, and its name must match the name clients use to reach the server. For internal use, a certificate from your company's own certificate authority (module 33) is fine, because domain computers trust it. For anything reached from the internet, use a public one.

The second is **high availability**. The broker is the most important server in a larger deployment, since without it nobody can connect or reconnect. You can run more than one broker as a cluster, but this needs a shared SQL Server database (Azure SQL Database or a SQL Server availability group) that all brokers use, and a DNS name that points to all of them. A small company like Harborline can run a single broker, if the business accepts that the deployment is down while it is repaired. If it cannot accept that, plan the cluster from the start.

### In practice

- Add a second session host to the existing deployment and then to the collection:

```powershell
Add-RDServer -Server "hq-rds02.harborline.local" -Role "RDS-RD-SERVER" `
    -ConnectionBroker "hq-rds01.harborline.local"
Add-RDSessionHost -CollectionName "RemoteStaff Desktop" `
    -SessionHost "hq-rds02.harborline.local" `
    -ConnectionBroker "hq-rds01.harborline.local"
```

- Install a certificate for a role, from a `.pfx` file you exported (the file and password here are examples):

```powershell
$pw = Read-Host "PFX password" -AsSecureString
Set-RDCertificate -Role RDWebAccess -ImportPath "C:\Certs\rdweb.pfx" `
    -Password $pw -ConnectionBroker "hq-rds01.harborline.local" -Force
```

Other roles you can set are `RDPublishing`, `RDRedirector` and `RDGateway`.

- See where users are:

```powershell
Get-RDUserSession -ConnectionBroker "hq-rds01.harborline.local" |
    Select-Object UserName, HostServer, SessionState
```

- Test as a user: open `https://hq-rds01.harborline.local/RDWeb`, sign in, open the desktop, disconnect without signing out, then connect again and confirm the same session returns.

### Common mistakes

- Using the server's short name or IP address instead of a name that matches its certificate.
- Leaving the self-signed certificates in place and teaching users to click through warnings.
- Adding a session host to a collection before adding it to the deployment.
- Planning a single broker for a deployment that the business cannot afford to lose.

### Key ideas

- The broker keeps the list of sessions, balances new sessions and returns users to existing ones.
- It redirects clients; it does not carry their traffic.
- Do not use DNS round robin to session hosts when a broker is in use.
- Hosts join the deployment first, then a collection.
- Certificates must match names and be trusted; a broker cluster needs shared SQL Server.

### Key terms

- **Connection Broker**: the role that routes users to session hosts and tracks sessions.
- **Reconnection**: returning a user to the session they already have.
- **Load balancing**: spreading new sessions across the hosts in a collection.
- **RD Web Access**: the web page users sign in to for their desktops and apps.
- **High availability**: running the broker on more than one server so one failure is survivable.
- **Certificate binding**: which certificate an RDS role presents to clients.

## Lesson 4: RD Gateway

Everything so far works for someone sitting in the Harborline office. Aisha at home is on another network, across the internet. The tempting fix is to tell the firewall to forward port 3389 to the session host. Do not do it. Servers with RDP open to the internet are found within hours by automated scanners that guess passwords all day and try every published flaw in RDP. **RD Gateway** gives remote users a safe way in instead.

### How the gateway works

RD Gateway is a server that sits between the internet and your internal servers. The user's Remote Desktop client wraps its RDP traffic inside HTTPS and connects to the gateway on TCP port 443, the same port every secure website uses. Microsoft's role description also lists UDP port 3391 for the gateway, in addition to TCP 443; the HTTPS connection on 443 is the one that must work. The gateway checks who the user is and what they want to reach, and only if both are allowed does it unwrap the traffic and pass the RDP connection on to the internal server. Nothing on the inside is reachable directly: the only thing the internet can touch is the gateway.

This has three benefits. The firewall exposes one well-understood HTTPS port instead of RDP. The user signs in at the gateway before anything on the inside sees the connection. And the gateway is a single place to log connections, apply multi-factor authentication and block someone. It gives remote users an encrypted connection to RDS resources over the internet without a VPN.

Place the gateway in a **perimeter network** (often called a DMZ): a separate network segment between the internet and the inside. The firewall rules are strict: 443 in from the internet to the gateway, and from the gateway only RDP out to the session hosts. So `HQ-GW01` can reach `HQ-RDS01` on 3389, but the internet cannot.

To see why this matters, compare it with the alternative. If the firewall forwarded 3389 to `HQ-RDS01`, an attacker anywhere in the world could talk to the session host's sign-in screen directly and try passwords against it, and any flaw in RDP itself would be exposed to them. With a gateway, the attacker faces a web-style sign-in that you can protect with multi-factor authentication, and your logs show who tried. The session host never sees a connection that the gateway did not approve. This is the same idea as a receptionist who checks a visitor's name before anyone is let into the building.

### The certificate

The gateway needs a certificate for the public name staff type, such as `remote.harborline.com`. The certificate's name must match that name exactly, or clients will show an error. Microsoft says a released service needs a certificate from a trusted certification authority, and for a public gateway a public authority is the practical choice: home computers do not trust Harborline's private certificate authority, and with a private one you must install its trust chain on every client first. A public certificate removes that work.

The certificate is also what lets the user trust that they have reached the real Harborline gateway and not an impostor. If the name does not match, the client warns the user, and a user who learns to click past the warning would click past it for an attacker too. This is why the certificate is worth a little money and care, and why it must be renewed before it expires: an expired gateway certificate stops every remote user at once.

### Who may connect and what they may reach

The gateway uses two policies, and a user must satisfy both. The **Connection Authorization Policy (RD CAP)** says **who** may connect to the gateway at all: usually a security group such as `RemoteStaff`, and the sign-in method, for example password or smart card. The **Resource Authorization Policy (RD RAP)** says **what** those users may reach through the gateway: which computers, chosen by name or by group, and on which port.

The reason for two is that they answer different questions. A CAP alone would let anyone who may enter the gateway reach any server inside, including servers that have nothing to do with remote work. The RAP narrows that: `RemoteStaff` may reach the session hosts and nothing else. If a user matches the CAP but no RAP, they reach the gateway and are then refused the target.

Because the gateway is the single door from the outside, it is also the best place to add **multi-factor authentication**, for example through the Network Policy Server extension for Microsoft Entra multifactor authentication. A stolen password alone then no longer opens the door. Review the gateway's logs as well: failed sign-ins from the internet are normal background noise, but a sudden spike is worth investigating.

{{visual:rd-gateway-broker}}

Follow the path in the diagram from the outside in: client, HTTPS to the gateway, the policy checks, then RDP to the broker and session host.

### In practice

- Add the gateway server to the deployment and set its external name (run from the broker):

```powershell
Add-RDServer -Server "hq-gw01.harborline.local" -Role "RDS-GATEWAY" `
    -ConnectionBroker "hq-rds01.harborline.local" `
    -GatewayExternalFqdn "remote.harborline.com"
```

- Tell the deployment to use it, and to skip it for users inside the office:

```powershell
Set-RDDeploymentGatewayConfiguration -GatewayMode Custom `
    -GatewayExternalFqdn "remote.harborline.com" `
    -LogonMethod Password -UseCachedCredentials $true -BypassLocal $true `
    -ConnectionBroker "hq-rds01.harborline.local"
```

- Install the external certificate on the gateway role (the file and password are examples):

```powershell
$pw = Read-Host "PFX password" -AsSecureString
Set-RDCertificate -Role RDGateway -ImportPath "C:\Certs\remote.pfx" `
    -Password $pw -ConnectionBroker "hq-rds01.harborline.local" -Force
```

- Create the policies in **RD Gateway Manager** (`tsgateway.msc`) on the gateway. Make the CAP allow `HARBORLINE\RemoteStaff` and the RAP allow that group to reach the session hosts.
- Test from outside the network: use the Remote Desktop client with the gateway set to `remote.harborline.com`, and confirm that nothing else, such as port 3389, is open to the internet.

### Common mistakes

- Forwarding port 3389 from the firewall straight to a server, with no gateway.
- Using an internal-CA certificate on the gateway, so outside users see a trust error.
- Creating a CAP but no RAP, or the reverse, and then wondering why users are refused.
- Allowing all domain users through the gateway instead of a named group.
- Skipping multi-factor authentication on the one service that faces the internet.

### Key ideas

- The gateway carries RDP inside HTTPS on 443, so 3389 is never exposed.
- It belongs in a perimeter network with tight firewall rules.
- Its certificate matches the public name and should come from a public authority.
- The CAP controls who connects; the RAP controls what they reach; both must allow.
- Add multi-factor authentication and review the logs.

### Key terms

- **RD Gateway**: the role that carries RDP over HTTPS.
- **RD CAP**: the policy that says who may connect to the gateway.
- **RD RAP**: the policy that says which resources a user may reach through it.
- **Perimeter network (DMZ)**: a separate network segment between the internet and the internal network.
- **Multi-factor authentication**: sign-in that needs more than a password.

## Lesson 5: RDS licensing

Harborline's deployment works in testing, and staff are connecting. Then, about four months later, people start seeing a message that no licence is available and cannot connect. Nothing was broken: the deployment ran out of its **grace period**. Using RDS is licensed separately from Windows Server itself, and this lesson explains what you have to buy, where it lives, and how to avoid that surprise.

### What needs a licence

Each user or device that connects to an RDS session host needs a **Remote Desktop Services client access licence (RDS CAL)**. This is a separate licence from the ordinary Windows Server **client access licence (CAL)** that covers using a Windows Server at all, so check with your licensing partner that you hold both. The RDS CAL's version must be at least as new as the Windows Server on the session host: a Windows Server 2022 RDS CAL will not work on a Windows Server 2025 host, but a 2025 CAL works on an older one. The licence server must be the same version as the CALs, or newer.

There are two types, and the choice depends on how people connect:

| | Per User | Per Device |
| --- | --- | --- |
| Licence belongs to | a named user in Active Directory | a computer or other device |
| Good fit | staff using a laptop, a home PC and a phone | shared machines, such as shift workers using one kiosk |
| Over-allocation | possible, which breaches the licence terms | cannot be exceeded |

Harborline's staff each use one or more personal devices, so Per User is the better fit.

The reasoning behind the two types is about counting. If 40 people each use three devices, Per Device would need 120 licences, while Per User needs 40. If 40 shift workers share 10 kiosk computers, Per Device needs only 10 while Per User needs 40. Work out which count is smaller for your situation and check that it matches how the licensing agreement allows you to count. You cannot freely mix the two modes on one deployment, so make this decision before you buy.

### The grace period and the licence server

A new session host works for **120 days** without any licence server. That is the grace period, and it is why the problem at Harborline appeared months after launch. When it ends, clients must hold a valid RDS CAL issued by a licence server before they can sign in.

The licence server is a server with the **RD Licensing** role. It holds the CALs you bought, and issues them: when a user connects, the session host decides whether a CAL is needed, asks the licence server and, if a suitable CAL is available, receives it for the user. Setting it up has four steps. Install the role. **Activate** the server with Microsoft, which can be done online or by phone, so that it is trusted to issue licences. **Install the licences** you purchased through your licensing programme. Finally, tell the deployment which server to use and which mode, Per User or Per Device. The mode must match the CALs you installed, or sessions will be refused.

In a domain, the licence server should be a member of the **Terminal Server License Servers** group in Active Directory so that it can track per-user licences. Activation normally takes care of this.

Why does a deployment need a separate licence server at all, rather than a number typed into the session host? Because the licences belong to the company, not to a machine. With several session hosts, one central place must know which user or device already holds a licence, so that the same person connecting to `HQ-RDS01` on Monday and `HQ-RDS02` on Tuesday uses one licence, not two. The session hosts therefore ask the licence server each time, and they must be able to reach it over the network. If the licence server is switched off or unreachable once the grace period is over, users are refused, so treat it as a real dependency, back it up, and consider a second licence server for a larger deployment.

### Per User licences are not enforced

Be careful with Per User. Microsoft's documentation says licensing is not enforced in the per-user model: the licence server keeps issuing licences even after you have run out, and it is the administrator's responsibility to ensure every user is licensed. The result is that nothing visibly fails when Harborline hires its 41st remote worker with 40 licences, but the company is no longer compliant. A working system is therefore not proof that you are licensed. Use RD Licensing Manager (`licmgr.exe`) to see how many licences are issued, generate reports, and compare that number with the number of users in your records. Per Device is stricter: it cannot be over-allocated, and a temporary licence given to a new device lasts 90 days.

Licensing rules and prices change, so confirm any quote on the current Microsoft pages and with your licensing partner. Licence compliance is a legal and financial matter, not only a technical one.

### In practice

- Install the licensing role on a server:

```powershell
Install-WindowsFeature -Name RDS-Licensing -IncludeManagementTools
```

- Activate the server and add CALs in **RD Licensing Manager**: right-click the server, then **Activate Server**, then **Install Licenses**.
- Point the deployment at the licence server and choose the mode (from the broker):

```powershell
Set-RDLicenseConfiguration -LicenseServer "hq-rds01.harborline.local" `
    -Mode PerUser -ConnectionBroker "hq-rds01.harborline.local" -Force
```

- Confirm the settings:

```powershell
Get-RDLicenseConfiguration -ConnectionBroker "hq-rds01.harborline.local"
```

The output shows the mode and the licence servers the deployment uses; if the mode says `NotConfigured`, hosts are still relying on the grace period.

- Open **RD Licensing Diagnoser** (from **Tools** in Server Manager, under Remote Desktop Services) on a session host and read what it reports, for example "licensing mode not configured" or "no licence server found".

### Common mistakes

- Running past the 120-day grace period with no licence server.
- Choosing Per User on the deployment and installing Per Device licences, or the other way round.
- Installing the licence server but never activating it.
- Treating "nothing failed" as proof the company is licensed correctly.

### Key ideas

- Users or devices need a Windows Server CAL and an RDS CAL of a suitable version.
- Per User suits people with several devices; Per Device suits shared machines.
- The 120-day grace period ends without warning to your users, so set up licensing early.
- Install, activate, add licences, then configure the deployment's mode.
- Per User is not enforced by the server, so you must count.

### Key terms

- **RDS CAL**: the licence a user or device needs to use RDS.
- **Per User / Per Device**: the two licensing modes.
- **Grace period**: the 120 days a new session host works without a licence server.
- **License server**: the server with the RD Licensing role.
- **Activation**: registering the licence server with Microsoft so it can issue licences.

## Lesson 6: Azure Virtual Desktop and Windows 365 compared with RDS

Harborline's IT director has read that "everyone is moving desktops to the cloud" and asks whether the company should have built RDS at all. The question is fair. Microsoft sells two cloud services that solve a similar problem, **Azure Virtual Desktop** and **Windows 365**, and an administrator needs to know what each is, who looks after which parts, and when each one fits.

### What you run yourself with RDS

With RDS everything in this module is yours. You build and patch the gateway, broker, Web Access and session hosts, you manage their certificates, you buy RDS CALs, and you decide where the servers are, in your office, a rented data centre or a cloud virtual machine. The benefit is full control, and the servers can sit right next to the databases and file servers an application needs. The cost is that you operate every piece. When the broker has a problem at 8 a.m., that is your problem.

### Azure Virtual Desktop: Microsoft runs the control plane

**Azure Virtual Desktop (AVD)** is a desktop and app virtualisation service in Azure. Microsoft's own description of the difference is that you can create a desktop environment in your Azure subscription without running any gateway servers. Microsoft runs the **control plane**, meaning the gateway, broker, web access and diagnostics, which are the roles you would have built under RDS. You run only the **session hosts**: virtual machines in your own Azure subscription, built from an image you choose.

AVD has its own vocabulary. Session hosts are grouped in a **host pool**. An **application group** publishes either a full desktop or individual apps from that pool, and users are assigned to application groups. A **workspace** is the collection of application groups that appears in the user's client. Mapping it to RDS: a host pool is like the hosts of a collection, and an application group is like the published desktop or RemoteApps.

AVD supports **multi-session Windows 11 Enterprise**, where several users share one virtual machine, a capability Microsoft offers only in Azure Virtual Desktop. It also supports personal desktops, one per user. Profiles in pooled deployments are normally kept with **FSLogix** profile containers on a file share, a job RDS does with user profile disks, although FSLogix works with RDS too. AVD can also add and remove running hosts by time of day or demand, which saves money. Users connect with the Windows App or Remote Desktop client or a web browser, and the connections go outward from the client and hosts to the service, so no inbound ports need to be opened on the hosts.

### Windows 365: a Cloud PC per person

**Windows 365** takes a different approach. It is a service that creates **Cloud PCs**: Windows virtual machines that Microsoft hosts for you. Admins do not build them one by one; assigning a Windows 365 licence to a user in the right Microsoft Entra group causes the Cloud PC to be created for that user. In the standard editions the user has their own personal PC in the cloud, billed at a fixed price per user per month. You manage Cloud PCs like other devices, through Microsoft Intune. There is little to design, and also little to tune.

Windows 365 has more shapes than it used to. Microsoft now offers a Flex edition, where one licence provisions up to three Cloud PCs for people who do not use them at the same time, so the older rule that a Cloud PC is never shared no longer holds for every edition. For the Business and Enterprise editions, each user still has their own Cloud PC.

### Choosing between them

The decision follows from the requirements. Choose RDS when you must keep servers on premises, already own the licences and skills, or need the desktop next to an on-premises system. Choose AVD when you want shared multi-session desktops and flexible scaling but not the burden of operating gateways and brokers. Choose Windows 365 when you want each person to have a simple, predictable personal PC with the least design work. Many organisations use more than one.

Whatever you pick, the work does not vanish: with AVD you still patch the session hosts, maintain the image and handle profiles, and with every option you still need MFA and conditional access. Also remember where the data lives. Cloud desktops far from an on-premises file server make every file open slow, so check the network link first. Licensing rules and prices for these services change, so check Microsoft's current pages before quoting them.

### In practice

- Choose by the requirements:
  - You need control, have existing servers and licences, or must stay on premises: RDS.
  - You want to drop the gateway and broker servers but still design pooled desktops: AVD.
  - You want a simple, managed personal Windows PC per person: Windows 365.
- List what you would no longer run if you moved from RDS to AVD: the gateway, broker and web access servers, and their certificates. Note what stays: session host patching, images, profiles and apps.
- Connect users to AVD or Windows 365 with the Windows App or Remote Desktop client, or from a browser. Test from a device outside the office, as for RDS.
- Listing the host pools in an Azure subscription uses the `Az.DesktopVirtualization` module:

```powershell
Connect-AzAccount
Get-AzWvdHostPool | Select-Object Name, HostPoolType, LoadBalancerType
```

`HostPoolType` shows `Pooled` or `Personal`, and `LoadBalancerType` shows how new sessions are spread, for example `BreadthFirst`.

- For a mixed environment, many organisations keep RDS for older apps that must run near a database and use AVD or Windows 365 for everything else.

### Common mistakes

- Thinking the cloud services are free of management. With AVD you still patch, image and secure the session hosts, and you still manage profiles.
- Moving the desktops to Azure while the file shares and databases they use stay on premises, so every file open crosses a slow link.
- Choosing Windows 365 for a team of shift workers where one machine could serve many people, and paying for idle Cloud PCs.
- Quoting prices or licence rules from memory instead of checking the current Microsoft pages.
- Forgetting that cloud desktops share the same security basics: MFA, conditional access and a patched client.

### Key ideas

- RDS: you run every role. AVD: Microsoft runs the control plane, you run session hosts. Windows 365: Microsoft runs the Cloud PC, you assign licences and manage via Intune.
- AVD uses host pools, application groups and workspaces, and supports multi-session Windows.
- Windows 365 gives each user a Cloud PC for a fixed monthly price; Flex is an exception that shares a licence.
- Choose by control, effort and where the data is.

### Key terms

- **Azure Virtual Desktop (AVD)**: Microsoft's cloud service for hosting desktops and apps on session hosts you manage.
- **Host pool**: a group of AVD session hosts with the same configuration.
- **Control plane**: the part of a service that Microsoft runs for you, such as the broker and gateway.
- **FSLogix**: the technology that stores a user's profile in a container on a file share.
- **Windows 365 and Cloud PC**: a service that gives each user a dedicated Windows virtual machine in the cloud.
