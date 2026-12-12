import dataSource from '../database/data-source.js';

// Render Free no dispone de predeploy: serializa migraciones entre arranques.
try {
  await dataSource.initialize();
  const lock = dataSource.createQueryRunner();
  try {
    await lock.connect();
    await lock.query("SET statement_timeout = '60s'");
    await lock.query('SELECT pg_advisory_lock(714025901)');
    await dataSource.runMigrations();
  } finally {
    await lock
      .query('SELECT pg_advisory_unlock(714025901)')
      .catch(() => undefined);
    await lock.release();
  }
} catch (error) {
  console.error(
    'Database migrations failed:',
    error instanceof Error ? error.message : 'Unknown error',
  );
  process.exitCode = 1;
} finally {
  if (dataSource.isInitialized) await dataSource.destroy();
}
