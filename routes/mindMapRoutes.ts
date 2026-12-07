import type { Express, Request, Response } from "express";
import { verifyAdminRequest } from "../services/serverAdminAuth";
import { verifyClientPortalToken } from "./tenantErpRoutes";
import { readPersistentJson, savePersistentJson } from "../services/persistentStorage";
import {
  isPostgresConfigured,
  pgListMindMapNotes,
  pgGetMindMapNoteById,
  pgCreateMindMapNote,
  pgUpdateMindMapNote,
  pgDeleteMindMapNote,
} from "../services/postgresService";

export interface MindMapCloudNote {
  id: string;
  ownerScope: string;
  brandId: string;
  text: string;
  done: boolean;
  createdAt: number;
}

export interface MindMapRoutesDeps {
  verifyClientFirebaseToken?: (req: Request) => Promise<{ ok: boolean; email?: string; uid?: string }>;
}

const NOTES_DOC_KEY = "mindmap_notes_v1";
const NOTES_FILENAME = "mindmap_notes_v1.json";

function readAllMindMapNotes(): MindMapCloudNote[] {
  const data = readPersistentJson<MindMapCloudNote[]>(NOTES_FILENAME, []);
  return Array.isArray(data) ? data : [];
}

function saveAllMindMapNotes(notes: MindMapCloudNote[]): void {
  savePersistentJson(NOTES_DOC_KEY, NOTES_FILENAME, notes.slice(0, 600));
}

async function resolveMindMapActor(
  req: Request,
  deps: MindMapRoutesDeps,
  brandIdHint?: string
): Promise<{ ok: boolean; isAdmin: boolean; ownerScope: string }> {
  const admin = await verifyAdminRequest(req).catch(() => ({ ok: false as const }));
  if (admin.ok) {
    return { ok: true, isAdmin: true, ownerScope: "admin" };
  }

  if (deps.verifyClientFirebaseToken) {
    const fb = await deps.verifyClientFirebaseToken(req).catch(() => ({ ok: false as const }));
    if (fb.ok && (fb as any).email) {
      return {
        ok: true,
        isAdmin: false,
        ownerScope: `user:${String((fb as any).email).trim().toLowerCase()}`,
      };
    }
  }

  const portalTok = String(
    req.headers["x-portal-token"] || req.query?.portalToken || req.body?.portalToken || ""
  ).trim();
  const cleanBrand = String(brandIdHint || req.query?.brandId || req.body?.brandId || "").trim();
  if (portalTok && cleanBrand && cleanBrand !== "__ALL__" && verifyClientPortalToken(portalTok, cleanBrand)) {
    return { ok: true, isAdmin: false, ownerScope: `brand:${cleanBrand}` };
  }

  return { ok: false, isAdmin: false, ownerScope: "" };
}

export function registerMindMapRoutes(app: Express, deps: MindMapRoutesDeps = {}): void {
  app.get("/api/mindmap/notes", async (req: Request, res: Response) => {
    const brandId = String(req.query?.brandId || "").trim();
    const actor = await resolveMindMapActor(req, deps, brandId);
    if (!actor.ok) {
      return res.status(401).json({ ok: false, error: "Authentication required for cloud mind-map notes" });
    }
    if (isPostgresConfigured()) {
      const pgNotes = await pgListMindMapNotes({
        ownerScope: actor.ownerScope,
        brandId,
        isAdmin: actor.isAdmin,
      });
      if (Array.isArray(pgNotes)) {
        return res.json({ ok: true, storage: "postgres", notes: pgNotes });
      }
    }
    const all = readAllMindMapNotes();
    const scoped = all.filter((n) => {
      if (!actor.isAdmin && n.ownerScope !== actor.ownerScope) return false;
      if (brandId && brandId !== "__ALL__" && brandId !== "global") {
        return n.brandId === brandId || (actor.isAdmin && n.brandId === "global");
      }
      return true;
    });
    return res.json({ ok: true, storage: "json", notes: scoped });
  });

  app.post("/api/mindmap/notes", async (req: Request, res: Response) => {
    const brandId = String(req.body?.brandId || "global").trim() || "global";
    const text = String(req.body?.text || "").trim().slice(0, 400);
    if (!text) {
      return res.status(400).json({ ok: false, error: "نص الملاحظة مطلوب" });
    }
    const actor = await resolveMindMapActor(req, deps, brandId);
    if (!actor.ok) {
      return res.status(401).json({ ok: false, error: "Authentication required" });
    }
    const newNote: MindMapCloudNote = {
      id: `mm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerScope: actor.ownerScope,
      brandId: actor.isAdmin ? brandId : brandId || "global",
      text,
      done: false,
      createdAt: Date.now(),
    };
    const usedPg = isPostgresConfigured() ? await pgCreateMindMapNote(newNote) : false;
    const all = readAllMindMapNotes();
    all.unshift(newNote);
    saveAllMindMapNotes(all);
    return res.status(201).json({ ok: true, storage: usedPg ? "postgres" : "json", note: newNote });
  });

  app.patch("/api/mindmap/notes/:id", async (req: Request, res: Response) => {
    const noteId = String(req.params.id || "").trim();
    const actor = await resolveMindMapActor(req, deps);
    if (!actor.ok) {
      return res.status(401).json({ ok: false, error: "Authentication required" });
    }
    if (isPostgresConfigured()) {
      const pgTarget = await pgGetMindMapNoteById(noteId);
      if (pgTarget) {
        if (!actor.isAdmin && pgTarget.ownerScope !== actor.ownerScope) {
          return res.status(403).json({ ok: false, error: "Forbidden" });
        }
        const updated = await pgUpdateMindMapNote(noteId, {
          done: typeof req.body?.done === "boolean" ? req.body.done : undefined,
          text: typeof req.body?.text === "string" ? req.body.text : undefined,
        });
        if (updated) {
          return res.json({ ok: true, storage: "postgres", note: updated });
        }
      }
    }
    const all = readAllMindMapNotes();
    const idx = all.findIndex((n) => n.id === noteId);
    if (idx < 0) {
      return res.status(404).json({ ok: false, error: "Note not found" });
    }
    if (!actor.isAdmin && all[idx].ownerScope !== actor.ownerScope) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (typeof req.body?.done === "boolean") all[idx].done = req.body.done;
    if (typeof req.body?.text === "string" && req.body.text.trim()) {
      all[idx].text = req.body.text.trim().slice(0, 400);
    }
    saveAllMindMapNotes(all);
    return res.json({ ok: true, storage: "json", note: all[idx] });
  });

  app.delete("/api/mindmap/notes/:id", async (req: Request, res: Response) => {
    const noteId = String(req.params.id || "").trim();
    const actor = await resolveMindMapActor(req, deps);
    if (!actor.ok) {
      return res.status(401).json({ ok: false, error: "Authentication required" });
    }
    if (isPostgresConfigured()) {
      const pgTarget = await pgGetMindMapNoteById(noteId);
      if (pgTarget) {
        if (!actor.isAdmin && pgTarget.ownerScope !== actor.ownerScope) {
          return res.status(403).json({ ok: false, error: "Forbidden" });
        }
        await pgDeleteMindMapNote(noteId);
        const all = readAllMindMapNotes();
        saveAllMindMapNotes(all.filter((n) => n.id !== noteId));
        return res.json({ ok: true, storage: "postgres" });
      }
    }
    const all = readAllMindMapNotes();
    const target = all.find((n) => n.id === noteId);
    if (!target) {
      return res.status(404).json({ ok: false, error: "Note not found" });
    }
    if (!actor.isAdmin && target.ownerScope !== actor.ownerScope) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    saveAllMindMapNotes(all.filter((n) => n.id !== noteId));
    return res.json({ ok: true, storage: "json" });
  });
}
