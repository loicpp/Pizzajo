export function adminError(error: unknown, fallback: string) {
  const { code, message, name } = (error ?? {}) as Record<string, unknown>;
  const text = typeof message === 'string' ? message.trim() : '';
  const denied = code === 'permission-denied' || /missing or insufficient permissions/i.test(text);
  if (!denied && name !== 'FirebaseError' && typeof code !== 'string') {
    return text || fallback;
  }

  // Ne pas exposer les URL, identifiants ou autres données du message Firebase.
  const detail = denied ? 'Missing or insufficient permissions'
    : typeof code === 'string' ? code : 'Firebase';
  return (
    <span role="alert">
      Une erreur s’est produite. Veuillez contacter le support.
      <small className="mt-1 block text-[11px] font-normal break-all">
        Erreur : {detail.toUpperCase()}
      </small>
    </span>
  );
}

export type AdminError = ReturnType<typeof adminError> | null;
