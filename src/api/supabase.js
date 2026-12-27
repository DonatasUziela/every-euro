// A household must be selected explicitly before data can be combined.
export async function householdFor(client, userId) {
  const { data, error } = await client
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId);
  if (error) throw error;
  if (data.length !== 1)
    throw new Error(
      data.length
        ? 'This account belongs to multiple households; household selection is not supported yet.'
        : 'No household is linked to this account. Add a membership in the database.',
    );
  return data[0].household_id;
}
