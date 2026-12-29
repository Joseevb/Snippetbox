import { expect, it } from 'vite-plus/test';

import { databaseCredentials } from './credentials';

it('opens local files without passing cloud credentials', () => {
  expect(databaseCredentials('file:./local.db', 'unused')).toEqual({ url: 'file:./local.db' });
});
it('requires credentials for cloud connections', () => {
  const url = 'libsql://example.turso.io';
  expect(() => databaseCredentials(url, ' ')).toThrow('TURSO_AUTH_TOKEN');
  expect(databaseCredentials(url, 'token')).toEqual({ url, authToken: 'token' });
  expect(() => databaseCredentials('https://example.com')).toThrow('TURSO_DATABASE_URL');
});
