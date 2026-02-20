import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { app } from './index';
import { prisma } from './db';

const testIds = {
  emails: [] as string[],
  projectIds: [] as string[],
  taskIds: [] as string[],
};

function uniqueSuffix() {
  return `${Date.now()}${Math.floor(Math.random() * 10000)}`;
}

async function authToken(email: string, password: string) {
  const login = await request(app).post('/auth/login').send({ email, password });
  expect(login.status).toBe(200);
  return login.body.token as string;
}

describe('Auth + Project + Task API', () => {
  it('registers and logs in a user', async () => {
    const email = `api-test-${uniqueSuffix()}@test.local`;
    const password = 'password123';
    testIds.emails.push(email);

    const register = await request(app)
      .post('/auth/register')
      .send({ name: 'API Tester', email, password });

    expect(register.status).toBe(201);
    expect(register.body.user.email).toBe(email);
    expect(register.body.token).toBeTypeOf('string');

    const login = await request(app).post('/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe(email);
  });

  it('creates, updates and deletes a task under a project', async () => {
    const email = `flow-test-${uniqueSuffix()}@test.local`;
    const password = 'password123';
    testIds.emails.push(email);

    await request(app).post('/auth/register').send({ name: 'Flow Tester', email, password });
    const token = await authToken(email, password);

    const project = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Flow Project', key: `T${uniqueSuffix().slice(-5)}`, tagColor: '#0366d6' });

    expect(project.status).toBe(201);
    testIds.projectIds.push(project.body.id);

    const task = await request(app)
      .post(`/projects/${project.body.id}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Flow Task',
        description: 'Integration test task',
        status: 'todo',
        priority: 'high',
        dueDate: '2026-12-31',
      });

    expect(task.status).toBe(201);
    testIds.taskIds.push(task.body.id);
    expect(task.body.title).toBe('Flow Task');

    const patch = await request(app)
      .patch(`/tasks/${task.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Flow Task Updated', status: 'in_progress' });

    expect(patch.status).toBe(200);
    expect(patch.body.title).toBe('Flow Task Updated');
    expect(patch.body.status).toBe('in_progress');

    const remove = await request(app)
      .delete(`/tasks/${task.body.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(remove.status).toBe(204);
  });

  it('invites existing and new users by email', async () => {
    const ownerEmail = `owner-${uniqueSuffix()}@test.local`;
    const existingEmail = `existing-${uniqueSuffix()}@test.local`;
    const pendingEmail = `pending-${uniqueSuffix()}@test.local`;
    const password = 'password123';

    testIds.emails.push(ownerEmail, existingEmail, pendingEmail);

    await request(app).post('/auth/register').send({ name: 'Owner User', email: ownerEmail, password });
    await request(app).post('/auth/register').send({ name: 'Existing User', email: existingEmail, password });

    const ownerToken = await authToken(ownerEmail, password);

    const project = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Invite Project', key: `I${uniqueSuffix().slice(-5)}`, tagColor: '#0366d6' });
    expect(project.status).toBe(201);
    testIds.projectIds.push(project.body.id);

    const inviteExisting = await request(app)
      .post(`/projects/${project.body.id}/invites`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: existingEmail, role: 'member' });
    expect(inviteExisting.status).toBe(201);
    expect(inviteExisting.body.type).toBe('member_added');

    const invitePending = await request(app)
      .post(`/projects/${project.body.id}/invites`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: pendingEmail, role: 'viewer' });
    expect(invitePending.status).toBe(201);
    expect(invitePending.body.type).toBe('invite_created');
    expect(invitePending.body.invite.inviteLink).toContain('/signup?');

    const inviteUrl = new URL(invitePending.body.invite.inviteLink);
    const inviteToken = inviteUrl.searchParams.get('invite');
    expect(inviteToken).toBeTruthy();

    const registerFromInvite = await request(app)
      .post('/auth/register')
      .send({
        name: 'Pending User',
        email: pendingEmail,
        password,
        inviteToken,
      });
    expect(registerFromInvite.status).toBe(201);

    const members = await request(app)
      .get(`/projects/${project.body.id}/members`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(members.status).toBe(200);
    expect(members.body.some((member: { email: string }) => member.email === existingEmail)).toBe(true);
    expect(members.body.some((member: { email: string }) => member.email === pendingEmail)).toBe(true);
  });
});

afterAll(async () => {
  if (testIds.taskIds.length > 0) {
    await prisma.taskActivity.deleteMany({ where: { taskId: { in: testIds.taskIds } } });
    await prisma.subtask.deleteMany({ where: { taskId: { in: testIds.taskIds } } });
    await prisma.taskAttachment.deleteMany({ where: { taskId: { in: testIds.taskIds } } });
    await prisma.task.deleteMany({ where: { id: { in: testIds.taskIds } } });
  }
  if (testIds.projectIds.length > 0) {
    await prisma.projectMember.deleteMany({ where: { projectId: { in: testIds.projectIds } } });
    await prisma.project.deleteMany({ where: { id: { in: testIds.projectIds } } });
  }
  if (testIds.emails.length > 0) {
    await prisma.user.deleteMany({ where: { email: { in: testIds.emails } } });
  }
  await prisma.$disconnect();
});
