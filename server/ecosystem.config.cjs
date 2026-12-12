module.exports = {
  apps: [
    { name: 'stargaze-api', script: 'dist/src/index.js', cwd: __dirname, env: { NODE_ENV: 'production' } },
    { name: 'stargaze-worker', script: 'dist/src/worker.js', cwd: __dirname, env: { NODE_ENV: 'production' } },
  ],
};
