/** Rules that still fail. Empty when the password is acceptable. */
export function missingPasswordRules(password: string): string[] {
  const missing: string[] = [];
  if (password.length < 8) {
    missing.push("Be at least 8 characters long.");
  }
  if (password.length > 128) {
    missing.push("Be at most 128 characters long.");
  }
  if (!/[a-zA-Z]/.test(password)) {
    missing.push("Contain at least one letter.");
  }
  if (!/[0-9]/.test(password)) {
    missing.push("Contain at least one number.");
  }
  if (!/[^a-zA-Z0-9]/.test(password)) {
    missing.push("Contain at least one special character.");
  }
  return missing;
}

export function passwordMatchStatus(password: string, confirmPassword: string): "idle" | "match" | "mismatch" {
  if (confirmPassword.length === 0) {
    return "idle";
  }
  return password === confirmPassword ? "match" : "mismatch";
}
