# Module 35: Remote Desktop Services

**Remote Desktop Services (RDS)** lets many users each open their own desktop session on a shared Windows Server from anywhere, over the **Remote Desktop Protocol (RDP)**. Companies use it to give remote staff a managed desktop, to run a legacy application that is hard to install on every laptop, and to keep data in the data centre instead of on a home PC. This module covers the RDS roles and how they fit together, session hosts and collections, the connection broker, RD Gateway for safe access from the internet, and RDS licensing.

## Lesson 1: Remote Desktop Services roles

RDS is not one service. It is a set of roles that can run on one server or be spread over several. Knowing what each role does tells you what to install and where a problem is likely to be.

### Key ideas
- **Remote Desktop Session Host (RD Session Host)** runs the sessions. Each user who connects gets their own desktop and their own session on this server, and runs their applications there. Its feature name is `RDS-RD-Server`.
- **Remote Desktop Connection Broker** decides which session host a user connects to. It reconnects a user to a disconnected session they already have, and it spreads new sessions across several hosts. Feature name: `RDS-Connection-Broker`.
- **Remote Desktop Web Access (RD Web Access)** is a web page, normally at `https://<server>/RDWeb`, where users sign in and see the desktops and apps they may open. Feature name: `RDS-Web-Access`.
- **Remote Desktop Gateway (RD Gateway)** lets users connect from the internet without exposing RDP port 3389. RDP travels inside HTTPS on port 443. Feature name: `RDS-Gateway`.
- **Remote Desktop Licensing (RD Licensing)** stores and hands out the client access licences (CALs) that the session hosts need. Feature name: `RDS-Licensing`.
- **Remote Desktop Virtualization Host** runs virtual desktops on Hyper-V. This module does not cover it.
- A **deployment** is the set of these roles that work together. A **session-based deployment** uses session hosts; the other kind uses virtual desktops.
- In Server Manager, **Add Roles and Features** has a **Remote Desktop Services installation** option with two modes. **Quick Start** puts the broker, web access and one session host on a single server. **Standard deployment** lets you pick a server for each role. Both need servers that are joined to an Active Directory domain.
- A small deployment can run the broker, web access and session host on one server (as the lab for this module does). A larger one separates them, puts the gateway in a perimeter network and runs several session hosts.
- This is different from plain **Remote Desktop** for administrators. Windows Server allows two administrative RDP sessions without installing the RD Session Host role. Many users on a server needs RDS and licences.

### In practice
- Create a basic deployment on three servers from one of them (run from the broker, in an elevated PowerShell window):

```powershell
New-RDSessionDeployment -ConnectionBroker "hq-rds01.harborline.local" `
    -WebAccessServer "hq-rds01.harborline.local" `
    -SessionHost "hq-rds01.harborline.local"
```

The servers restart as the roles are installed. You can run the same wizard in Server Manager instead.

- Check which roles are in the deployment and on which servers:

```powershell
Get-RDServer -ConnectionBroker "hq-rds01.harborline.local"
```

- In Server Manager, open **Remote Desktop Services** in the left pane. The **Overview** page shows the deployment as a diagram of roles and servers, and its tasks add or remove them.
- Plan before you install: how many users, which applications, which server holds each role, and how users will reach the deployment from outside the office.

### Common mistakes
- Installing the roles on a server that is not joined to the domain.
- Putting everything on one server for a large user count, so one failure takes every session down.
- Thinking RDS is the same as the two free administrative sessions, then finding that a third user is refused.
- Forgetting that RDS needs licences (lesson 5) before users can rely on it.

### Key terms
- **RDS**: Remote Desktop Services, the Windows Server role family for shared remote desktops.
- **RDP**: Remote Desktop Protocol, the protocol a Remote Desktop client uses (TCP 3389 by default).
- **Deployment**: the RDS roles and servers that work together.
- **Role service**: one part of RDS, such as the session host or the gateway.
- **Quick Start**: the single-server deployment option.

## Lesson 2: Session hosts

The session host is where users actually work, so its settings decide what they can do and how much of the server they can use. Session hosts are grouped into collections so you can manage them together.

### Key ideas
- A **session collection** is a group of one or more identical session hosts that publish the same desktop or the same apps. Users see the collection in RD Web Access.
- A collection sets who may connect (a security group), how long sessions may last, and where user data is kept.
- A **RemoteApp** publishes one application, such as a line-of-business program, instead of a whole desktop. The user sees the app in its own window on their own computer, though it runs on the server.
- Sessions have states. An **active** session has a user at it. A **disconnected** session keeps running on the server after the user closed the connection without signing out. Idle and disconnected sessions use memory, so set limits for them in the collection properties.
- **User profile disks** store each user's profile in a file on a file share, so the profile follows the user to whichever host they land on. The share and its permissions must be set up first (module 31).
- Install applications on the session host **before** users connect, and install them for all users. An app installed for one user is not there for the others.
- A session host is a shared server. Plan its processor, memory and disk for the number of users at the busiest time, and watch it after go-live. One user using too much affects everyone.
- To control who can connect, use a group such as `RemoteStaff` and give that group access in the collection. The group is added to the local **Remote Desktop Users** group on the session hosts for you.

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

`Invoke-RDUserLogoff` ends the session and closes the user's programs, so unsaved work is lost. Send a message first with `Send-RDUserMessage` if the user is still there.

- Before you maintain a host, drain it so new users go elsewhere: `Set-RDSessionHost -SessionHost <name> -NewConnectionAllowed No -ConnectionBroker <broker>`.

### Common mistakes
- Letting disconnected sessions run forever, so memory fills up with sessions nobody uses.
- Installing an application for one user only, or after users are already connected.
- Giving "Domain Users" access when only a small group needs it.
- Signing a user out without warning, and losing their unsaved work.

### Key terms
- **Session host**: the server that runs user sessions.
- **Collection**: a group of session hosts that publish the same desktop or apps.
- **RemoteApp**: a single application published from a session host.
- **Disconnected session**: a session still running after the user left without signing out.
- **User profile disk**: a per-user file that holds a profile on a file share.

## Lesson 3: The connection broker

When there is more than one session host, someone has to decide where each user goes. That is the broker's job. It also keeps the deployment's settings and the list of sessions, so it is the most important server in a larger deployment.

### Key ideas
- The **Connection Broker** keeps track of every session. When a user connects, it sends them to their existing session if they have one, and otherwise to the session host with the lightest load.
- This **session reconnection** is why a user who lost their Wi-Fi gets their open programs back instead of a fresh desktop.
- The broker also holds the **deployment properties**: which collections exist, who may connect and which certificates are in use. It stores them in a database (an internal Windows Internal Database by default).
- For **high availability**, you can run more than one broker. This needs a SQL Server database that all the brokers share, and a DNS name that points to all of them (DNS round robin). Plan this for a larger deployment; a small one runs a single broker.
- Users reach the broker through **RD Web Access** or by opening an `.rdp` file or the Remote Desktop app that the deployment gives them. The broker then redirects the client to a session host.
- Certificates matter. RDP connections and RD Web Access must use certificates that the client trusts. Without one you get warnings or failed connections. Use a certificate from your own CA (module 33) for internal users and a public one for access from the internet.
- Session hosts must be added to the broker's **deployment** before you can put them in a collection. A host that is not in the deployment is invisible to the broker.
- The broker uses the host's DNS name. A session host that cannot be resolved by name cannot be added.

### In practice
- Add a second session host to the existing deployment and then to the collection:

```powershell
Add-RDServer -Server "hq-rds02.harborline.local" -Role "RDS-RD-SERVER" `
    -ConnectionBroker "hq-rds01.harborline.local"
Add-RDSessionHost -CollectionName "RemoteStaff Desktop" `
    -SessionHost "hq-rds02.harborline.local" `
    -ConnectionBroker "hq-rds01.harborline.local"
```

- Install a certificate for the deployment roles, from a `.pfx` file you exported (the file and password here are examples):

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

### Key terms
- **Connection Broker**: the role that routes users to session hosts and tracks sessions.
- **Reconnection**: returning a user to the session they already have.
- **RD Web Access**: the web page users sign in to for their desktops and apps.
- **High availability**: running the broker on more than one server so one failure is survivable.
- **Certificate binding**: which certificate an RDS role presents to clients.

## Lesson 4: RD Gateway

Opening TCP 3389 to the internet is one of the most common ways servers get attacked. RD Gateway fixes this: users connect to the gateway over HTTPS, the gateway checks who they are and what they may reach, and only then does it pass the RDP connection to a server on the inside.

{{visual:rd-gateway-broker}}

### Key ideas
- The client wraps RDP inside HTTPS and connects to the gateway on TCP 443. The gateway unwraps it and forwards it to the target server on the internal network. Only 443 needs to reach the gateway from the internet.
- Put the gateway in a **perimeter network (DMZ)**, or behind a reverse proxy, with a firewall rule that lets 443 in from the internet and lets only RDP out to the internal session hosts.
- The gateway needs a **certificate** whose name matches the public name users type, such as `remote.harborline.com`. Use one from a public CA, because the users' own computers do not trust your internal CA.
- Access is controlled by two policies:
  - A **Connection Authorization Policy (RD CAP)** says **who** may connect to the gateway: usually a security group such as `RemoteStaff`, and the sign-in method (password or smart card).
  - A **Resource Authorization Policy (RD RAP)** says **what they may reach**: which computers, by group or name, and on which port.
- A user must pass both policies. A user who matches the CAP but no RAP connects to the gateway and then is refused the target.
- The gateway is a good place to add **multi-factor authentication** (through the NPS extension) because it is the one door from outside.
- RD Gateway can sit in the same deployment as the broker. Set the gateway for the deployment so that RD Web Access sends external users through it.
- Log and review gateway events. Failed sign-ins from the internet are expected, and a spike is worth checking.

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

- Create the policies in **RD Gateway Manager** (`tsgateway.msc`) on the gateway, or with the `RemoteDesktopServices:` PowerShell drive. Make the CAP allow `HARBORLINE\RemoteStaff` and the RAP allow that group to reach the session hosts.
- Test from outside the network: use the Remote Desktop client with the gateway set to `remote.harborline.com`, and confirm that nothing else, such as port 3389, is open to the internet.

### Common mistakes
- Forwarding port 3389 from the firewall straight to a server, with no gateway.
- Using an internal-CA certificate on the gateway, so outside users see a trust error.
- Creating a CAP but no RAP, or the reverse, and then wondering why users are refused.
- Allowing all domain users through the gateway instead of a named group.
- Skipping multi-factor authentication on the one service that faces the internet.

### Key terms
- **RD Gateway**: the role that carries RDP over HTTPS.
- **RD CAP**: the policy that says who may connect to the gateway.
- **RD RAP**: the policy that says which resources a user may reach through it.
- **Perimeter network (DMZ)**: a separate network segment between the internet and the internal network.
- **Multi-factor authentication**: sign-in that needs more than a password.

## Lesson 5: RDS licensing

Using RDS is licensed separately from Windows Server itself. If you skip it, the deployment works for a while and then stops accepting users, usually at the worst time.

### Key ideas
- Each user or device that connects to a session host needs a Windows Server **client access licence (CAL)** and an **RDS CAL**. The RDS CAL is bought on top of the normal server licence.
- Two modes:
  - **Per User**: one RDS CAL for each named user, who can connect from any number of devices. This is a good fit when staff use home PCs, laptops and phones.
  - **Per Device**: one RDS CAL for each device that connects, however many people use it. This is a good fit for shared computers such as a kiosk or a shift-based desk.
- A new session host has a **grace period of 120 days** in which it accepts connections without a licence server. After that, users are refused until a licence server is available.
- The **RD Licensing** role holds the CALs. Install it on a server, **activate** it with Microsoft (online, or by phone) and then **install the licences** you bought with a licensing program.
- Each RDS deployment is pointed at the licence server and told which mode to use. The mode must match the CALs you installed.
- In a domain, the licence server should be in the **Terminal Server License Servers** group in Active Directory, so that it can issue per-user licences. Activation often does this for you.
- Licences are a legal and cost matter. Per User tracking in Active Directory does not stop users when you run out; you may be out of compliance without anything failing. Count your users and keep the records.
- RD Licensing Manager (`licmgr.exe`) and the **RD Licensing Diagnoser** show whether licensing is working and which problem it sees.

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

- Open **RD Licensing Diagnoser** (from **Tools** in Server Manager, under Remote Desktop Services) on a session host and read what it reports, for example "licensing mode not configured" or "no licence server found".

### Common mistakes
- Running past the 120-day grace period with no licence server.
- Choosing Per User on the deployment and installing Per Device licences, or the other way round.
- Installing the licence server but never activating it.
- Treating "nothing failed" as proof the company is licensed correctly.

### Key terms
- **RDS CAL**: the licence a user or device needs to use RDS.
- **Per User / Per Device**: the two licensing modes.
- **Grace period**: the 120 days a new session host works without a licence server.
- **License server**: the server with the RD Licensing role.
- **Activation**: registering the licence server with Microsoft so it can issue licences.

## Lesson 6: Azure Virtual Desktop and Windows 365 compared with RDS

Remote Desktop Services is not the only way to give people a Windows desktop or app from a central place. Microsoft also offers **Azure Virtual Desktop** (AVD) and **Windows 365**, both run from Microsoft's cloud. An administrator needs to know what each one is, who looks after which parts, and when each one fits.

### Key ideas
- **RDS** (this module) runs entirely on servers you own or rent. You build and patch the gateway, broker, web access, session hosts and licence server, and you buy RDS client access licences (CALs).
- **Azure Virtual Desktop** is a desktop and app virtualisation service in Azure. Microsoft runs the **control plane**: the gateway, broker, web access and diagnostics. You run the **session hosts**, which are virtual machines in your own Azure subscription.
- AVD groups session hosts into **host pools**. **Application groups** publish a full desktop or individual apps from a pool, and a **workspace** is what the user sees in their client.
- AVD supports **multi-session Windows 11 Enterprise**, where several users share one virtual machine, as well as personal desktops where each user has their own. Multi-session is a feature of the Azure service, not of a normal Windows install.
- User profiles in a pooled AVD deployment are usually stored with **FSLogix** profile containers on a file share, so a user's settings follow them to whichever session host they land on. FSLogix is also used with RDS.
- **Windows 365** is a **Cloud PC** service. Each user gets one dedicated Windows virtual machine for a fixed price per user per month. Microsoft handles the infrastructure and you manage the Cloud PCs like other devices, through **Microsoft Intune**.
- Windows 365 is simpler to run but has less flexibility. You cannot share a machine between users and you pay for each Cloud PC whether it is in use or not. AVD can scale session hosts up and down with demand.
- Both cloud services need the right licences (for example an eligible Microsoft 365 or Windows licence). Licensing rules change, so confirm them on Microsoft Learn before you quote them to anyone.
- Both services sign users in with **Microsoft Entra ID**. Session hosts can be Entra joined, or domain joined to Active Directory with line of sight to a domain controller, which matters for file shares and older apps.
- Network access to on-premises resources, such as a legacy database, needs a virtual network in Azure connected to your office by VPN or ExpressRoute.

### In practice
- Choose by looking at the requirements:
  - You need a lot of control, have existing servers and licences, or must stay on premises: RDS.
  - You want to remove the gateway and broker servers but still design the desktops yourself, with shared pooled desktops: AVD.
  - You want each person to have a simple, managed personal Windows PC in the cloud with little design work: Windows 365.
- List what you would no longer run if you moved from RDS to AVD: the gateway, broker and web access servers, and their certificates. Note what stays: session host patching, images, profiles, apps and licences.
- Connect users to AVD or Windows 365 with the Windows App or Remote Desktop client, or from a browser. Test from a device outside the office, as for RDS.
- The Azure PowerShell module has an AVD module (`Az.DesktopVirtualization`). Listing the host pools in a subscription looks like this:

```powershell
Connect-AzAccount
Get-AzWvdHostPool | Select-Object Name, HostPoolType, LoadBalancerType
```

- For a mixed environment, many organisations keep RDS for older apps that must run near a database and use AVD or Windows 365 for everything else.

### Common mistakes
- Thinking the cloud services are free of management. With AVD you still patch, image and secure the session hosts, and you still manage profiles.
- Moving the desktops to Azure while the file shares and databases they use stay on premises, so every file open crosses a slow link.
- Choosing Windows 365 for a team of shift workers where one machine could serve many people, and paying for idle Cloud PCs.
- Quoting prices or licence rules from memory instead of checking the current Microsoft pages.
- Forgetting that the older services share the same security basics: MFA, conditional access and a patched client.

### Key terms
- **Azure Virtual Desktop (AVD)**: Microsoft's cloud service for hosting desktops and apps on session hosts you manage.
- **Host pool**: a group of AVD session hosts with the same configuration.
- **Control plane**: the part of a service that Microsoft runs for you, such as the broker and gateway.
- **FSLogix**: the technology that stores a user's profile in a container on a file share.
- **Windows 365 and Cloud PC**: a service that gives each user a dedicated Windows virtual machine in the cloud.
