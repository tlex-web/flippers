// Finds a Vite setting that comes from one of the project's env files.

/**
 * The modes in which an env file sets `name`. `loadEnv(mode)` returns what Vite
 * would use in that mode: Vite's own function, or a stand-in to try this out.
 *
 * Vite mixes the shell's values into its answer and lets them win, so they are
 * taken away first. Afterwards the environment is put back exactly as it was,
 * because loading can also add to it (`BROWSER`, `VITE_USER_NODE_ENV`).
 */
export function modesSettingInFiles(name, modes, loadEnv) {
  const before = { ...process.env };
  try {
    for (const key of Object.keys(process.env)) {
      if (key.toUpperCase() === name) delete process.env[key];
    }
    return modes.filter((mode) => loadEnv(mode)[name] !== undefined);
  } finally {
    for (const key of Object.keys(process.env)) {
      if (!(key in before)) delete process.env[key];
    }
    Object.assign(process.env, before);
  }
}
