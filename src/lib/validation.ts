export function normalizeVehicleNo(v: string): string {
  return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function normalizePhone(p: string): string {
  const digits = String(p || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidPhone(p: string): boolean {
  const clean = normalizePhone(p);
  return /^\d{10}$/.test(clean);
}

export function isValidVehicleNo(v: string): boolean {
  const clean = normalizeVehicleNo(v);
  // Must be 4 to 12 alphanumeric chars, starting with 2 letters (e.g., TN09CD4521)
  return /^[A-Z]{2}[A-Z0-9]{2,10}$/.test(clean);
}
