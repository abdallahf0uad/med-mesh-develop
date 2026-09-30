/**
 * Utility functions for name formatting and display
 */

export interface NameParts {
  firstName: string;
  middleName?: string;
  lastName: string;
}

/**
 * Formats a full name from individual name parts
 * @param nameParts Object containing firstName, middleName?, and lastName
 * @returns Formatted full name as a string
 */
export function formatFullName(nameParts: NameParts): string {
  const { firstName, middleName, lastName } = nameParts;

  let fullName = firstName || '';

  if (middleName && middleName.trim()) {
    fullName += ` ${middleName.trim()}`;
  }

  if (lastName && lastName.trim()) {
    fullName += ` ${lastName.trim()}`;
  }

  return fullName.trim();
}

/**
 * Formats initials from a full name
 * @param nameParts Object containing firstName, middleName?, and lastName
 * @returns Uppercase initials string (e.g., "J.D." for John Doe)
 */
export function formatInitials(nameParts: NameParts): string {
  const { firstName, middleName, lastName } = nameParts;

  let initials = '';

  if (firstName && firstName.trim()) {
    initials += firstName.trim()[0].toUpperCase();
  }

  if (middleName && middleName.trim()) {
    initials += middleName.trim()[0].toUpperCase();
  }

  if (lastName && lastName.trim()) {
    initials += lastName.trim()[0].toUpperCase();
  }

  return initials;
}

/**
 * Returns a short name (first name + last initial) for casual display
 * @param nameParts Object containing firstName, middleName?, and lastName
 * @returns Short name format (e.g., "John D." for John Doe)
 */
export function formatShortName(nameParts: NameParts): string {
  const { firstName, lastName } = nameParts;

  if (!firstName && !lastName) {
    return 'Unknown';
  }

  let shortName = firstName || '';

  if (lastName && lastName.trim()) {
    shortName += ` ${lastName.trim()[0].toUpperCase()}.`;
  }

  return shortName.trim();
}

/**
 * Validates if a name structure is complete
 * @param nameParts Object containing firstName, middleName?, and lastName
 * @returns True if firstName and lastName are present
 */
export function isValidName(nameParts: NameParts): boolean {
  return !!(nameParts.firstName && nameParts.firstName.trim() &&
           nameParts.lastName && nameParts.lastName.trim());
}

/**
 * Extracts name parts from a full name string
 * Note: This is a best-effort parser and may not work for all name formats
 * @param fullName Full name string to parse
 * @returns Parsed name parts object
 */
export function parseFullName(fullName: string): NameParts {
  if (!fullName || !fullName.trim()) {
    return { firstName: '', lastName: '' };
  }

  const parts = fullName.trim().split(/\s+/);

  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }

  if (parts.length === 2) {
    return { firstName: parts[0], lastName: parts[1] };
  }

  // For names with 3+ parts, treat first as firstName, last as lastName, rest as middleName
  const firstName = parts[0];
  const lastName = parts[parts.length - 1];
  const middleName = parts.slice(1, -1).join(' ');

  return { firstName, middleName, lastName };
}