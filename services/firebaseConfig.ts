import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import firebaseConfigData from '../firebase-applet-config.json';

let app: any = null;
let db: any = null;
let auth: any = null;
let firestoreRuntimePromise: Promise<any | null> | null = null;

// Robust synchronous App + Auth initialization (Firestore stays lazy-loaded on demand)
try {
    if (firebaseConfigData.apiKey && firebaseConfigData.apiKey.length > 5) {
        app = !getApps().length ? initializeApp(firebaseConfigData) : getApp();
        auth = getAuth(app);
        console.log("[Shadow Core] Firebase Auth Connected (Firestore Deferred).");
    } else {
        console.warn("[Shadow Core] Running in Local Mode (No Firebase Config Found). Data will be stored locally.");
    }
} catch (e) {
    console.error("[Shadow Core] Firebase Init Error (Falling back to local):", e);
}

/**
 * Lazily loads `firebase/firestore` and initializes `db` once on demand,
 * keeping initial mobile/visitor JS bundles ~480 KB lighter.
 */
export async function getFirestoreRuntime(): Promise<{
    db: any;
    doc: any;
    setDoc: any;
    getDoc: any;
    onSnapshot: any;
    collection: any;
    query: any;
    where: any;
    getDocs: any;
    getDocsFromServer: any;
    updateDoc: any;
    addDoc: any;
    orderBy: any;
    deleteDoc: any;
    writeBatch: any;
    limit: any;
} | null> {
    if (!app) return null;
    if (!firestoreRuntimePromise) {
        firestoreRuntimePromise = import("firebase/firestore")
            .then((fsMod) => {
                if (!db) {
                    try {
                        fsMod.setLogLevel('error');
                        db = fsMod.initializeFirestore(
                            app,
                            {
                                localCache: fsMod.memoryLocalCache(),
                                experimentalAutoDetectLongPolling: true,
                            },
                            (firebaseConfigData as any).firestoreDatabaseId
                        );
                    } catch {
                        db = fsMod.getFirestore(app, (firebaseConfigData as any).firestoreDatabaseId);
                    }
                }
                return {
                    db,
                    doc: fsMod.doc,
                    setDoc: fsMod.setDoc,
                    getDoc: fsMod.getDoc,
                    onSnapshot: fsMod.onSnapshot,
                    collection: fsMod.collection,
                    query: fsMod.query,
                    where: fsMod.where,
                    getDocs: fsMod.getDocs,
                    getDocsFromServer: fsMod.getDocsFromServer,
                    updateDoc: fsMod.updateDoc,
                    addDoc: fsMod.addDoc,
                    orderBy: fsMod.orderBy,
                    deleteDoc: fsMod.deleteDoc,
                    writeBatch: fsMod.writeBatch,
                    limit: fsMod.limit,
                };
            })
            .catch((err) => {
                console.warn("[Shadow Core] Lazy Firestore load failed:", err?.message || err);
                firestoreRuntimePromise = null;
                return null;
            });
    }
    return firestoreRuntimePromise;
}

export { db, auth };
