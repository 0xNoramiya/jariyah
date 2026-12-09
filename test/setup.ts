// Database tests read the same .env.local as the app, and skip without one.
try {
  process.loadEnvFile(".env.local");
} catch {
  // No local environment: tests that need a database skip themselves.
}
