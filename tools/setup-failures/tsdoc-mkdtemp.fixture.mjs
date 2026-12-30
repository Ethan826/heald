// Print the filesystem failure without Bun's platform-specific stack trace.
try {
  await import("./cases.ts")
} catch (error) {
  if (error.code !== "ENOENT" || error.syscall !== "mkdtemp") {
    throw error
  }
  console.error(`setup probe: mkdtemp failed for ${error.path}`)
  process.exitCode = 1
}
