module.exports = {
  apps: [
    {
      name: "naijabiz-api",
      script: "src/app.js",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: { NODE_ENV: "production" },
    },
    {
      name: "naijabiz-worker",
      script: "src/worker.js",
      instances: 1,
      autorestart: true,
      watch: false,
      env: { NODE_ENV: "production" },
    },
  ],
};
