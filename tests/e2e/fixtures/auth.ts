import { test as base } from '@playwright/test';
import { v4 as uuid } from 'uuid';

type User = { email: string; code?: string; password?: string; };

export const test = base.extend<{
  studentA: User;
  studentB: User;
  studentC: User;
}>({
  studentA: async ({}, use) => {
    await use({ email: `studA_${uuid().slice(0,8)}@example.com` });
  },
  studentB: async ({}, use) => {
    await use({ email: `studB_${uuid().slice(0,8)}@hunter.cuny.edu` });
  },
  studentC: async ({}, use) => {
    await use({ email: `studC_${uuid().slice(0,8)}@example.com` });
  },
});

export const expect = base.expect;