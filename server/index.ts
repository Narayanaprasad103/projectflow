import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import multer from "multer";
import { google } from "googleapis";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./db";
import { parseWithZod, RequestValidationError } from "./validation";

type Priority = "low" | "medium" | "high";
type TaskStatus = "backlog" | "todo" | "in_progress" | "done";
type ActivityType = "history" | "comment" | "worklog";
type ProjectRole = "owner" | "admin" | "member" | "viewer";
type InviteStatus = "pending" | "accepted" | "revoked" | "expired";

type AuthRequest = express.Request & { userId?: string };

export const app = express();
const port = Number(process.env.PORT ?? 4000);
const upload = multer({ storage: multer.memoryStorage() });

const cuidSchema = z.string().cuid();
const projectKeySchema = z
  .string()
  .transform((value) => value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .refine((value) => /^[A-Z0-9]{6}$/.test(value), "Project key must be 6 alphanumeric characters");
const taskStatusSchema = z.enum(["backlog", "todo", "in_progress", "done"]);
const taskPrioritySchema = z.enum(["low", "medium", "high"]);
const activityTypeSchema = z.enum(["history", "comment", "worklog"]);
const projectRoleSchema = z.enum(["admin", "member", "viewer"]);
const yyyyMmDdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");
const inviteTtlDays = Number(process.env.PROJECT_INVITE_TTL_DAYS ?? 7);
const appBaseUrl = process.env.APP_BASE_URL ?? "http://localhost:5173";
const gmailSenderEmail = process.env.GMAIL_SENDER_EMAIL ?? "";
const gmailClientId = process.env.GMAIL_CLIENT_ID ?? "";
const gmailClientSecret = process.env.GMAIL_CLIENT_SECRET ?? "";
const gmailRefreshToken = process.env.GMAIL_REFRESH_TOKEN ?? "";

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json());

function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, passwordHash: string) {
  const [salt, storedHash] = passwordHash.split(":");
  if (!salt || !storedHash) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(storedHash, "hex"));
}

const AUTH_TOKEN_SECRET = process.env.AUTH_TOKEN_SECRET ?? "projectflow-dev-secret-change-me";
const AUTH_TOKEN_TTL_SECONDS = Number(process.env.AUTH_TOKEN_TTL_SECONDS ?? 60 * 60 * 24 * 7);

function base64UrlEncode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signToken(data: string) {
  return crypto.createHmac("sha256", AUTH_TOKEN_SECRET).update(data).digest("base64url");
}

function buildToken(userId: string) {
  const payload = {
    sub: userId,
    exp: Math.floor(Date.now() / 1000) + AUTH_TOKEN_TTL_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signToken(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

function userIdFromToken(token: string) {
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return "";

  const expectedSignature = signToken(encodedPayload);
  if (signature.length !== expectedSignature.length) return "";
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) return "";

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as { sub?: string; exp?: number };
    if (!payload?.sub || typeof payload.exp !== "number") return "";
    if (payload.exp < Math.floor(Date.now() / 1000)) return "";
    return payload.sub;
  } catch {
    return "";
  }
}

function userIdFromAuthHeader(authHeader?: string) {
  if (!authHeader?.startsWith("Bearer ")) return "";
  const token = authHeader.slice("Bearer ".length);
  return userIdFromToken(token);
}

function toIsoDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseFlexibleDate(value: string, fallback: Date) {
  const raw = value.trim();
  if (!raw) return fallback;

  const fromIso = new Date(raw);
  if (!Number.isNaN(fromIso.getTime())) {
    return new Date(Date.UTC(fromIso.getUTCFullYear(), fromIso.getUTCMonth(), fromIso.getUTCDate()));
  }

  const fromHuman = new Date(`${raw} ${new Date().getUTCFullYear()}`);
  if (!Number.isNaN(fromHuman.getTime())) {
    return new Date(Date.UTC(fromHuman.getUTCFullYear(), fromHuman.getUTCMonth(), fromHuman.getUTCDate()));
  }

  return fallback;
}

function parseInputDateOrNull(value?: string) {
  if (typeof value !== "string") return null;
  const parsed = parseWithZod(yyyyMmDdSchema, value.trim());
  const date = new Date(`${parsed}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new RequestValidationError([
      { code: "custom", message: "Invalid date value", path: ["date"] } as z.ZodIssue,
    ]);
  }
  return date;
}

function buildMailtoUrl(to: string, subject: string, body: string) {
  const params = new URLSearchParams({
    subject,
    body,
  });
  return `mailto:${encodeURIComponent(to)}?${params.toString()}`;
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function normalizeInviteStatus(value: string): InviteStatus {
  if (value === "pending" || value === "accepted" || value === "revoked" || value === "expired") return value;
  return "pending";
}

function getInviteDelegateOrNull(client: unknown) {
  const delegate = (client as { projectInvite?: unknown })?.projectInvite;
  return delegate ?? null;
}

function buildProjectInviteEmail(input: {
  projectName: string;
  inviterName: string;
  inviteeEmail: string;
  inviteLink: string;
  existingUser: boolean;
}) {
  const subject = `Invitation to join "${input.projectName}" on ProjectFlow`;
  const body = input.existingUser
    ? [
      `Hi,`,
      ``,
      `${input.inviterName} added you to the project "${input.projectName}" on ProjectFlow.`,
      `Open ProjectFlow to access it:`,
      `${input.inviteLink}`,
    ].join("\n")
    : [
      `Hi,`,
      ``,
      `${input.inviterName} invited you to collaborate on "${input.projectName}" in ProjectFlow.`,
      `Create your account using this invite link:`,
      `${input.inviteLink}`,
      ``,
      `This invite expires in ${inviteTtlDays} days.`,
    ].join("\n");

  return {
    to: input.inviteeEmail,
    subject,
    body,
    mailtoUrl: buildMailtoUrl(input.inviteeEmail, subject, body),
  };
}

function hasGmailInviteConfig() {
  return Boolean(gmailSenderEmail && gmailClientId && gmailClientSecret && gmailRefreshToken);
}

async function sendInviteEmailViaGmail(input: { to: string; subject: string; body: string }) {
  if (!hasGmailInviteConfig()) {
    return { sent: false as const, provider: "mailto" as const };
  }

  const oauth2Client = new google.auth.OAuth2(gmailClientId, gmailClientSecret);
  oauth2Client.setCredentials({ refresh_token: gmailRefreshToken });

  const gmail = google.gmail({ version: "v1", auth: oauth2Client });
  const message = [
    `From: ProjectFlow <${gmailSenderEmail}>`,
    `To: ${input.to}`,
    `Subject: ${input.subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    input.body,
  ].join("\n");

  const raw = Buffer.from(message, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw },
  });

  return { sent: true as const, provider: "gmail" as const };
}

function toApiTask(task: {
  id: string;
  key: string;
  title: string;
  description: string;
  details: string | null;
  status: string;
  priority: string;
  assigneeId: string | null;
  startDate: Date | null;
  dueDate: Date;
  projectId: string;
  subtasks: { id: string; title: string; done: boolean }[];
  attachments: { id: string; name: string; type: string; dataUrl: string | null; url: string | null }[];
  activity: { id: string; type: string; authorId: string; message: string; timestamp: Date }[];
}) {
  return {
    id: task.id,
    key: task.key,
    title: task.title,
    description: task.description,
    details: task.details ?? undefined,
    status: task.status as TaskStatus,
    priority: task.priority as Priority,
    assigneeId: task.assigneeId ?? undefined,
    startDate: task.startDate ? toIsoDateString(task.startDate) : undefined,
    dueDate: toIsoDateString(task.dueDate),
    projectId: task.projectId,
    subtasks: task.subtasks,
    attachments: task.attachments.map((att) => ({
      ...att,
      dataUrl: att.dataUrl ?? undefined,
      url: att.url ?? undefined,
    })),
    activity: task.activity.map((entry) => ({
      ...entry,
      type: entry.type as ActivityType,
      timestamp: entry.timestamp.toISOString(),
    })),
  };
}

async function requireAuth(req: AuthRequest, res: express.Response, next: express.NextFunction) {
  try {
    const userId = userIdFromAuthHeader(req.headers.authorization);
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) return res.status(401).json({ message: "Unauthorized" });

    req.userId = user.id;
    return next();
  } catch {
    return res.status(401).json({ message: "Unauthorized" });
  }
}

function projectAccessWhere(userId: string): Prisma.ProjectWhereInput {
  return {
    OR: [
      { ownerId: userId },
      { members: { some: { userId } } },
    ],
  };
}

function taskAccessWhere(userId: string): Prisma.TaskWhereInput {
  return {
    project: projectAccessWhere(userId),
  };
}

async function canAccessProject(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ...projectAccessWhere(userId),
    },
    select: { id: true, ownerId: true, key: true, name: true, tagColor: true },
  });
  return project;
}

async function getProjectRole(userId: string, projectId: string): Promise<ProjectRole | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      ownerId: true,
      members: {
        where: { userId },
        select: { role: true },
        take: 1,
      },
    },
  });

  if (!project) return null;
  if (project.ownerId === userId) return "owner";
  const role = project.members[0]?.role;
  if (role === "admin" || role === "member" || role === "viewer") return role;
  return null;
}

function canWriteProject(role: ProjectRole | null) {
  return role === "owner" || role === "admin" || role === "member";
}

async function canAccessTask(userId: string, taskId: string) {
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...taskAccessWhere(userId),
    },
    select: { id: true, projectId: true },
  });
  return task;
}

async function ensureAssigneeCanBeAssigned(projectId: string, assigneeId?: string | null) {
  if (!assigneeId) return;
  const participant = await prisma.project.findFirst({
    where: {
      id: projectId,
      OR: [
        { ownerId: assigneeId },
        { members: { some: { userId: assigneeId } } },
      ],
    },
    select: { id: true },
  });
  if (!participant) {
    throw new Error("Assignee must be a member of this project");
  }
}

async function getNextTaskKey(projectId: string, projectKey: string) {
  const existing = await prisma.task.findMany({
    where: { projectId, key: { startsWith: `${projectKey}-` } },
    select: { key: true },
  });

  let max = 0;
  for (const row of existing) {
    const suffix = row.key.slice(projectKey.length + 1);
    const n = Number.parseInt(suffix, 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${projectKey}-${max + 1}`;
}

function normalizeProjectKey(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function deriveBaseProjectKey(projectName: string) {
  const words = projectName
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean);
  const initials = words.map((word) => word[0]).join("");
  const compact = words.join("");
  const seed = normalizeProjectKey(`${initials}${compact}`) || "PRJ000";
  return `${seed}XXXXXX`.slice(0, 6);
}

function deriveUniqueProjectKey(projectName: string, existingKeys: Set<string>) {
  const base = deriveBaseProjectKey(projectName);
  if (!existingKeys.has(base)) return base;

  const prefix = base.slice(0, 4);
  for (let i = 0; i < 36 * 36; i += 1) {
    const suffix = i.toString(36).toUpperCase().padStart(2, "0");
    const candidate = `${prefix}${suffix}`;
    if (!existingKeys.has(candidate)) return candidate;
  }

  return base;
}

async function migrateLegacyTaskData() {
  const legacyRows = await prisma.$queryRawUnsafe<
    Array<{
      id: string;
      startDate: string | Date | null;
      dueDate: string | Date;
      status: string;
      priority: string;
      createdAt: string | Date;
    }>
  >(`SELECT id, startDate, dueDate, status, priority, createdAt FROM Task`);

  for (const row of legacyRows) {
    const createdAt = new Date(row.createdAt);
    const fallbackDueDate = Number.isNaN(createdAt.getTime())
      ? new Date()
      : new Date(Date.UTC(createdAt.getUTCFullYear(), createdAt.getUTCMonth(), createdAt.getUTCDate() + 7));
    const dueDateRaw = typeof row.dueDate === "string" ? row.dueDate : row.dueDate.toISOString();
    const startDateRaw = row.startDate
      ? (typeof row.startDate === "string" ? row.startDate : row.startDate.toISOString())
      : null;

    const normalizedDueDate = dueDateRaw.trim().toUpperCase() === "TBD"
      ? fallbackDueDate
      : parseFlexibleDate(dueDateRaw, fallbackDueDate);
    const normalizedStartDate = startDateRaw ? parseFlexibleDate(startDateRaw, normalizedDueDate) : null;

    const normalizedStatus = taskStatusSchema.safeParse((row.status || "").toLowerCase()).success
      ? (row.status.toLowerCase() as TaskStatus)
      : "todo";
    const normalizedPriority = taskPrioritySchema.safeParse((row.priority || "").toLowerCase()).success
      ? (row.priority.toLowerCase() as Priority)
      : "medium";

    await prisma.$executeRawUnsafe(
      `UPDATE Task SET startDate = ?, dueDate = ?, status = ?, priority = ? WHERE id = ?`,
      normalizedStartDate ? normalizedStartDate.toISOString() : null,
      normalizedDueDate.toISOString(),
      normalizedStatus,
      normalizedPriority,
      row.id,
    );
  }
}

async function ensureSeedData() {
  const demoEmail = "demo@projectflow.com";
  const demoPassword = "demo123";

  let demoUser = await prisma.user.findUnique({
    where: { email: demoEmail },
    select: { id: true },
  });

  if (!demoUser) {
    demoUser = await prisma.user.create({
      data: {
        name: "demo",
        email: demoEmail,
        avatarLetter: "D",
        passwordHash: hashPassword(demoPassword),
      },
      select: { id: true },
    });
  }

  await prisma.project.updateMany({
    where: { ownerId: null },
    data: { ownerId: demoUser.id },
  });

  const defaults = [
    { key: "WEB", name: "Website Redesign", tagColor: "#0366d6" },
    { key: "MOB", name: "Mobile App", tagColor: "#28a745" },
    { key: "MKT", name: "Marketing Campaign", tagColor: "#f9826c" },
  ];

  for (const project of defaults) {
    await prisma.project.upsert({
      where: { key: project.key },
      update: { name: project.name, tagColor: project.tagColor, ownerId: demoUser.id },
      create: { ...project, ownerId: demoUser.id },
    });
  }

  const webProject = await prisma.project.findUnique({
    where: { key: "WEB" },
    select: { id: true },
  });

  if (!webProject) return;

  const count = await prisma.task.count({ where: { projectId: webProject.id } });
  if (count > 0) return;

  await prisma.task.create({
    data: {
      key: "WEB-1",
      title: "Design new landing page",
      description: "Create mockups for the new landing page with modern design",
      status: "in_progress",
      priority: "high",
      dueDate: new Date("2026-02-20T00:00:00.000Z"),
      projectId: webProject.id,
      assigneeId: demoUser.id,
    },
  });

  await prisma.task.create({
    data: {
      key: "WEB-2",
      title: "Implement authentication",
      description: "Set up user authentication with OAuth providers",
      status: "todo",
      priority: "high",
      dueDate: new Date("2026-02-28T00:00:00.000Z"),
      projectId: webProject.id,
    },
  });
}

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/auth/register", async (req, res) => {
  const body = parseWithZod(
    z.object({
      name: z.string().trim().min(1).max(120),
      email: z.string().trim().email().transform((value) => value.toLowerCase()),
      password: z.string().min(6).max(128),
      inviteToken: z.string().trim().min(8).max(256).optional(),
    }),
    req.body,
  );

  const name = body.name;
  const email = body.email;
  const password = body.password;
  const inviteDelegate = getInviteDelegateOrNull(prisma);

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return res.status(409).json({ message: "User already exists" });
  }

  let tokenInvite: { id: string; email: string; role: string; projectId: string } | null = null;
  if (body.inviteToken) {
    if (!inviteDelegate) {
      return res.status(503).json({ message: "Invite system is not ready. Run prisma generate and restart API." });
    }
    const invite = await prisma.projectInvite.findUnique({
      where: { token: body.inviteToken },
      select: { id: true, email: true, role: true, projectId: true, status: true, expiresAt: true },
    });
    if (!invite || normalizeInviteStatus(invite.status) !== "pending" || invite.expiresAt.getTime() < Date.now()) {
      return res.status(400).json({ message: "This invite is invalid or expired" });
    }
    if (normalizeEmail(invite.email) !== email) {
      return res.status(400).json({ message: "Invite email does not match signup email" });
    }
    tokenInvite = invite;
  }

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name,
        email,
        avatarLetter: (name[0] || "U").toUpperCase(),
        passwordHash: hashPassword(password),
      },
      select: { id: true, name: true, email: true, avatarLetter: true },
    });

    const txInviteDelegate = getInviteDelegateOrNull(tx);
    const pendingInvites = txInviteDelegate
      ? tokenInvite
        ? await tx.projectInvite.findMany({
          where: { id: tokenInvite.id, status: "pending" },
          select: { id: true, projectId: true, role: true },
        })
        : await tx.projectInvite.findMany({
          where: {
            email,
            status: "pending",
            expiresAt: { gt: new Date() },
          },
          select: { id: true, projectId: true, role: true },
        })
      : [];

    for (const invite of pendingInvites) {
      const project = await tx.project.findUnique({
        where: { id: invite.projectId },
        select: { ownerId: true },
      });
      if (!project || project.ownerId === created.id) continue;

      await tx.projectMember.upsert({
        where: { userId_projectId: { userId: created.id, projectId: invite.projectId } },
        update: { role: invite.role },
        create: { userId: created.id, projectId: invite.projectId, role: invite.role },
      });

      if (txInviteDelegate) {
        await tx.projectInvite.update({
          where: { id: invite.id },
          data: { status: "accepted", acceptedAt: new Date() },
        });
      }
    }

    return created;
  });

  return res.status(201).json({
    token: buildToken(user.id),
    user,
  });
});

app.post("/auth/login", async (req, res) => {
  const body = req.body as { email?: string; password?: string };
  const email = body.email?.trim().toLowerCase();
  const password = body.password;

  if (!email || !password) {
    return res.status(400).json({ message: "email and password are required" });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, avatarLetter: true, passwordHash: true },
  });

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  return res.json({
    token: buildToken(user.id),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarLetter: user.avatarLetter,
    },
  });
});

app.patch("/auth/me", requireAuth, async (req, res) => {
  const body = req.body as { name?: string; email?: string; avatarLetter?: string };
  const updates: { name?: string; email?: string; avatarLetter?: string } = {};

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name) return res.status(400).json({ message: "name cannot be empty" });
    updates.name = name;
  }

  if (typeof body.email === "string") {
    const email = body.email.trim().toLowerCase();
    if (!email) return res.status(400).json({ message: "email cannot be empty" });
    updates.email = email;
  }

  if (typeof body.avatarLetter === "string") {
    const letter = body.avatarLetter.trim().charAt(0).toUpperCase();
    if (!letter) return res.status(400).json({ message: "avatarLetter cannot be empty" });
    updates.avatarLetter = letter;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: "No valid fields provided" });
  }

  if (updates.email) {
    const duplicate = await prisma.user.findFirst({
      where: {
        email: updates.email,
        NOT: { id: req.userId },
      },
      select: { id: true },
    });
    if (duplicate) return res.status(409).json({ message: "Email already in use" });
  }

  const updated = await prisma.user.update({
    where: { id: req.userId! },
    data: updates,
    select: { id: true, name: true, email: true, avatarLetter: true },
  });

  return res.json(updated);
});

app.get("/users", requireAuth, async (req, res) => {
  const currentUserId = req.userId!;
  const users = await prisma.user.findMany({
    where: {
      OR: [
        { id: currentUserId },
        {
          ownedProjects: {
            some: {
              OR: [
                { ownerId: currentUserId },
                { members: { some: { userId: currentUserId } } },
              ],
            },
          },
        },
        {
          projectMemberships: {
            some: {
              project: {
                OR: [
                  { ownerId: currentUserId },
                  { members: { some: { userId: currentUserId } } },
                ],
              },
            },
          },
        },
      ],
    },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, avatarLetter: true },
  });
  return res.json(users);
});

app.get("/projects", requireAuth, async (req, res) => {
  const projects = await prisma.project.findMany({
    where: projectAccessWhere(req.userId!),
    orderBy: { createdAt: "asc" },
    select: { id: true, key: true, name: true, tagColor: true },
  });
  return res.json(projects);
});

app.get("/projects/:projectId/members", requireAuth, async (req, res) => {
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const role = await getProjectRole(req.userId!, projectId);
  if (!role) return res.status(404).json({ message: "Project not found or not allowed" });

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      owner: { select: { id: true, name: true, email: true, avatarLetter: true } },
      members: {
        orderBy: { createdAt: "asc" },
        select: {
          role: true,
          user: { select: { id: true, name: true, email: true, avatarLetter: true } },
        },
      },
    },
  });

  if (!project || !project.owner) return res.status(404).json({ message: "Project not found or not allowed" });

  return res.json([
    { ...project.owner, role: "owner" as ProjectRole },
    ...project.members.map((member) => ({ ...member.user, role: member.role as ProjectRole })),
  ]);
});

app.get("/projects/:projectId/invites", requireAuth, async (req, res) => {
  if (!getInviteDelegateOrNull(prisma)) {
    return res.status(503).json({ message: "Invite system is not ready. Run prisma generate and restart API." });
  }
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const role = await getProjectRole(req.userId!, projectId);
  if (!role) return res.status(404).json({ message: "Project not found or not allowed" });

  const invites = await prisma.projectInvite.findMany({
    where: {
      projectId,
      status: "pending",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
      expiresAt: true,
    },
  });

  return res.json(
    invites.map((invite) => ({
      ...invite,
      status: normalizeInviteStatus(invite.status),
      createdAt: invite.createdAt.toISOString(),
      expiresAt: invite.expiresAt.toISOString(),
    })),
  );
});

app.post("/projects/:projectId/invites", requireAuth, async (req, res) => {
  if (!getInviteDelegateOrNull(prisma)) {
    return res.status(503).json({ message: "Invite system is not ready. Run prisma generate and restart API." });
  }
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const currentRole = await getProjectRole(req.userId!, projectId);
  if (!currentRole) return res.status(404).json({ message: "Project not found or not allowed" });
  if (!(currentRole === "owner" || currentRole === "admin")) {
    return res.status(403).json({ message: "Only owner/admin can invite members" });
  }

  const body = parseWithZod(
    z.object({
      email: z.string().trim().email().transform((value) => value.toLowerCase()),
      role: projectRoleSchema.default("member"),
    }),
    req.body,
  );
  if (currentRole === "admin" && body.role === "admin") {
    return res.status(403).json({ message: "Only owner can assign admin role" });
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, ownerId: true },
  });
  if (!project) return res.status(404).json({ message: "Project not found or not allowed" });

  const inviter = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { name: true },
  });
  const inviterName = inviter?.name ?? "A teammate";

  const targetUser = await prisma.user.findUnique({
    where: { email: body.email },
    select: { id: true, name: true, email: true, avatarLetter: true },
  });

  if (targetUser?.id === project.ownerId) {
    return res.status(409).json({ message: "Owner already has access" });
  }

  if (targetUser) {
    const membership = await prisma.projectMember.upsert({
      where: { userId_projectId: { userId: targetUser.id, projectId } },
      update: { role: body.role },
      create: {
        userId: targetUser.id,
        projectId,
        role: body.role,
      },
      select: {
        role: true,
        user: { select: { id: true, name: true, email: true, avatarLetter: true } },
      },
    });

    await prisma.projectInvite.updateMany({
      where: { projectId, email: body.email, status: "pending" },
      data: { status: "revoked" },
    });

    const inviteLink = `${appBaseUrl}/login?email=${encodeURIComponent(body.email)}`;
    const emailDraft = buildProjectInviteEmail({
      projectName: project.name,
      inviterName,
      inviteeEmail: body.email,
      inviteLink,
      existingUser: true,
    });
    let emailDelivery: { sent: boolean; provider: "gmail" | "mailto"; error?: string } = { sent: false, provider: "mailto" };
    try {
      const sent = await sendInviteEmailViaGmail(emailDraft);
      emailDelivery = { sent: sent.sent, provider: sent.provider };
    } catch (error) {
      emailDelivery = {
        sent: false,
        provider: "mailto",
        error: error instanceof Error ? error.message : "Failed to send via Gmail API",
      };
    }

    return res.status(201).json({
      type: "member_added",
      member: { ...membership.user, role: membership.role as ProjectRole },
      emailDraft,
      emailDelivery,
    });
  }

  const existingPending = await prisma.projectInvite.findFirst({
    where: { projectId, email: body.email, status: "pending" },
    select: { id: true },
    orderBy: { createdAt: "desc" },
  });
  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + inviteTtlDays * 24 * 60 * 60 * 1000);

  const invite = existingPending
    ? await prisma.projectInvite.update({
      where: { id: existingPending.id },
      data: {
        role: body.role,
        invitedById: req.userId!,
        token,
        expiresAt,
        status: "pending",
        acceptedAt: null,
      },
      select: { id: true, email: true, role: true, status: true, createdAt: true, expiresAt: true, token: true },
    })
    : await prisma.projectInvite.create({
      data: {
        projectId,
        invitedById: req.userId!,
        email: body.email,
        role: body.role,
        token,
        status: "pending",
        expiresAt,
      },
      select: { id: true, email: true, role: true, status: true, createdAt: true, expiresAt: true, token: true },
    });

  const inviteLink = `${appBaseUrl}/signup?email=${encodeURIComponent(body.email)}&invite=${encodeURIComponent(invite.token)}`;
  const emailDraft = buildProjectInviteEmail({
    projectName: project.name,
    inviterName,
    inviteeEmail: body.email,
    inviteLink,
    existingUser: false,
  });
  let emailDelivery: { sent: boolean; provider: "gmail" | "mailto"; error?: string } = { sent: false, provider: "mailto" };
  try {
    const sent = await sendInviteEmailViaGmail(emailDraft);
    emailDelivery = { sent: sent.sent, provider: sent.provider };
  } catch (error) {
    emailDelivery = {
      sent: false,
      provider: "mailto",
      error: error instanceof Error ? error.message : "Failed to send via Gmail API",
    };
  }

  return res.status(201).json({
    type: "invite_created",
    invite: {
      id: invite.id,
      email: invite.email,
      role: invite.role as Exclude<ProjectRole, "owner">,
      status: normalizeInviteStatus(invite.status),
      createdAt: invite.createdAt.toISOString(),
      expiresAt: invite.expiresAt.toISOString(),
      inviteLink,
    },
    emailDraft,
    emailDelivery,
  });
});

app.post("/projects/:projectId/members", requireAuth, async (req, res) => {
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const currentRole = await getProjectRole(req.userId!, projectId);
  if (!currentRole) return res.status(404).json({ message: "Project not found or not allowed" });
  if (!(currentRole === "owner" || currentRole === "admin")) {
    return res.status(403).json({ message: "Only owner/admin can invite members" });
  }

  const body = parseWithZod(
    z.object({
      email: z.string().trim().email().transform((value) => value.toLowerCase()),
      role: projectRoleSchema.default("member"),
    }),
    req.body,
  );

  if (currentRole === "admin" && body.role === "admin") {
    return res.status(403).json({ message: "Only owner can assign admin role" });
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { ownerId: true },
  });
  if (!project) return res.status(404).json({ message: "Project not found or not allowed" });

  const targetUser = await prisma.user.findUnique({
    where: { email: body.email },
    select: { id: true, name: true, email: true, avatarLetter: true },
  });
  if (!targetUser) {
    return res.status(404).json({ message: "User not found. Ask them to sign up first." });
  }
  if (targetUser.id === project.ownerId) {
    return res.status(409).json({ message: "Owner already has access" });
  }

  const membership = await prisma.projectMember.upsert({
    where: { userId_projectId: { userId: targetUser.id, projectId } },
    update: { role: body.role },
    create: {
      userId: targetUser.id,
      projectId,
      role: body.role,
    },
    select: {
      role: true,
      user: { select: { id: true, name: true, email: true, avatarLetter: true } },
    },
  });

  return res.status(201).json({ ...membership.user, role: membership.role as ProjectRole });
});

app.patch("/projects/:projectId/members/:memberUserId", requireAuth, async (req, res) => {
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const memberUserId = parseWithZod(cuidSchema, req.params.memberUserId);
  const currentRole = await getProjectRole(req.userId!, projectId);
  if (!currentRole) return res.status(404).json({ message: "Project not found or not allowed" });
  if (!(currentRole === "owner" || currentRole === "admin")) {
    return res.status(403).json({ message: "Only owner/admin can change roles" });
  }

  const body = parseWithZod(z.object({ role: projectRoleSchema }), req.body);

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { ownerId: true },
  });
  if (!project) return res.status(404).json({ message: "Project not found or not allowed" });
  if (memberUserId === project.ownerId) {
    return res.status(400).json({ message: "Owner role cannot be changed" });
  }
  if (currentRole === "admin" && body.role === "admin") {
    return res.status(403).json({ message: "Only owner can assign admin role" });
  }

  const membership = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: memberUserId, projectId } },
    select: { role: true },
  });
  if (!membership) return res.status(404).json({ message: "Member not found" });
  if (currentRole === "admin" && membership.role === "admin") {
    return res.status(403).json({ message: "Admin cannot change another admin role" });
  }

  const updated = await prisma.projectMember.update({
    where: { userId_projectId: { userId: memberUserId, projectId } },
    data: { role: body.role },
    select: {
      role: true,
      user: { select: { id: true, name: true, email: true, avatarLetter: true } },
    },
  });

  return res.json({ ...updated.user, role: updated.role as ProjectRole });
});

app.delete("/projects/:projectId/members/:memberUserId", requireAuth, async (req, res) => {
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const memberUserId = parseWithZod(cuidSchema, req.params.memberUserId);
  const currentRole = await getProjectRole(req.userId!, projectId);
  if (!currentRole) return res.status(404).json({ message: "Project not found or not allowed" });

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { ownerId: true },
  });
  if (!project) return res.status(404).json({ message: "Project not found or not allowed" });

  if (memberUserId === project.ownerId) {
    return res.status(400).json({ message: "Owner cannot be removed" });
  }

  const membership = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId: memberUserId, projectId } },
    select: { role: true },
  });
  if (!membership) return res.status(404).json({ message: "Member not found" });

  const isSelfRemoval = req.userId === memberUserId;
  if (!isSelfRemoval && !(currentRole === "owner" || currentRole === "admin")) {
    return res.status(403).json({ message: "Only owner/admin can remove members" });
  }
  if (currentRole === "admin" && membership.role === "admin") {
    return res.status(403).json({ message: "Admin cannot remove another admin" });
  }

  await prisma.projectMember.delete({
    where: { userId_projectId: { userId: memberUserId, projectId } },
  });
  return res.status(204).send();
});

app.post("/projects", requireAuth, async (req, res) => {
  const body = parseWithZod(
    z.object({
      key: z.string().optional(),
      name: z.string().trim().min(1).max(120),
      tagColor: z.string().trim().regex(/^#([0-9a-fA-F]{6})$/, "tagColor must be hex format, e.g. #0366d6"),
    }),
    req.body,
  );
  const requestedKey = body.key ? parseWithZod(projectKeySchema, body.key.trim()) : "";
  const name = body.name.trim();
  const tagColor = body.tagColor.trim();

  const existingRows = await prisma.project.findMany({ select: { key: true } });
  const existingKeys = new Set(existingRows.map((row) => normalizeProjectKey(row.key)));

  let key = requestedKey;
  if (key) {
    if (existingKeys.has(key)) {
      return res.status(409).json({ message: "Project key already exists" });
    }
  } else {
    key = deriveUniqueProjectKey(name, existingKeys);
  }

  const project = await prisma.project.create({
    data: { key, name, tagColor, ownerId: req.userId! },
    select: { id: true, key: true, name: true, tagColor: true },
  });

  return res.status(201).json(project);
});

app.delete("/projects/:projectId", requireAuth, async (req, res) => {
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: req.userId!,
    },
    select: { id: true },
  });
  if (!project) return res.status(404).json({ message: "Project not found or not allowed" });

  await prisma.$transaction(async (tx) => {
    const tasks = await tx.task.findMany({
      where: { projectId },
      select: { id: true },
    });
    const taskIds = tasks.map((task) => task.id);

    if (taskIds.length > 0) {
      await tx.taskActivity.deleteMany({ where: { taskId: { in: taskIds } } });
      await tx.subtask.deleteMany({ where: { taskId: { in: taskIds } } });
      await tx.taskAttachment.deleteMany({ where: { taskId: { in: taskIds } } });
      await tx.task.deleteMany({ where: { id: { in: taskIds } } });
    }

    await tx.project.delete({ where: { id: projectId } });
  });

  return res.status(204).send();
});

app.patch("/projects/:projectId", requireAuth, async (req, res) => {
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const body = parseWithZod(
    z
      .object({
        key: z.string().optional(),
        name: z.string().trim().min(1).max(120).optional(),
        tagColor: z.string().trim().regex(/^#([0-9a-fA-F]{6})$/, "tagColor must be hex format, e.g. #0366d6").optional(),
      })
      .refine((value) => Object.keys(value).length > 0, "No valid fields provided"),
    req.body,
  );

  const existingProject = await prisma.project.findFirst({
    where: {
      id: projectId,
      ownerId: req.userId!,
    },
    select: { id: true },
  });
  if (!existingProject) return res.status(404).json({ message: "Project not found or not allowed" });

  const data: { key?: string; name?: string; tagColor?: string } = {};

  if (typeof body.name === "string") data.name = body.name.trim();

  if (typeof body.tagColor === "string") data.tagColor = body.tagColor.trim();

  if (typeof body.key === "string") {
    const key = parseWithZod(projectKeySchema, body.key.trim());
    const duplicate = await prisma.project.findFirst({
      where: { key, NOT: { id: projectId } },
      select: { id: true },
    });
    if (duplicate) return res.status(409).json({ message: "Project key already exists" });
    data.key = key;
  }

  const updated = await prisma.project.update({
    where: { id: projectId },
    data,
    select: { id: true, key: true, name: true, tagColor: true },
  });
  return res.json(updated);
});

app.get("/projects/:projectId/tasks", requireAuth, async (req, res) => {
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const project = await canAccessProject(req.userId!, projectId);
  if (!project) return res.status(404).json({ message: "Project not found or not allowed" });

  const tasks = await prisma.task.findMany({
    where: { projectId },
    include: {
      subtasks: true,
      attachments: true,
      activity: { orderBy: { timestamp: "desc" } },
    },
    orderBy: { createdAt: "asc" },
  });

  return res.json(tasks.map(toApiTask));
});

app.post("/projects/:projectId/tasks", requireAuth, async (req, res) => {
  const projectId = parseWithZod(cuidSchema, req.params.projectId);
  const role = await getProjectRole(req.userId!, projectId);
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to create tasks in this project" });
  }
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ...projectAccessWhere(req.userId!),
    },
    select: { id: true, key: true },
  });

  if (!project) {
    return res.status(404).json({ message: "Project not found or not allowed" });
  }

  const body = parseWithZod(
    z.object({
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().max(2000).optional(),
      details: z.string().trim().max(4000).optional(),
      status: taskStatusSchema.optional(),
      priority: taskPrioritySchema.optional(),
      assigneeId: z.string().cuid().optional(),
      startDate: yyyyMmDdSchema.optional(),
      dueDate: yyyyMmDdSchema,
    }),
    req.body,
  );
  const dueDate = parseInputDateOrNull(body.dueDate)!;
  const startDate = body.startDate ? parseInputDateOrNull(body.startDate) : null;
  if (startDate && startDate.getTime() > dueDate.getTime()) {
    return res.status(400).json({ message: "startDate cannot be after dueDate" });
  }
  try {
    await ensureAssigneeCanBeAssigned(project.id, body.assigneeId ?? null);
  } catch (error) {
    return res.status(400).json({ message: error instanceof Error ? error.message : "Invalid assignee" });
  }

  const key = await getNextTaskKey(project.id, project.key);

  const task = await prisma.task.create({
    data: {
      key,
      title: body.title,
      description: body.description ?? "",
      details: body.details || null,
      status: (body.status as TaskStatus) ?? "todo",
      priority: (body.priority as Priority) ?? "medium",
      assigneeId: body.assigneeId || null,
      startDate,
      dueDate,
      projectId: project.id,
    },
    include: {
      subtasks: true,
      attachments: true,
      activity: { orderBy: { timestamp: "desc" } },
    },
  });

  return res.status(201).json(toApiTask(task));
});

app.get("/tasks", requireAuth, async (req, res) => {
  const query = parseWithZod(z.object({ status: taskStatusSchema.optional() }), req.query);
  const queryStatus = query.status;
  const tasks = await prisma.task.findMany({
    where: {
      ...(queryStatus ? { status: queryStatus } : {}),
      ...taskAccessWhere(req.userId!),
    },
    include: {
      subtasks: true,
      attachments: true,
      activity: { orderBy: { timestamp: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  return res.json(tasks.map(toApiTask));
});

app.get("/tasks/:taskId", requireAuth, async (req, res) => {
  const taskId = parseWithZod(cuidSchema, req.params.taskId);
  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...taskAccessWhere(req.userId!),
    },
    include: {
      subtasks: true,
      attachments: true,
      activity: { orderBy: { timestamp: "desc" } },
    },
  });
  if (!task) return res.status(404).json({ message: "Task not found or not allowed" });
  return res.json(toApiTask(task));
});

app.post("/tasks", requireAuth, async (req, res) => {
  const project = await prisma.project.findFirst({
    where: projectAccessWhere(req.userId!),
    orderBy: { createdAt: "asc" },
    select: { id: true, key: true },
  });
  if (!project) return res.status(400).json({ message: "No accessible project found" });
  const role = await getProjectRole(req.userId!, project.id);
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to create tasks in this project" });
  }

  const body = parseWithZod(
    z.object({
      title: z.string().trim().min(1).max(200),
      description: z.string().trim().max(2000).optional(),
    }),
    req.body,
  );
  const title = body.title;

  const key = await getNextTaskKey(project.id, project.key);
  const task = await prisma.task.create({
    data: {
      key,
      title,
      description: body.description ?? "",
      status: "todo",
      priority: "medium",
      dueDate: new Date(Date.now() + (7 * 24 * 60 * 60 * 1000)),
      projectId: project.id,
    },
    include: {
      subtasks: true,
      attachments: true,
      activity: { orderBy: { timestamp: "desc" } },
    },
  });

  return res.status(201).json(toApiTask(task));
});

app.patch("/tasks/:taskId", requireAuth, async (req, res) => {
  const taskId = parseWithZod(cuidSchema, req.params.taskId);
  const existing = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...taskAccessWhere(req.userId!),
    },
    select: { id: true, projectId: true, startDate: true, dueDate: true },
  });
  if (!existing) return res.status(404).json({ message: "Task not found or not allowed" });
  const role = await getProjectRole(req.userId!, existing.projectId);
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to update tasks in this project" });
  }

  const body = parseWithZod(
    z
      .object({
        title: z.string().trim().min(1).max(200).optional(),
        description: z.string().trim().max(2000).optional(),
        details: z.string().trim().max(4000).optional(),
        status: taskStatusSchema.optional(),
        priority: taskPrioritySchema.optional(),
        assigneeId: z.string().cuid().nullable().optional(),
        startDate: yyyyMmDdSchema.nullable().optional(),
        dueDate: yyyyMmDdSchema.optional(),
      })
      .refine((value) => Object.keys(value).length > 0, "No valid fields provided"),
    req.body,
  );

  const data: {
    title?: string;
    description?: string;
    details?: string | null;
    status?: TaskStatus;
    priority?: Priority;
    assigneeId?: string | null;
    startDate?: Date | null;
    dueDate?: Date;
  } = {};

  if (typeof body.title === "string") data.title = body.title;
  if (typeof body.description === "string") data.description = body.description;
  if (typeof body.details === "string") data.details = body.details || null;
  if (typeof body.status === "string") data.status = body.status;
  if (typeof body.priority === "string") data.priority = body.priority;
  if (Object.prototype.hasOwnProperty.call(body, "assigneeId")) data.assigneeId = body.assigneeId ?? null;
  if (Object.prototype.hasOwnProperty.call(body, "startDate")) {
    data.startDate = body.startDate ? parseInputDateOrNull(body.startDate) : null;
  }
  if (typeof body.dueDate === "string") data.dueDate = parseInputDateOrNull(body.dueDate)!;

  const nextStartDate = Object.prototype.hasOwnProperty.call(data, "startDate")
    ? (data.startDate ?? null)
    : existing.startDate;
  const nextDueDate = data.dueDate ?? existing.dueDate;
  if (nextStartDate && nextDueDate && nextStartDate.getTime() > nextDueDate.getTime()) {
    return res.status(400).json({ message: "startDate cannot be after dueDate" });
  }

  try {
    if (Object.prototype.hasOwnProperty.call(data, "assigneeId")) {
      await ensureAssigneeCanBeAssigned(existing.projectId, data.assigneeId ?? null);
    }
  } catch (error) {
    return res.status(400).json({ message: error instanceof Error ? error.message : "Invalid assignee" });
  }

  const task = await prisma.task.update({
    where: { id: taskId },
    data,
    include: {
      subtasks: true,
      attachments: true,
      activity: { orderBy: { timestamp: "desc" } },
    },
  });

  return res.json(toApiTask(task));
});

app.delete("/tasks/:taskId", requireAuth, async (req, res) => {
  const taskId = parseWithZod(cuidSchema, req.params.taskId);
  const accessible = await canAccessTask(req.userId!, taskId);
  if (!accessible) return res.status(404).json({ message: "Task not found or not allowed" });
  const role = await getProjectRole(req.userId!, accessible.projectId);
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to delete tasks in this project" });
  }

  const deleted = await prisma.task.deleteMany({ where: { id: taskId } });
  if (deleted.count === 0) return res.status(404).json({ message: "Task not found" });
  return res.status(204).send();
});

app.post("/tasks/:taskId/subtasks", requireAuth, async (req, res) => {
  const taskId = parseWithZod(cuidSchema, req.params.taskId);
  const task = await canAccessTask(req.userId!, taskId);
  if (!task) return res.status(404).json({ message: "Task not found or not allowed" });
  const role = await getProjectRole(req.userId!, task.projectId);
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to edit subtasks in this project" });
  }

  const body = parseWithZod(z.object({ title: z.string().trim().min(1).max(200) }), req.body);
  const title = body.title;

  const subtask = await prisma.subtask.create({
    data: { taskId, title, done: false },
  });
  return res.status(201).json(subtask);
});

app.patch("/subtasks/:subtaskId", requireAuth, async (req, res) => {
  const subtaskId = parseWithZod(cuidSchema, req.params.subtaskId);
  const existing = await prisma.subtask.findFirst({
    where: {
      id: subtaskId,
      task: taskAccessWhere(req.userId!),
    },
    select: { id: true },
  });
  if (!existing) return res.status(404).json({ message: "Subtask not found or not allowed" });
  const parentTask = await prisma.subtask.findUnique({
    where: { id: subtaskId },
    select: { task: { select: { projectId: true } } },
  });
  const role = parentTask ? await getProjectRole(req.userId!, parentTask.task.projectId) : null;
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to edit subtasks in this project" });
  }

  const body = parseWithZod(
    z
      .object({ title: z.string().trim().min(1).max(200).optional(), done: z.boolean().optional() })
      .refine((value) => Object.keys(value).length > 0, "No valid fields provided"),
    req.body,
  );
  const data: { title?: string; done?: boolean } = {};
  if (typeof body.title === "string") data.title = body.title;
  if (typeof body.done === "boolean") data.done = body.done;

  const subtask = await prisma.subtask.update({
    where: { id: subtaskId },
    data,
  });

  return res.json(subtask);
});

app.delete("/subtasks/:subtaskId", requireAuth, async (req, res) => {
  const subtaskId = parseWithZod(cuidSchema, req.params.subtaskId);
  const existing = await prisma.subtask.findFirst({
    where: {
      id: subtaskId,
      task: taskAccessWhere(req.userId!),
    },
    select: { id: true },
  });
  if (!existing) return res.status(404).json({ message: "Subtask not found or not allowed" });
  const parentTask = await prisma.subtask.findUnique({
    where: { id: subtaskId },
    select: { task: { select: { projectId: true } } },
  });
  const role = parentTask ? await getProjectRole(req.userId!, parentTask.task.projectId) : null;
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to delete subtasks in this project" });
  }

  const deleted = await prisma.subtask.deleteMany({ where: { id: subtaskId } });
  if (deleted.count === 0) return res.status(404).json({ message: "Subtask not found" });
  return res.status(204).send();
});

app.post("/tasks/:taskId/attachments", requireAuth, upload.single("file"), async (req, res) => {
  const taskId = parseWithZod(cuidSchema, req.params.taskId);
  const task = await canAccessTask(req.userId!, taskId);
  if (!task) return res.status(404).json({ message: "Task not found or not allowed" });
  const role = await getProjectRole(req.userId!, task.projectId);
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to add attachments in this project" });
  }
  if (!req.file) return res.status(400).json({ message: "file is required" });

  const attachment = await prisma.taskAttachment.create({
    data: {
      taskId,
      name: req.file.originalname,
      type: req.file.mimetype || "application/octet-stream",
      dataUrl: `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`,
      url: null,
    },
  });

  return res.status(201).json({
    ...attachment,
    dataUrl: attachment.dataUrl ?? undefined,
    url: attachment.url ?? undefined,
  });
});

app.delete("/attachments/:attachmentId", requireAuth, async (req, res) => {
  const attachmentId = parseWithZod(cuidSchema, req.params.attachmentId);
  const existing = await prisma.taskAttachment.findFirst({
    where: {
      id: attachmentId,
      task: taskAccessWhere(req.userId!),
    },
    select: { id: true },
  });
  if (!existing) return res.status(404).json({ message: "Attachment not found or not allowed" });
  const parent = await prisma.taskAttachment.findUnique({
    where: { id: attachmentId },
    select: { task: { select: { projectId: true } } },
  });
  const role = parent ? await getProjectRole(req.userId!, parent.task.projectId) : null;
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to delete attachments in this project" });
  }

  const deleted = await prisma.taskAttachment.deleteMany({ where: { id: attachmentId } });
  if (deleted.count === 0) return res.status(404).json({ message: "Attachment not found" });
  return res.status(204).send();
});

app.post("/tasks/:taskId/activity", requireAuth, async (req, res) => {
  const taskId = parseWithZod(cuidSchema, req.params.taskId);
  const body = parseWithZod(
    z.object({
      type: activityTypeSchema,
      message: z.string().trim().min(1).max(4000),
    }),
    req.body,
  );
  const type = body.type;
  const message = body.message;
  const authorId = req.userId || "";

  if (!type || !message || !authorId) {
    return res.status(400).json({ message: "type and message are required" });
  }

  const [task, author] = await Promise.all([
    prisma.task.findFirst({ where: { id: taskId, ...taskAccessWhere(req.userId!) }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: authorId }, select: { id: true } }),
  ]);

  if (!task) return res.status(404).json({ message: "Task not found or not allowed" });
  const taskProject = await prisma.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
  const role = taskProject ? await getProjectRole(req.userId!, taskProject.projectId) : null;
  if (!canWriteProject(role)) {
    return res.status(403).json({ message: "You do not have permission to add activity in this project" });
  }
  if (!author) return res.status(400).json({ message: "Invalid authorId" });

  const activity = await prisma.taskActivity.create({
    data: {
      taskId,
      type,
      authorId,
      message,
    },
  });

  return res.status(201).json({
    ...activity,
    timestamp: activity.timestamp.toISOString(),
  });
});

app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof RequestValidationError) {
    const message = err.issues[0]?.message || "Validation failed";
    return res.status(400).json({ message, issues: err.issues });
  }
  return next(err);
});

app.use((_req, res) => {
  res.status(404).json({ message: "Not found" });
});

export async function start() {
  await migrateLegacyTaskData();
  await ensureSeedData();
  app.listen(port, () => {
    console.log(`API running at http://localhost:${port}`);
  });
}

if (process.env.NODE_ENV !== "test") {
  start().catch((error) => {
    console.error("Failed to start API", error);
    process.exit(1);
  });
}
