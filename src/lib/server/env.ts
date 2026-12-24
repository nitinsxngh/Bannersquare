export type SubmissionSecurityConfig = {
  rateLimitSecret: string;
};

export function getSubmissionSecurityConfig(): SubmissionSecurityConfig | null {
  const rateLimitSecret = process.env.SUBMISSION_RATE_LIMIT_SECRET;
  return rateLimitSecret && Buffer.byteLength(rateLimitSecret) >= 32 ? { rateLimitSecret } : null;
}

export function requireSubmissionSecurityConfig(): SubmissionSecurityConfig {
  const config = getSubmissionSecurityConfig();
  if (!config) throw new Error('Submission security is not configured. Set SUBMISSION_RATE_LIMIT_SECRET to a random value of at least 32 bytes.');
  return config;
}
