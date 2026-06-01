import { createApp } from './app';
import { config } from './config';

async function main() {
  const app = await createApp();

  app.listen(config.port, () => {
    console.log(`🚀 Server is running on http://localhost:${config.port}`);
    console.log(`📚 Environment: ${config.nodeEnv}`);
    console.log(`🧘 修仙养生录 API 服务已启动`);
  });
}

main().catch(console.error);
