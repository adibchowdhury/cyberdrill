import type { IdsScenario } from "../types";

/** Northwind Freight Ltd. Every address is private (RFC 1918) or reserved for documentation (RFC 5737). */
export const SCANNER_IP = "10.20.40.50";
export const STAFF_PC_IP = "10.20.20.88";
export const SSH_ATTACKER_IP = "198.51.100.77";
export const SID_SCAN = 2010935;
export const SID_TOMCAT = 1000101;
export const SID_SSH = 1000102;
export const SID_DB = 1000103;

/** The sensor's monitoring port is one gigabit. */
export const SENSOR_MBPS = 1000;

export const IDS_SCENARIO: IdsScenario = {
  sensorMbps: SENSOR_MBPS,
  maxSensors: 3,
  points: [
    { id: "edge", label: "Between the internet and the firewall", detail: "The one 1 Gbps internet link. Sees every attack, including everything the firewall blocks.", mbps: 600 },
    { id: "dmz", label: "DMZ link, behind the firewall", detail: "Only traffic the firewall let through to the web shop.", mbps: 150 },
    { id: "staff", label: "Staff VLAN uplink", detail: "Traffic leaving or entering the staff VLAN (60 workstations, a printer, phones).", mbps: 300 },
    { id: "servers", label: "Server VLAN uplink", detail: "Traffic to and from the file server, jump host 10.20.30.10 and database 10.20.30.20.", mbps: 400 },
    { id: "security", label: "Security VLAN uplink", detail: "The vulnerability scanner and the sensors' own network.", mbps: 30 },
    { id: "core", label: "Core switch, every VLAN mirrored to one port", detail: "All internal VLANs meet here, so one mirror can copy all of them.", mbps: 1500 },
  ],
  flows: [
    { id: "shop", label: "Attacks on the web shop (internet to the DMZ)", points: ["edge", "dmz", "core"] },
    { id: "ssh", label: "SSH guessing against the jump host (internet to the server VLAN)", points: ["edge", "servers", "core"] },
    { id: "db", label: "A workstation reaching the database (staff VLAN to the server VLAN)", points: ["staff", "servers", "core"] },
    { id: "sweep", label: "A staff PC scanning the servers (staff VLAN to the server VLAN)", points: ["staff", "servers", "core"] },
  ],
  nets: [
    { id: "staff", label: "Staff VLAN (10.20.20.0/24)" },
    { id: "security", label: "Security VLAN (10.20.40.0/24), separate from staff and servers" },
    { id: "inband", label: "The monitored link itself, in band" },
  ],
  rules: [
    { sid: SID_SCAN, msg: "SCAN Port scan", priority: "medium", mode: "alert", note: "A host tried many ports on many hosts. The weekly vulnerability scan does exactly this." },
    { sid: SID_TOMCAT, msg: "WEB-APP Apache Tomcat manager login attempt", priority: "medium", mode: "alert", note: "Looks for a Tomcat admin page. The DMZ runs nginx and PHP only." },
    { sid: SID_SSH, msg: "SSH Repeated failed logins", priority: "medium", mode: "alert", note: "Many failed SSH logins in a short time from one address." },
    { sid: SID_DB, msg: "SERVER Database port 5432 reached from a host that is not an app server", priority: "medium", mode: "alert", note: "Only the two app servers should ever connect to the database." },
  ],
  groups: [
    { id: "scanner", sid: SID_SCAN, src: SCANNER_IP, dst: "10.20.20.0/24 and 10.20.30.0/24", count: 3980, span: 7200, real: false },
    { id: "staff-sweep", sid: SID_SCAN, src: STAFF_PC_IP, dst: "10.20.30.0/24", count: 14, span: 240, real: true },
    { id: "tomcat", sid: SID_TOMCAT, src: "many external addresses", dst: "10.20.10.5", count: 1420, span: 86400, real: false },
    { id: "ssh", sid: SID_SSH, src: SSH_ATTACKER_IP, dst: "10.20.30.10", count: 610, span: 1200, real: true },
    { id: "db", sid: SID_DB, src: "10.20.20.131", dst: "10.20.30.20", count: 3, span: 600, real: true },
  ],
};
