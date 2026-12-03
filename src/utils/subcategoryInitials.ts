export const subcategoryInitials = (name?: string | null) => {
  const value = typeof name === 'string' ? name.trim() : '';
  return Array.from(value).slice(0, 2).join('').toUpperCase() || '??';
};
