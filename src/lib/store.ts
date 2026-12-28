import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import fs from "node:fs";
import path from "node:path";
import type {
  CapturedEmail,
  FetchRunLog,
  GmailIntegrationState,
  JobPosting,
  SearchSettings,
  TrackedApplication,
  UserProfile,
} from "./types";
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  SEED_APPLICATIONS,
  SEED_EMAILS,
  SEED_FETCH_LOGS,
  SEED_JOBS,
} from "./seed-data";

export function isFirebaseConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

let cachedFirestore: Firestore | null = null;

function getFirestoreClient(): Firestore | null {
  if (!isFirebaseConfigured()) return null;
  if (cachedFirestore) return cachedFirestore;

  const existing = getApps()[0];
  let app: App;
  if (existing) {
    app = existing;
  } else {
    app = initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, "\n"),
      }),
    });
  }

  cachedFirestore = getFirestore(app);
  return cachedFirestore;
}

// ---------- Local JSON fallback store (for instant dev & unconfigured preview) ----------
interface LocalStoreShape {
  profile: UserProfile;
  settings: SearchSettings;
  jobs: JobPosting[];
  applications: TrackedApplication[];
  emails: CapturedEmail[];
  fetchLogs: FetchRunLog[];
  gmail: GmailIntegrationState;
}

const LOCAL_STORE_DIR = path.join(process.cwd(), ".data");
const LOCAL_STORE_FILE = path.join(LOCAL_STORE_DIR, "store.json");

let memoryStore: LocalStoreShape | null = null;

function createDefaultLocalStore(): LocalStoreShape {
  return {
    profile: DEFAULT_PROFILE,
    settings: DEFAULT_SETTINGS,
    jobs: SEED_JOBS,
    applications: SEED_APPLICATIONS,
    emails: SEED_EMAILS,
    fetchLogs: SEED_FETCH_LOGS,
    gmail: {
      connected: false,
      isConfigured: isGmailOAuthConfigured(),
    },
  };
}

export function isGmailOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      (process.env.GOOGLE_REDIRECT_URI || process.env.NEXT_PUBLIC_APP_URL)
  );
}

function readLocalStore(): LocalStoreShape {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(LOCAL_STORE_FILE)) {
      const raw = fs.readFileSync(LOCAL_STORE_FILE, "utf8");
      memoryStore = JSON.parse(raw) as LocalStoreShape;
      return memoryStore;
    }
  } catch {
    // Fall back to in-memory seed (e.g. read-only serverless filesystem)
  }
  memoryStore = createDefaultLocalStore();
  writeLocalStore(memoryStore);
  return memoryStore;
}

function writeLocalStore(data: LocalStoreShape): void {
  memoryStore = data;
  try {
    if (!fs.existsSync(LOCAL_STORE_DIR)) {
      fs.mkdirSync(LOCAL_STORE_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_STORE_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Read-only filesystem (e.g. Vercel without Firebase yet) — keep in memory
  }
}

export function getStorageMode(): "firebase" | "local_preview" {
  return isFirebaseConfigured() ? "firebase" : "local_preview";
}

// ---------- Repository API ----------

export async function getProfile(): Promise<UserProfile> {
  const db = getFirestoreClient();
  if (!db) return readLocalStore().profile;
  const doc = await db.collection("meta").doc("profile").get();
  return doc.exists ? (doc.data() as UserProfile) : DEFAULT_PROFILE;
}

export async function saveProfile(profile: UserProfile): Promise<UserProfile> {
  const updated: UserProfile = { ...profile, updatedAt: new Date().toISOString() };
  const db = getFirestoreClient();
  if (!db) {
    const store = readLocalStore();
    store.profile = updated;
    writeLocalStore(store);
    return updated;
  }
  await db.collection("meta").doc("profile").set(updated, { merge: true });
  return updated;
}

export async function getSettings(): Promise<SearchSettings> {
  const db = getFirestoreClient();
  if (!db) return readLocalStore().settings;
  const doc = await db.collection("meta").doc("settings").get();
  return doc.exists ? (doc.data() as SearchSettings) : DEFAULT_SETTINGS;
}

export async function saveSettings(settings: SearchSettings): Promise<SearchSettings> {
  const updated: SearchSettings = { ...settings, updatedAt: new Date().toISOString() };
  const db = getFirestoreClient();
  if (!db) {
    const store = readLocalStore();
    store.settings = updated;
    writeLocalStore(store);
    return updated;
  }
  await db.collection("meta").doc("settings").set(updated, { merge: true });
  return updated;
}

export async function listJobs(): Promise<JobPosting[]> {
  const db = getFirestoreClient();
  if (!db) {
    return [...readLocalStore().jobs].sort((a, b) => b.match.totalScore - a.match.totalScore);
  }
  const snap = await db.collection("jobs").limit(250).get();
  if (snap.empty) return [];
  return snap.docs
    .map((d) => d.data() as JobPosting)
    .sort((a, b) => b.match.totalScore - a.match.totalScore);
}

export async function getJobById(id: string): Promise<JobPosting | null> {
  const db = getFirestoreClient();
  if (!db) {
    return readLocalStore().jobs.find((j) => j.id === id) ?? null;
  }
  const doc = await db.collection("jobs").doc(id).get();
  return doc.exists ? (doc.data() as JobPosting) : null;
}

export async function upsertJobs(jobs: JobPosting[]): Promise<void> {
  if (jobs.length === 0) return;
  const db = getFirestoreClient();
  if (!db) {
    const store = readLocalStore();
    const map = new Map(store.jobs.map((j) => [j.id, j]));
    for (const job of jobs) {
      map.set(job.id, job);
    }
    store.jobs = Array.from(map.values()).sort((a, b) => b.match.totalScore - a.match.totalScore);
    writeLocalStore(store);
    return;
  }
  const batch = db.batch();
  for (const job of jobs) {
    batch.set(db.collection("jobs").doc(job.id), job, { merge: true });
  }
  await batch.commit();
}

export async function listApplications(): Promise<TrackedApplication[]> {
  const db = getFirestoreClient();
  if (!db) {
    return [...readLocalStore().applications].sort((a, b) =>
      b.lastUpdatedAt.localeCompare(a.lastUpdatedAt)
    );
  }
  const snap = await db.collection("applications").limit(250).get();
  return snap.docs
    .map((d) => d.data() as TrackedApplication)
    .sort((a, b) => b.lastUpdatedAt.localeCompare(a.lastUpdatedAt));
}

export async function upsertApplication(app: TrackedApplication): Promise<TrackedApplication> {
  const updated = { ...app, lastUpdatedAt: new Date().toISOString() };
  const db = getFirestoreClient();
  if (!db) {
    const store = readLocalStore();
    const idx = store.applications.findIndex((a) => a.id === updated.id);
    if (idx >= 0) store.applications[idx] = updated;
    else store.applications.unshift(updated);
    writeLocalStore(store);
    return updated;
  }
  await db.collection("applications").doc(updated.id).set(updated, { merge: true });
  return updated;
}

export async function deleteApplication(id: string): Promise<void> {
  const db = getFirestoreClient();
  if (!db) {
    const store = readLocalStore();
    store.applications = store.applications.filter((a) => a.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection("applications").doc(id).delete();
}

export async function listCapturedEmails(): Promise<CapturedEmail[]> {
  const db = getFirestoreClient();
  if (!db) {
    return [...readLocalStore().emails].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  }
  const snap = await db.collection("captured_emails").limit(200).get();
  return snap.docs
    .map((d) => d.data() as CapturedEmail)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

export async function upsertCapturedEmail(email: CapturedEmail): Promise<CapturedEmail> {
  const db = getFirestoreClient();
  if (!db) {
    const store = readLocalStore();
    const idx = store.emails.findIndex((e) => e.id === email.id || e.gmailMessageId === email.gmailMessageId);
    if (idx >= 0) store.emails[idx] = email;
    else store.emails.unshift(email);
    writeLocalStore(store);
    return email;
  }
  await db.collection("captured_emails").doc(email.id).set(email, { merge: true });
  return email;
}

export async function listFetchLogs(): Promise<FetchRunLog[]> {
  const db = getFirestoreClient();
  if (!db) {
    return [...readLocalStore().fetchLogs].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 20);
  }
  const snap = await db.collection("fetch_logs").orderBy("startedAt", "desc").limit(20).get();
  return snap.docs.map((d) => d.data() as FetchRunLog);
}

export async function addFetchLog(log: FetchRunLog): Promise<void> {
  const db = getFirestoreClient();
  if (!db) {
    const store = readLocalStore();
    store.fetchLogs.unshift(log);
    store.fetchLogs = store.fetchLogs.slice(0, 20);
    writeLocalStore(store);
    return;
  }
  await db.collection("fetch_logs").doc(log.id).set(log);
}

export async function getGmailState(): Promise<GmailIntegrationState> {
  const configured = isGmailOAuthConfigured();
  const db = getFirestoreClient();
  if (!db) {
    const state = readLocalStore().gmail;
    return { ...state, isConfigured: configured };
  }
  const doc = await db.collection("integrations").doc("gmail").get();
  if (!doc.exists) return { connected: false, isConfigured: configured };
  return { ...(doc.data() as GmailIntegrationState), isConfigured: configured };
}

export async function saveGmailState(state: GmailIntegrationState): Promise<GmailIntegrationState> {
  const db = getFirestoreClient();
  if (!db) {
    const store = readLocalStore();
    store.gmail = state;
    writeLocalStore(store);
    return state;
  }
  await db.collection("integrations").doc("gmail").set(state);
  return state;
}

export async function clearGmailState(): Promise<void> {
  const next: GmailIntegrationState = {
    connected: false,
    isConfigured: isGmailOAuthConfigured(),
  };
  await saveGmailState(next);
}
