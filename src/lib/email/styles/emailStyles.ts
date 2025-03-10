// /lib/email/styles/emailStyles.ts

/**
 * Shared styles for all email templates
 */
export const emailStyles = {
  // Base styles
  body: {
    backgroundColor: "#f6f9fc",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    padding: "20px 0",
  },
  container: {
    margin: "0 auto",
    backgroundColor: "#ffffff",
    borderRadius: "8px",
    maxWidth: "600px",
    border: "1px solid #e0e0e0",
  },

  // Header styles
  logoSection: {
    padding: "20px 0",
    borderBottom: "1px solid #e0e0e0",
    textAlign: "center" as const,
  },
  logoText: {
    fontSize: "24px",
    fontWeight: "bold",
    color: "#333",
    margin: "0",
  },

  // Content section styles
  section: {
    padding: "40px 48px",
  },
  heading: {
    fontSize: "24px",
    fontWeight: "bold",
    color: "#333",
    margin: "0 0 20px",
  },
  text: {
    fontSize: "16px",
    lineHeight: "26px",
    color: "#444",
    margin: "16px 0",
  },
  smallText: {
    fontSize: "14px",
    lineHeight: "22px",
    color: "#666",
    margin: "16px 0 8px",
  },
  linkText: {
    fontSize: "14px",
    lineHeight: "22px",
    color: "#1d9bf0",
    margin: "0 0 16px",
    wordBreak: "break-all" as const,
  },
  link: {
    color: "#1d9bf0",
    textDecoration: "underline",
  },
  divider: {
    borderColor: "#e0e0e0",
    margin: "32px 0 24px",
  },

  // Button styles
  buttonSection: {
    textAlign: "center" as const,
    margin: "32px 0",
  },
  button: {
    backgroundColor: "#1d9bf0", // Twitter blue
    borderRadius: "4px",
    color: "#ffffff",
    fontWeight: "bold",
    padding: "12px 20px",
    textDecoration: "none",
    textAlign: "center" as const,
    display: "inline-block",
    fontSize: "16px",
  },

  // Profile image styles
  profileSection: {
    textAlign: "center" as const,
    margin: "20px 0",
  },
  profileImage: {
    borderRadius: "50%",
    border: "3px solid #f2f2f2",
  },

  // Content preview styles
  contentSection: {
    margin: "24px 0",
    padding: "16px",
    backgroundColor: "#f8f8f8",
    borderRadius: "8px",
    border: "1px solid #e0e0e0",
  },
  contentTypeLabel: {
    fontSize: "14px",
    fontWeight: "bold",
    color: "#666",
    margin: "0 0 8px",
    textTransform: "uppercase" as const,
  },
  contentPreview: {
    fontSize: "16px",
    lineHeight: "24px",
    color: "#333",
    margin: "0",
    fontStyle: "italic",
  },

  // Status styles
  statusBanner: {
    margin: "24px 0",
    textAlign: "center" as const,
  },
  approvedStatus: {
    backgroundColor: "#e6f7ee",
    color: "#0d8050",
    fontWeight: "bold",
    padding: "12px 24px",
    borderRadius: "6px",
    fontSize: "16px",
    display: "inline-block",
  },
  pendingStatus: {
    backgroundColor: "#fcf3dc", // Light yellow
    color: "#975a16", // Amber/orange
    fontWeight: "bold",
    padding: "12px 24px",
    borderRadius: "6px",
    fontSize: "16px",
    display: "inline-block",
  },

  // Verification code styles
  codeSection: {
    margin: "32px 0",
    textAlign: "center" as const,
  },
  code: {
    display: "inline-block",
    padding: "16px 24px",
    backgroundColor: "#f4f7ff",
    borderRadius: "6px",
    border: "1px solid #e0e6f2",
    fontSize: "28px",
    fontFamily: "monospace",
    letterSpacing: "4px",
    fontWeight: "bold",
    color: "#333",
  },

  // Feedback styles
  feedbackSection: {
    margin: "24px 0",
    padding: "16px",
    backgroundColor: "#fff5f5", // Light red
    borderRadius: "8px",
    border: "1px solid #ffcccc", // Light red border
  },
  feedbackLabel: {
    fontSize: "14px",
    fontWeight: "bold",
    color: "#cc0000", // Red
    margin: "0 0 8px",
  },
  feedbackText: {
    fontSize: "16px",
    lineHeight: "24px",
    color: "#333",
    margin: "0",
  },

  // Time display styles
  timeSection: {
    margin: "24px 0",
    textAlign: "center" as const,
  },
  timeText: {
    fontSize: "18px",
    fontWeight: "bold",
    color: "#333",
    padding: "12px 16px",
    backgroundColor: "#f3f9fe",
    borderRadius: "6px",
    display: "inline-block",
  },

  // Footer styles
  footer: {
    backgroundColor: "#f9f9f9",
    padding: "24px 48px",
    textAlign: "center" as const,
    borderTop: "1px solid #e0e0e0",
    borderBottomLeftRadius: "8px",
    borderBottomRightRadius: "8px",
  },
  footerText: {
    fontSize: "14px",
    color: "#666",
    margin: "8px 0",
  },
};
