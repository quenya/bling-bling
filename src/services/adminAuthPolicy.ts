export const isAuthorizedAdmin = (user: { id: string } | null, rpcResult: boolean) =>
  Boolean(user && rpcResult)