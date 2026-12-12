import { createApp } from './app.js';
import { env } from './lib/env.js';

createApp().listen(env.port, '127.0.0.1', () => {
  console.log(`API listening on 127.0.0.1:${env.port}`);
});
