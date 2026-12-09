// Điểm khởi chạy API Server
import app from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => {
  console.log(`API Server đang lắng nghe tại http://localhost:${env.port}`);
});
