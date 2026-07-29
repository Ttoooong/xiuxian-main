import http from 'http';
import { createApp } from './app';
import { config } from './config';
import { setupWebSocket, shutdownWebSocket } from './ws/chat.ws';
import { logger } from './utils/logger';
import { saveDatabase } from './models/database';
import { leaderboardService } from './services/leaderboard.service';
import { sensitiveWordFilter } from './utils/sensitive-filter';

async function main() {
  const app = await createApp();

  // Wrap Express with a raw HTTP server so we can attach WebSocket
  const server = http.createServer(app);

  // Attach WebSocket server
  const wss = setupWebSocket(server);

  server.listen(config.port, () => {
    console.log(`🚀 Server is running on http://localhost:${config.port}`);
    console.log(`📡 WebSocket available at ws://localhost:${config.port}/ws`);
    console.log(`📚 Environment: ${config.nodeEnv}`);
    console.log(`🧘 修仙养生录 API 服务已启动`);
  });

  // Graceful shutdown: close WS, HTTP, save DB, cleanup services
  const gracefulShutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down gracefully...`);
    try {
      shutdownWebSocket(wss);
      leaderboardService.destroy();
      sensitiveWordFilter.stopWatching();
      saveDatabase();
      logger.info('Database saved');

      server.close(() => {
        logger.info('HTTP server closed, shutdown complete');
        process.exit(0);
      });

      // Force exit if close takes too long
      setTimeout(() => {
        logger.warn('Forced shutdown after timeout');
        process.exit(1);
      }, 5000);
    } catch (error) {
      logger.error('Error during shutdown', { error });
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

main().catch(err => {
  console.error('Startup failed:', err);
  process.exit(1);
});
