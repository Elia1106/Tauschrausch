// Only the private daily job can issue an expiring, single-use ticket.
// The request cannot select a member, bucket or object path.
export async function cleanup(client, job) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(job)) return 401;
  const { data, error } = await client.rpc("claim_removal", { job });
  if (error) return 503;
  if (!data) return 401;
  const { id, paths } = data;
  if (
    !id ||
    !Array.isArray(paths) ||
    paths.some((p) => !p.startsWith(id + "/"))
  )
    return 503;
  for (let offset = 0; offset < paths.length; offset += 100) {
    const batch = paths.slice(offset, offset + 100);
    const result = await client.storage.from("photos").remove(batch);
    if (result.error) return 503;
  }
  const result = await client.auth.admin.deleteUser(id);
  if (result.error && result.error.code !== "user_not_found") return 503;
  const ack = await client.rpc("finish_removal", { who: id });
  return ack.error ? 503 : 204;
}
