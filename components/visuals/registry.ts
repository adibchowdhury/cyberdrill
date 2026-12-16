"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

function load(loader: () => Promise<ComponentType>) {
  return dynamic(async () => {
    const component = await loader();
    return { default: component };
  });
}

export const visualRegistry: Record<string, ComponentType> = {
  "path-search": load(() => import("./path-search").then((mod) => mod.PathSearch)),
  "powershell-pipeline": load(() => import("./powershell-pipeline").then((mod) => mod.PowershellPipeline)),
  "network-request-path": load(() => import("./network-request-path").then((mod) => mod.NetworkRequestPath)),
  "lan-wan-map": load(() => import("./lan-wan-map").then((mod) => mod.LanWanMap)),
  packetization: load(() => import("./packetization").then((mod) => mod.Packetization)),
  "bandwidth-latency": load(() => import("./bandwidth-latency").then((mod) => mod.BandwidthLatency)),
  "device-roles": load(() => import("./device-roles").then((mod) => mod.DeviceRoles)),
  "osi-layer-explorer": load(() => import("./osi-layer-explorer").then((mod) => mod.OsiLayerExplorer)),
  "osi-tcpip-mapping": load(() => import("./osi-tcpip-mapping").then((mod) => mod.OsiTcpipMapping)),
  "encapsulation-stepper": load(() => import("./encapsulation-stepper").then((mod) => mod.EncapsulationStepper)),
  "layer-troubleshooting": load(() => import("./layer-troubleshooting").then((mod) => mod.LayerTroubleshooting)),
  "ethernet-frame": load(() => import("./ethernet-frame").then((mod) => mod.EthernetFrame)),
  "switch-mac-learning": load(() => import("./switch-mac-learning").then((mod) => mod.SwitchMacLearning)),
  "broadcast-domains": load(() => import("./broadcast-domains").then((mod) => mod.BroadcastDomains)),
  "arp-exchange": load(() => import("./arp-exchange").then((mod) => mod.ArpExchange)),
  "dns-resolution": load(() => import("./dns-resolution").then((mod) => mod.DnsResolution)),
  "nat-pat": load(() => import("./nat-pat").then((mod) => mod.NatPat)),
  "https-tls": load(() => import("./https-tls").then((mod) => mod.HttpsTls)),
  "dhcp-dora": load(() => import("./dhcp-dora").then((mod) => mod.DhcpDora)),
  "duplex-mismatch": load(() => import("./duplex-mismatch").then((mod) => mod.DuplexMismatch)),
  "copper-categories": load(() => import("./copper-categories").then((mod) => mod.CopperCategories)),
  "fiber-modes": load(() => import("./fiber-modes").then((mod) => mod.FiberModes)),
  "structured-cabling": load(() => import("./structured-cabling").then((mod) => mod.StructuredCabling)),
  "poe-budget": load(() => import("./poe-budget").then((mod) => mod.PoeBudget)),
  "prefix-size": load(() => import("./prefix-size").then((mod) => mod.PrefixSize)),
  "subnet-splitter": load(() => import("./subnet-splitter").then((mod) => mod.SubnetSplitter)),
  "block-size-finder": load(() => import("./block-size-finder").then((mod) => mod.BlockSizeFinder)),
  "vlsm-allocator": load(() => import("./vlsm-allocator").then((mod) => mod.VlsmAllocator)),
  "summarization-bits": load(() => import("./summarization-bits").then((mod) => mod.SummarizationBits)),
  "tcp-handshake": load(() => import("./tcp-handshake").then((mod) => mod.TcpHandshake)),
  "tcp-vs-udp": load(() => import("./tcp-vs-udp").then((mod) => mod.TcpVsUdp)),
  "sockets-connections": load(() => import("./sockets-connections").then((mod) => mod.SocketsConnections)),
  "traceroute-ttl": load(() => import("./traceroute-ttl").then((mod) => mod.TracerouteTtl)),
  "ipv6-shortener": load(() => import("./ipv6-shortener").then((mod) => mod.Ipv6Shortener)),
  "ipv6-address-types": load(() => import("./ipv6-address-types").then((mod) => mod.Ipv6AddressTypes)),
  "slaac-sequence": load(() => import("./slaac-sequence").then((mod) => mod.SlaacSequence)),
  "ipv4-binary": load(() => import("./ipv4-binary").then((mod) => mod.Ipv4Binary)),
  "network-host-split": load(() => import("./network-host-split").then((mod) => mod.NetworkHostSplit)),
  "address-classifier": load(() => import("./address-classifier").then((mod) => mod.AddressClassifier)),
  "local-or-gateway": load(() => import("./local-or-gateway").then((mod) => mod.LocalOrGateway)),
  "cloud-on-demand": load(() => import("./cloud-on-demand").then((mod) => mod.CloudOnDemand)),
  "defence-in-depth": load(() => import("./defence-in-depth").then((mod) => mod.DefenceInDepth)),
  "dns-log-beacon": load(() => import("./dns-log-beacon").then((mod) => mod.DnsLogBeacon)),
  "callback-verification": load(() => import("./callback-verification").then((mod) => mod.CallbackVerification)),
  "mfa-second-factor": load(() => import("./mfa-second-factor").then((mod) => mod.MfaSecondFactor)),
  "shared-responsibility-map": load(() => import("./shared-responsibility-map").then((mod) => mod.SharedResponsibilityMap)),
  "tenant-subscriptions": load(() => import("./tenant-subscriptions").then((mod) => mod.TenantSubscriptions)),
  "zones-failover": load(() => import("./zones-failover").then((mod) => mod.ZonesFailover)),
  "kill-chain-breaks": load(() => import("./kill-chain-breaks").then((mod) => mod.KillChainBreaks)),
  "traffic-types": load(() => import("./traffic-types").then((mod) => mod.TrafficTypes)),
  "linux-kernel-stack": load(() => import("./linux-kernel-stack").then((mod) => mod.LinuxKernelStack)),
  "user-kernel-mode": load(() => import("./user-kernel-mode").then((mod) => mod.UserKernelMode)),
  "absolute-relative-paths": load(() => import("./absolute-relative-paths").then((mod) => mod.AbsoluteRelativePaths)),
  "boot-chain": load(() => import("./boot-chain").then((mod) => mod.BootChain)),
  "linux-lab-layout": load(() => import("./linux-lab-layout").then((mod) => mod.LinuxLabLayout)),
  "one-api-three-tools": load(() => import("./one-api-three-tools").then((mod) => mod.OneApiThreeTools)),
  "layered-physical-access": load(() => import("./layered-physical-access").then((mod) => mod.LayeredPhysicalAccess)),
  "locks-and-tags": load(() => import("./locks-and-tags").then((mod) => mod.LocksAndTags)),
  "shell-command-flow": load(() => import("./shell-command-flow").then((mod) => mod.ShellCommandFlow)),
  "copy-vs-move": load(() => import("./copy-vs-move").then((mod) => mod.CopyVsMove)),
};
