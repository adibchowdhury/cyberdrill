import { DOWNLOADED_HASHES, FILE_NAME, SIGNING_CHAIN } from "./scenario";
import { DOWNLOAD_STATE_VERSION } from "./types";
import type { DownloadProject, DownloadState } from "./types";

export function normalizeHash(value: string) {
  return value.replace(/[\s:-]/g, "").toUpperCase();
}

const VALID_RISKS = ["tls-old", "no-hsts", "mixed-content"];

function initial(): DownloadState {
  return {
    version: DOWNLOAD_STATE_VERSION,
    project: "check-a-file-download-is-genuine",
    tool: "vendor",
    viewed: ["vendor"],
    ran: [],
    console: [],
    computedHash: "",
    hashVerdict: "",
    sigStatus: "",
    sigMeaning: "",
    chain: { leaf: "", intermediate: "", root: "", inDate: "", trusted: "" },
    tlsRisks: [],
    decision: "",
    note: "",
    completedAt: null,
  };
}

export const checkAFileDownloadIsGenuine: DownloadProject = {
  kind: "download",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "cryptography-basics",
  slug: "check-a-file-download-is-genuine",
  ticket: {
    id: "REQ-4005",
    priority: "Normal",
    from: "Lucy Barnes - Procurement",
    title: "Check a File Download Is Genuine",
    request:
      "Before we approve the vendor installer in my Downloads folder, confirm the file is unmodified and that the vendor's certificate chain is valid. I got the link from an email.",
    requirements: ["Compute and compare the file hash", "Verify the digital signature", "Explain the certificate chain"],
  },
  risks: [
    { id: "tls-old", label: "The server still accepts TLS 1.0 and TLS 1.1, which are deprecated", valid: true },
    { id: "no-hsts", label: "The response has no Strict-Transport-Security (HSTS) header", valid: true },
    { id: "mixed-content", label: "The HTTPS page loads a script over plain HTTP (mixed content)", valid: true },
    { id: "expired", label: "The server certificate has expired", valid: false },
    { id: "self-signed", label: "The server certificate is self-signed", valid: false },
    { id: "name-mismatch", label: "The certificate name does not match downloads.example.com", valid: false },
    { id: "padlock", label: "The padlock means the page and the file are safe", valid: false },
  ],
  tasks: [
    {
      id: "hash",
      title: "Compute a SHA-256 hash and compare it",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => state.ran.includes("hash:SHA256") && normalizeHash(state.computedHash) === DOWNLOADED_HASHES.SHA256 && state.hashVerdict === "mismatch",
    },
    {
      id: "signature",
      title: "Check the signature of the installer",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => state.ran.includes("sig") && state.sigStatus === "HashMismatch" && state.sigMeaning === "changed",
    },
    {
      id: "chain",
      title: "Describe the certificate chain",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) =>
        state.viewed.includes("certificate") &&
        state.chain.leaf === SIGNING_CHAIN[0].commonName &&
        state.chain.intermediate === SIGNING_CHAIN[1].commonName &&
        state.chain.root === SIGNING_CHAIN[2].commonName &&
        state.chain.inDate === "yes" &&
        state.chain.trusted === "yes",
    },
    {
      id: "tls",
      title: "Note TLS risks on the download page",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.viewed.includes("site") && VALID_RISKS.every((id) => state.tlsRisks.includes(id)) && state.tlsRisks.every((id) => VALID_RISKS.includes(id)),
    },
    {
      id: "note",
      title: "Write the verification note and decision",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const note = state.note.toLowerCase();
        return (
          state.decision === "reject" &&
          state.note.trim().length >= 80 &&
          note.includes(FILE_NAME.toLowerCase()) &&
          note.includes(DOWNLOADED_HASHES.SHA256.slice(0, 12).toLowerCase()) &&
          /hashmismatch|changed|modified|tamper/.test(note)
        );
      },
    },
  ],
  initial,
};
