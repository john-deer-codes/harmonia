// /utils/logger.ts - Updated version
import fs from "fs";
import path from "path";

// Check if we're in a writable environment (not serverless)
const isWritableEnvironment = (() => {
  // First check NODE_ENV
  if (
    process.env.NODE_ENV === "production" &&
    process.env.AWS_LAMBDA_FUNCTION_NAME
  ) {
    return false;
  }

  try {
    // Try a harmless file operation to see if we have permission
    const testPath = path.join(process.cwd(), ".test-write-permission");
    fs.writeFileSync(testPath, "test");
    fs.unlinkSync(testPath);
    return true;
  } catch (error) {
    return false;
  }
})();

// Only set up file logging if we're in a writable environment
const LOG_DIR = isWritableEnvironment ? path.join(process.cwd(), "logs") : null;
const LOG_FILE = LOG_DIR
  ? path.join(LOG_DIR, "twitter-publications.log")
  : null;

// Create directory only if we're in a writable environment
if (LOG_DIR && !fs.existsSync(LOG_DIR)) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  } catch (error) {
    console.warn("Unable to create log directory:", error);
  }
}

export function logToFile(message: string) {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] ${message}\n`;

  // Always log to console
  // console.log(logEntry.trim());

  // Only write to file if we're in a writable environment
  if (LOG_FILE) {
    try {
      fs.appendFileSync(LOG_FILE, logEntry);
    } catch (error) {
      console.warn("Unable to write to log file:", error);
    }
  }
}

export function logError(error: any, context: string) {
  const timestamp = new Date().toISOString();
  const errorMessage = error instanceof Error ? error.message : String(error);
  const logEntry = `[${timestamp}] ERROR - ${context}: ${errorMessage}\n`;

  // Always log to console
  console.error(logEntry.trim());

  // Only write to file if we're in a writable environment
  if (LOG_FILE) {
    try {
      fs.appendFileSync(LOG_FILE, logEntry);
    } catch (error) {
      console.warn("Unable to write error to log file:", error);
    }
  }
}
