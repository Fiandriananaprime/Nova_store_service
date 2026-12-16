import type { FastifyReply, FastifyRequest } from 'fastify';
import { StoreService } from '../service/store.service.js';
import { StoreNotFoundError } from '../errorHandler/StoreError.js';

export const requireStore = async (
  request: FastifyRequest,
  reply: FastifyReply,
  storeService: StoreService
): Promise<void> => {
  const storeIdHeader = request.headers['x-store-id'];
  const sellerId = request.userId;
  const role = request.headers['x-user-role'];

  if (role !== 'seller' && role !== 'SELLER') {
    reply.code(403).send({
      error: 'FORBIDDEN',
      message: 'A seller account is required.',
    });
    return;
  }

  if (typeof storeIdHeader !== 'string' || !storeIdHeader) {
    reply.code(400).send({
      error: 'STORE_ID_REQUIRED',
      message: 'The X-Store-Id header is required.',
    });
    return;
  }

  if (!sellerId) {
    reply.code(401).send({
      error: 'UNAUTHORIZED',
      message: 'Authentication is required.',
    });
    return;
  }

  const store = await storeService.findStoreByIdAndSellerId(
    storeIdHeader,
    sellerId,
  );

  if (!store) throw new StoreNotFoundError()

  request.storeId = store.id;
}

export const sellerContextHook = (storeService: StoreService) =>
  async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await requireStore(request, reply, storeService);
  };