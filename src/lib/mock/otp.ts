/**
 * There is no real SMS provider, so OTP only works in a sandbox: always in
 * development, and in production only when MOCK_OTP_CODE is set explicitly.
 * Anyone who knows the code can log in to or reset any account, so leave
 * MOCK_OTP_CODE unset on a site that holds real data.
 */
export function getSandboxOTP(): string | null {
  return process.env.MOCK_OTP_CODE || (process.env.NODE_ENV === "production" ? null : "888888");
}

/** Hint appended to error messages, empty outside the sandbox. */
export function sandboxOTPHint(): string {
  const code = getSandboxOTP();
  return code ? ` (Sandbox code: ${code})` : "";
}

export function sendMockOTP(phone: string): { success: boolean; message: string } {
  const code = getSandboxOTP();
  if (!code) return { success: false, message: "Dịch vụ OTP chưa được kích hoạt" };
  console.log(`[MOCK OTP] Sent OTP ${code} to ${phone}`);
  return { success: true, message: `OTP sent successfully (Sandbox: ${code})` };
}

export function verifyMockOTP(code: string): boolean {
  const expected = getSandboxOTP();
  return expected !== null && code === expected;
}
