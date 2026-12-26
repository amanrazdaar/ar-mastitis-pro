export function buildWhatsAppRegistrationUrl(arNumber, reg) {
  const cleanPhone = String(arNumber || '').replace(/[^0-9]/g, '');
  if (cleanPhone.length < 10) return null;

  const lines = [
    '*AR Mastitis Pro — Voluntary Registration*',
    `Name: ${String(reg.name || '').trim()}`,
    `Role: ${reg.role === 'vet' ? 'Veterinarian' : 'Dairy Farmer'}`,
    `Mobile: ${String(reg.mobile || '').trim()}`,
  ];
  if (reg.email && reg.email.trim()) lines.push(`Email: ${reg.email.trim()}`);
  if (reg.district && reg.district.trim()) lines.push(`District: ${reg.district.trim()}`);
  lines.push(`Marketing/Updates Consent: ${reg.marketingConsent ? 'YES (Opted in)' : 'NO'}`);
  lines.push(`Date: ${new Date().toLocaleDateString('en-IN')}`);

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
