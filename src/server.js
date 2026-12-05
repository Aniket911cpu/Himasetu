import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';

const startServer = async () => {
  try {
    // Verify PostgreSQL connection
    await pool.query('SELECT 1');

    console.log('PostgreSQL connected successfully');

    // Start Express server
    const server = app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`);
      console.log(`Environment: ${env.NODE_ENV}`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      console.log('Shutting down server...');

      server.close(async () => {
        await pool.end();
        console.log('Database connections closed');
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

  } catch (error) {
    console.error('Application startup failed:', error);

    await pool.end();
    process.exit(1);
  }
};

startServer();