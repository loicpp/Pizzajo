const LOWERCASE_LINK_WORDS = new Set([
  'de',
  'du',
  'des',
  'la',
  'le',
  'les',
  'au',
  'aux',
  'en',
  'et',
  'ou',
  'sur',
  'à',
]);

function capitalizeWord(word: string): string {
  if (!word) return '';
  return word.charAt(0).toLocaleUpperCase('fr-FR') + word.slice(1).toLocaleLowerCase('fr-FR');
}

function formatFrenchTitleToken(token: string, isFirstWord: boolean): string {
  const lower = token.toLocaleLowerCase('fr-FR');

  // Gestion des élisions françaises : d'été -> d’Été, l'italienne -> l’Italienne
  const apostropheMatch = lower.match(/^([dlquj])['’](.+)$/i);
  if (apostropheMatch) {
    const prefix = isFirstWord
      ? apostropheMatch[1].toLocaleUpperCase('fr-FR')
      : apostropheMatch[1].toLocaleLowerCase('fr-FR');
    return `${prefix}’${capitalizeWord(apostropheMatch[2])}`;
  }

  // Mots composés avec tiret : saint-laurent -> Saint-Laurent
  if (lower.includes('-')) {
    return lower
      .split('-')
      .map((part, idx) =>
        !isFirstWord && idx > 0 && LOWERCASE_LINK_WORDS.has(part) ? part : capitalizeWord(part)
      )
      .join('-');
  }

  if (!isFirstWord && LOWERCASE_LINK_WORDS.has(lower)) {
    return lower;
  }

  return capitalizeWord(lower);
}

/**
 * Normalise un nom d'ingrédient : espaces nettoyés, 1ère lettre en majuscule, reste en minuscules.
 * Exemple : "  vIANDE   HACHÉE " -> "Viande hachée"
 */
export function formatIngredientName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned.charAt(0).toLocaleUpperCase('fr-FR') + cleaned.slice(1).toLocaleLowerCase('fr-FR');
}

/**
 * Normalise un nom de pizza : casse de titre française propre.
 * Exemples : "pIZZ a jO" -> "Pizz A Jo" (ou "margherita" -> "Margherita", "la reine des neiges" -> "La Reine des Neiges")
 */
export function formatPizzaName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((token, idx) => {
      if (token.toLocaleLowerCase('fr-FR') === 'a') return 'A';
      return formatFrenchTitleToken(token, idx === 0);
    })
    .join(' ');
}

/**
 * Normalise un nom de catégorie : casse de titre française ("les fondus de fromage" -> "Les Fondus de Fromage").
 */
export function formatCategoryName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((token, idx) => formatFrenchTitleToken(token, idx === 0))
    .join(' ');
}
