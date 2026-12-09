import { env } from './env.js';

export function isMegaConfigured() {
  const { email, password } = env.mega;
  return Boolean(
    email &&
      password &&
      !email.includes('your-mega-account@example.com') &&
      !password.includes('your-mega-account-password')
  );
}

export function getMegaFolderPaths() {
  const root = env.mega.rootFolder;
  return Object.entries(env.mega.folders).reduce((acc, [key, relPath]) => {
    acc[key] = `${root}/${relPath}`.replace(/\/+/g, '/');
    return acc;
  }, {});
}
