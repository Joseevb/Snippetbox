export type ManagedFields = 'id' | 'createdAt' | 'updatedAt';

export type WithoutManagedFields<T> = Omit<T, ManagedFields>;
